import { createHash, randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/environment.js";
import { R2Storage } from "../../infrastructure/storage/r2-storage.js";
import { ApplicationError, MfaRequiredError } from "../../shared/errors/application-error.js";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { IdentityService } from "../identity/identity.service.js";
import {
  addHouseholdMemberSchema,
  createHouseholdSchema,
  createPersonSchema,
  createRegistrationSchema,
  endMembershipSchema,
  householdParamsSchema,
  memberParamsSchema,
  registrationDecisionSchema,
  registrationParamsSchema,
  searchPeopleSchema,
  updatePersonSchema,
  uuidParamsSchema,
} from "./people.schemas.js";
import { PeopleService } from "./people.service.js";

const registrationListSchema = z.object({
  status: z.enum(["DRAFT", "SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const evidenceFieldsSchema = z.object({
  evidenceType: z.string().min(2).max(80),
  issuingAuthority: z.string().max(120).optional(),
  maskedDocumentNumber: z.string().max(80).optional(),
});

const allowedEvidenceTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

export async function registerPeopleRoutes(
  app: FastifyInstance,
  service: PeopleService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
  storage: R2Storage,
  config: AppConfig,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);
  const protectedBy = (permission: string) => [authenticate, requirePermission(authorizationService, permission)];

  app.post("/people", { preHandler: protectedBy(PERMISSIONS.PEOPLE_CREATE) }, async (request, reply) => {
    const body = createPersonSchema.parse(request.body);
    const result = await service.createPerson(body, request.auth!.accountId);
    return reply.status(201).send(result);
  });

  app.get("/people", { preHandler: protectedBy(PERMISSIONS.PEOPLE_SEARCH_BASIC) }, async (request) => {
    const query = searchPeopleSchema.parse(request.query);
    return service.search(query.query, query.page, query.pageSize);
  });

  app.get("/people/:id", { preHandler: protectedBy(PERMISSIONS.PEOPLE_SEARCH_BASIC) }, async (request) => {
    const { id } = uuidParamsSchema.parse(request.params);
    const sensitive = await authorizationService.evaluate(
      request.auth!.accountId,
      PERMISSIONS.PEOPLE_VIEW_SENSITIVE,
      { type: "BARANGAY", value: "CURRENT" },
      request.auth!.mfaVerified,
    );
    if (sensitive.mfaRequired) throw new MfaRequiredError();
    return service.getPerson(id, sensitive.allowed, request.auth!.accountId);
  });

  app.patch("/people/:id", { preHandler: protectedBy(PERMISSIONS.PEOPLE_UPDATE) }, async (request) => {
    const { id } = uuidParamsSchema.parse(request.params);
    const body = updatePersonSchema.parse(request.body);
    return service.updatePerson(id, body, request.auth!.accountId);
  });

  app.post("/resident-registration-requests", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_REGISTRATION_CREATE),
  }, async (request, reply) => {
    const body = createRegistrationSchema.parse(request.body);
    const registration = await service.createRegistration(body, request.auth!.accountId);
    return reply.status(201).send(registration);
  });

  app.get("/resident-registration-requests", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_REGISTRATION_REVIEW),
  }, async (request) => {
    const query = registrationListSchema.parse(request.query);
    return service.listRegistrations(query.status, query.page, query.pageSize);
  });

  app.get("/resident-registration-requests/:requestId", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_REGISTRATION_REVIEW),
  }, async (request) => {
    const { requestId } = registrationParamsSchema.parse(request.params);
    return service.getRegistration(requestId, request.auth!.accountId);
  });

  app.post("/resident-registration-requests/:requestId/start-review", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_REGISTRATION_REVIEW),
  }, async (request) => {
    const { requestId } = registrationParamsSchema.parse(request.params);
    return service.startRegistrationReview(requestId, request.auth!.accountId);
  });

  app.post("/resident-registration-requests/:requestId/submit", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_REGISTRATION_CREATE),
  }, async (request) => {
    const { requestId } = registrationParamsSchema.parse(request.params);
    return service.submitRegistration(requestId, request.auth!.accountId);
  });

  app.post("/resident-registration-requests/:requestId/approve", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_REGISTRATION_REVIEW),
  }, async (request) => {
    const { requestId } = registrationParamsSchema.parse(request.params);
    const body = registrationDecisionSchema.parse(request.body);
    return service.approveRegistration(requestId, body, request.auth!.accountId);
  });

  app.post("/resident-registration-requests/:requestId/reject", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_REGISTRATION_REVIEW),
  }, async (request) => {
    const { requestId } = registrationParamsSchema.parse(request.params);
    const body = registrationDecisionSchema.parse(request.body);
    return service.rejectRegistration(requestId, body, request.auth!.accountId);
  });

  app.post("/resident-registration-requests/:requestId/evidence", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_REGISTRATION_CREATE),
  }, async (request, reply) => {
    const { requestId } = registrationParamsSchema.parse(request.params);
    const file = await request.file({ limits: { fileSize: config.R2_MAX_UPLOAD_BYTES, files: 1 } });
    if (!file || !allowedEvidenceTypes.has(file.mimetype)) {
      throw new ApplicationError("Evidence must be a PDF, JPEG, or PNG file.", 400, "INVALID_EVIDENCE_FILE");
    }
    const fields = evidenceFieldsSchema.parse(Object.fromEntries(
      Object.entries(file.fields).map(([key, value]) => [key, value && "value" in value ? value.value : undefined]),
    ));
    const body = await file.toBuffer();
    if (body.length > config.R2_MAX_UPLOAD_BYTES) {
      throw new ApplicationError("The evidence file is too large.", 413, "EVIDENCE_FILE_TOO_LARGE");
    }
    const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectKey = `people/registration/${requestId}/${randomUUID()}-${safeName}`;
    const checksum = createHash("sha256").update(body).digest("hex");
    await storage.upload(objectKey, body, file.mimetype);
    try {
      const evidence = await service.addRegistrationEvidence({
        requestId,
        ...fields,
        storageObjectKey: objectKey,
        originalFileName: file.filename,
        mimeType: file.mimetype,
        fileSize: body.length,
        checksum,
      }, request.auth!.accountId);
      return reply.status(201).send(evidence);
    } catch (error) {
      await storage.delete(objectKey).catch((cleanupError: unknown) => request.log.error({ err: cleanupError }, "Failed to remove orphaned evidence"));
      throw error;
    }
  });

  app.post("/households", { preHandler: protectedBy(PERMISSIONS.HOUSEHOLD_MANAGE) }, async (request, reply) => {
    const body = createHouseholdSchema.parse(request.body);
    const household = await service.createHousehold(body.address, request.auth!.accountId);
    return reply.status(201).send(household);
  });

  app.get("/households/:householdId", { preHandler: protectedBy(PERMISSIONS.PEOPLE_SEARCH_BASIC) }, async (request) => {
    const { householdId } = householdParamsSchema.parse(request.params);
    return service.getHousehold(householdId);
  });

  app.post("/households/:householdId/members", { preHandler: protectedBy(PERMISSIONS.HOUSEHOLD_MANAGE) }, async (request, reply) => {
    const { householdId } = householdParamsSchema.parse(request.params);
    const body = addHouseholdMemberSchema.parse(request.body);
    const member = await service.addHouseholdMember(householdId, body, request.auth!.accountId);
    return reply.status(201).send(member);
  });

  app.post("/households/:householdId/members/:memberId/end", { preHandler: protectedBy(PERMISSIONS.HOUSEHOLD_MANAGE) }, async (request) => {
    const { memberId } = memberParamsSchema.parse(request.params);
    const body = endMembershipSchema.parse(request.body);
    return service.endHouseholdMembership(memberId, body.leftAt, body.reason, request.auth!.accountId);
  });
}
