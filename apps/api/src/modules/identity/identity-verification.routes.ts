import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { IdentityService } from "./identity.service.js";
import { IdentityVerificationService } from "./identity-verification.service.js";

const createSchema = z.object({
  personId: z.uuid(),
  accountId: z.uuid().optional(),
  purpose: z.enum(["ACCOUNT_LINK", "OFFICIAL_ASSIGNMENT", "GENERAL_IDENTITY"]),
  verificationMethod: z.string().min(3).max(80),
});
const paramsSchema = z.object({ verificationId: z.uuid() });
const listSchema = z.object({
  status: z.enum(["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED", "EXPIRED"]).optional(),
  personId: z.uuid().optional(),
  accountId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
const decisionSchema = z.object({
  reasonCode: z.string().min(2).max(80),
  notes: z.string().max(1000).optional(),
});

export async function registerIdentityVerificationRoutes(
  app: FastifyInstance,
  service: IdentityVerificationService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const preHandler = [
    requireAuthentication(identityService),
    requirePermission(authorizationService, PERMISSIONS.IDENTITY_VERIFICATION_REVIEW),
  ];
  app.get("/identity/verifications", { preHandler }, async (request) => {
    return service.list(listSchema.parse(request.query), request.auth!.accountId);
  });
  app.get("/identity/verifications/:verificationId", { preHandler }, async (request) => {
    const { verificationId } = paramsSchema.parse(request.params);
    return service.get(verificationId, request.auth!.accountId);
  });
  app.post("/identity/verifications", { preHandler }, async (request, reply) => {
    const body = createSchema.parse(request.body);
    const verification = await service.create(body, request.auth!.accountId);
    return reply.status(201).send(verification);
  });
  app.post("/identity/verifications/:verificationId/approve", { preHandler }, async (request) => {
    const { verificationId } = paramsSchema.parse(request.params);
    const body = decisionSchema.parse(request.body);
    return service.decide(verificationId, { ...body, approved: true }, request.auth!.accountId);
  });
  app.post("/identity/verifications/:verificationId/reject", { preHandler }, async (request) => {
    const { verificationId } = paramsSchema.parse(request.params);
    const body = decisionSchema.parse(request.body);
    return service.decide(verificationId, { ...body, approved: false }, request.auth!.accountId);
  });
}
