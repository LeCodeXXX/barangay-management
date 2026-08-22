import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import type { AccountLinkService } from "./account-link.service.js";
import type { IdentityService } from "./identity.service.js";

const accountParams = z.object({ accountId: z.uuid() });
const linkParams = z.object({ linkId: z.uuid() });
const linkSchema = z.object({
  personId: z.uuid(),
  identityVerificationId: z.uuid(),
  reason: z.string().min(5).max(1000),
});
const reasonSchema = z.object({ reason: z.string().min(5).max(1000) });

export async function registerAccountLinkRoutes(
  app: FastifyInstance,
  service: AccountLinkService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const preHandler = [
    requireAuthentication(identityService),
    requirePermission(authorizationService, PERMISSIONS.IDENTITY_MANAGE_ACCOUNT_LINK),
  ];

  app.post("/identity/accounts/:accountId/person-link", { preHandler }, async (request, reply) => {
    const { accountId } = accountParams.parse(request.params);
    const body = linkSchema.parse(request.body);
    const link = await service.link(accountId, body.personId, body.identityVerificationId, body.reason, request.auth!.accountId);
    return reply.status(201).send(link);
  });

  app.post("/identity/account-links/:linkId/revoke", { preHandler }, async (request) => {
    const { linkId } = linkParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    return service.unlink(linkId, reason, request.auth!.accountId);
  });
}
