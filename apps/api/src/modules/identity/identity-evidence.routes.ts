import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/environment.js";
import type { R2Storage } from "../../infrastructure/storage/r2-storage.js";
import { ApplicationError } from "../../shared/errors/application-error.js";
import { uploadEvidenceFile } from "../../shared/files/evidence-upload.js";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { IdentityEvidenceService } from "./identity-evidence.service.js";
import type { IdentityService } from "./identity.service.js";

const verificationParams = z.object({ verificationId: z.uuid() });
const evidenceParams = z.object({ evidenceId: z.uuid() });
const reasonSchema = z.object({ reason: z.string().min(5).max(500) });
const evidenceFieldsSchema = z.object({
  evidenceType: z.string().min(2).max(80),
  issuingAuthority: z.string().max(120).optional(),
  maskedDocumentNumber: z.string().max(80).optional(),
  issuedAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
  reason: z.string().min(5).max(500).optional(),
}).refine((value) => !value.expiresAt || !value.issuedAt || value.expiresAt > value.issuedAt, {
  message: "Evidence expiry must be after its issue date.",
});

export async function registerIdentityEvidenceRoutes(
  app: FastifyInstance,
  service: IdentityEvidenceService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
  storage: R2Storage,
  config: AppConfig,
): Promise<void> {
  const preHandler = [
    requireAuthentication(identityService),
    requirePermission(authorizationService, PERMISSIONS.IDENTITY_EVIDENCE_MANAGE),
  ];
  app.get("/identity/verifications/:verificationId/evidence", { preHandler }, async (request) => {
    const { verificationId } = verificationParams.parse(request.params);
    return service.list(verificationId, request.auth!.accountId);
  });
  app.post("/identity/verifications/:verificationId/evidence", { preHandler }, async (request, reply) => {
    const { verificationId } = verificationParams.parse(request.params);
    const upload = await uploadEvidenceFile(request, storage, config, `identity/verifications/${verificationId}`);
    try {
      const { fields: rawFields, ...fileMetadata } = upload;
      const { reason: _reason, ...fields } = evidenceFieldsSchema.parse(rawFields);
      const evidence = await service.add({ identityVerificationId: verificationId, ...fields, ...fileMetadata }, request.auth!.accountId);
      return reply.status(201).send(evidence);
    } catch (error) {
      await cleanupUpload(storage, upload.storageObjectKey, request, "identity evidence");
      throw error;
    }
  });
  app.post("/identity/verifications/:verificationId/evidence/:evidenceId/replace", { preHandler }, async (request, reply) => {
    const { verificationId } = verificationParams.parse(request.params);
    const { evidenceId } = evidenceParams.parse(request.params);
    const upload = await uploadEvidenceFile(request, storage, config, `identity/verifications/${verificationId}`);
    try {
      const { fields: rawFields, ...fileMetadata } = upload;
      const { reason, ...fields } = evidenceFieldsSchema.parse(rawFields);
      if (!reason) throw new ApplicationError("A replacement reason is required.", 400, "VALIDATION_ERROR");
      const evidence = await service.replace(
        evidenceId,
        { identityVerificationId: verificationId, ...fields, ...fileMetadata },
        reason,
        request.auth!.accountId,
      );
      return reply.status(201).send(evidence);
    } catch (error) {
      await cleanupUpload(storage, upload.storageObjectKey, request, "replacement identity evidence");
      throw error;
    }
  });
  app.post("/identity/evidence/:evidenceId/invalidate", { preHandler }, async (request) => {
    const { evidenceId } = evidenceParams.parse(request.params);
    return service.invalidate(evidenceId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.post("/identity/evidence/expire-due", { preHandler }, async (request) => service.expireDue(request.auth!.accountId));
}

async function cleanupUpload(
  storage: R2Storage,
  objectKey: string,
  request: { log: { error(value: unknown, message: string): void } },
  label: string,
) {
  await storage.delete(objectKey).catch((cleanupError: unknown) => {
    request.log.error({ err: cleanupError }, `Failed to remove orphaned ${label}`);
  });
}
