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
import type { ClassificationService } from "./classification.service.js";

const definitionParams = z.object({ definitionId: z.uuid() });
const personParams = z.object({ personId: z.uuid() });
const assignmentParams = z.object({ personClassificationId: z.uuid() });
const definitionSchema = z.object({
  code: z.string().regex(/^[A-Z][A-Z0-9_]{2,79}$/),
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  sensitivity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  requiresEvidence: z.boolean().default(false),
});
const definitionUpdateSchema = definitionSchema.omit({ code: true, description: true }).partial().extend({
  description: z.string().max(500).nullable().optional(),
  reason: z.string().min(5).max(500),
}).refine((value) => Object.keys(value).some((key) => key !== "reason"), {
  message: "At least one definition field must be changed.",
});
const reasonSchema = z.object({ reason: z.string().min(5).max(500) });
const listDefinitionsSchema = z.object({ includeInactive: z.stringbool().default(false) });
const listAssignmentsSchema = z.object({ includeHistory: z.stringbool().default(false) });
const assignmentSchema = z.object({
  classificationId: z.uuid(),
  validFrom: z.coerce.date().max(new Date()),
  validUntil: z.coerce.date().optional(),
}).refine((value) => !value.validUntil || value.validUntil > value.validFrom, {
  message: "Classification expiry must be after its start.",
});
const evidenceFieldsSchema = z.object({
  evidenceType: z.string().min(2).max(80),
  issuingAuthority: z.string().max(120).optional(),
  maskedDocumentNumber: z.string().max(80).optional(),
  issuedAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
});

export async function registerClassificationRoutes(
  app: FastifyInstance,
  service: ClassificationService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
  storage: R2Storage,
  config: AppConfig,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);
  const protectedBy = (permission: string) => [authenticate, requirePermission(authorizationService, permission)];

  app.get("/people/classification-definitions", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_MANAGE_DEFINITIONS),
  }, async (request) => service.listDefinitions(listDefinitionsSchema.parse(request.query).includeInactive));
  app.get("/people/classification-catalog", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_ASSIGN),
  }, async () => service.listDefinitions(false));
  app.post("/people/classification-definitions", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_MANAGE_DEFINITIONS),
  }, async (request, reply) => {
    const definition = await service.createDefinition(definitionSchema.parse(request.body), request.auth!.accountId);
    return reply.status(201).send(definition);
  });
  app.patch("/people/classification-definitions/:definitionId", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_MANAGE_DEFINITIONS),
  }, async (request) => {
    const { definitionId } = definitionParams.parse(request.params);
    return service.updateDefinition(definitionId, definitionUpdateSchema.parse(request.body), request.auth!.accountId);
  });
  app.post("/people/classification-definitions/:definitionId/deactivate", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_MANAGE_DEFINITIONS),
  }, async (request) => {
    const { definitionId } = definitionParams.parse(request.params);
    return service.setDefinitionActive(definitionId, false, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.post("/people/classification-definitions/:definitionId/reactivate", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_MANAGE_DEFINITIONS),
  }, async (request) => {
    const { definitionId } = definitionParams.parse(request.params);
    return service.setDefinitionActive(definitionId, true, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.get("/people/:personId/classifications", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_ASSIGN),
  }, async (request) => {
    const { personId } = personParams.parse(request.params);
    return service.listPersonClassifications(
      personId,
      listAssignmentsSchema.parse(request.query).includeHistory,
      request.auth!.accountId,
    );
  });
  app.post("/people/:personId/classifications", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_ASSIGN),
  }, async (request, reply) => {
    const { personId } = personParams.parse(request.params);
    const assignment = await service.assign(personId, assignmentSchema.parse(request.body), request.auth!.accountId);
    return reply.status(201).send(assignment);
  });
  app.post("/people/classifications/:personClassificationId/evidence", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_ASSIGN),
  }, async (request, reply) => {
    const { personClassificationId } = assignmentParams.parse(request.params);
    const upload = await uploadEvidenceFile(request, storage, config, `people/classifications/${personClassificationId}`);
    try {
      const { fields: rawFields, ...fileMetadata } = upload;
      const evidence = await service.addEvidence({
        personClassificationId,
        ...evidenceFieldsSchema.parse(rawFields),
        ...fileMetadata,
      }, request.auth!.accountId);
      return reply.status(201).send(evidence);
    } catch (error) {
      await storage.delete(upload.storageObjectKey).catch((cleanupError: unknown) => {
        request.log.error({ err: cleanupError }, "Failed to remove orphaned classification evidence");
      });
      throw error;
    }
  });
  app.post("/people/classifications/:personClassificationId/verify", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_VERIFY),
  }, async (request) => {
    const { personClassificationId } = assignmentParams.parse(request.params);
    return service.verify(personClassificationId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.post("/people/classifications/:personClassificationId/revoke", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_VERIFY),
  }, async (request) => {
    const { personClassificationId } = assignmentParams.parse(request.params);
    return service.revoke(personClassificationId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.post("/people/classifications/expire-due", {
    preHandler: protectedBy(PERMISSIONS.CLASSIFICATION_VERIFY),
  }, async (request) => service.expireDue(request.auth!.accountId));
}
