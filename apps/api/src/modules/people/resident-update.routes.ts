import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/environment.js";
import type { R2Storage } from "../../infrastructure/storage/r2-storage.js";
import { uploadEvidenceFile } from "../../shared/files/evidence-upload.js";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { IdentityService } from "../identity/identity.service.js";
import {
  createResidentUpdateSchema,
  residentUpdateDecisionSchema,
  residentUpdateListSchema,
  residentUpdateParamsSchema,
} from "./resident-update.schemas.js";
import type { ResidentUpdateService } from "./resident-update.service.js";

const evidenceFieldsSchema = z.object({
  evidenceType: z.string().min(2).max(80),
  issuingAuthority: z.string().max(120).optional(),
  maskedDocumentNumber: z.string().max(80).optional(),
  issuedAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
}).refine((value) => !value.expiresAt || !value.issuedAt || value.expiresAt > value.issuedAt, {
  message: "Evidence expiry must be after its issue date.",
});

export async function registerResidentUpdateRoutes(
  app: FastifyInstance,
  service: ResidentUpdateService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
  storage: R2Storage,
  config: AppConfig,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);
  const createHandlers = [authenticate, requirePermission(authorizationService, PERMISSIONS.RESIDENT_UPDATE_REQUEST_CREATE)];
  const reviewHandlers = [authenticate, requirePermission(authorizationService, PERMISSIONS.RESIDENT_UPDATE_REQUEST_REVIEW)];

  app.post("/resident-update-requests", { preHandler: createHandlers }, async (request, reply) => {
    const updateRequest = await service.create(createResidentUpdateSchema.parse(request.body), request.auth!.accountId);
    return reply.status(201).send(updateRequest);
  });
  app.get("/resident-update-requests", { preHandler: reviewHandlers }, async (request) => {
    const query = residentUpdateListSchema.parse(request.query);
    return service.list(query.status, query.personId, query.page, query.pageSize);
  });
  app.get("/resident-update-requests/:requestId", { preHandler: reviewHandlers }, async (request) => {
    const { requestId } = residentUpdateParamsSchema.parse(request.params);
    return service.get(requestId);
  });
  app.post("/resident-update-requests/:requestId/start-review", { preHandler: reviewHandlers }, async (request) => {
    const { requestId } = residentUpdateParamsSchema.parse(request.params);
    return service.startReview(requestId, request.auth!.accountId);
  });
  app.post("/resident-update-requests/:requestId/approve", { preHandler: reviewHandlers }, async (request) => {
    const { requestId } = residentUpdateParamsSchema.parse(request.params);
    const body = residentUpdateDecisionSchema.parse(request.body);
    return service.approve(requestId, body.reasonCode, body.notes, request.auth!.accountId);
  });
  app.post("/resident-update-requests/:requestId/reject", { preHandler: reviewHandlers }, async (request) => {
    const { requestId } = residentUpdateParamsSchema.parse(request.params);
    const body = residentUpdateDecisionSchema.parse(request.body);
    return service.reject(requestId, body.reasonCode, body.notes, request.auth!.accountId);
  });
  app.post("/resident-update-requests/:requestId/evidence", { preHandler: createHandlers }, async (request, reply) => {
    const { requestId } = residentUpdateParamsSchema.parse(request.params);
    const upload = await uploadEvidenceFile(request, storage, config, `people/resident-updates/${requestId}`);
    try {
      const { fields: rawFields, ...fileMetadata } = upload;
      const fields = evidenceFieldsSchema.parse(rawFields);
      const evidence = await service.addEvidence({ requestId, ...fields, ...fileMetadata }, request.auth!.accountId);
      return reply.status(201).send(evidence);
    } catch (error) {
      await storage.delete(upload.storageObjectKey).catch((cleanupError: unknown) => {
        request.log.error({ err: cleanupError }, "Failed to remove orphaned resident-update evidence");
      });
      throw error;
    }
  });
}
