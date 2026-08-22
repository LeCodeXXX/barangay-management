import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { AccountAdminService } from "./account-admin.service.js";
import type { IdentityService } from "./identity.service.js";

const accountParams = z.object({ accountId: z.uuid() });
const sessionParams = z.object({ accountId: z.uuid(), sessionId: z.uuid() });
const reasonSchema = z.object({ reason: z.string().min(5).max(500) });
const accountListSchema = z.object({
  status: z.enum(["PENDING_VERIFICATION", "ACTIVE", "SUSPENDED", "DISABLED", "CLOSED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
const sessionListSchema = z.object({
  includeRevoked: z.stringbool().default(false),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export async function registerAccountAdminRoutes(
  app: FastifyInstance,
  service: AccountAdminService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);
  const protectedBy = (permission: string) => [authenticate, requirePermission(authorizationService, permission)];
  const statusHandlers = protectedBy(PERMISSIONS.IDENTITY_ACCOUNT_ADMIN);
  const sessionHandlers = protectedBy(PERMISSIONS.IDENTITY_SESSION_ADMIN);

  app.get("/identity/accounts", { preHandler: statusHandlers }, async (request) => {
    const query = accountListSchema.parse(request.query);
    return service.list(query.status, query.page, query.pageSize, request.auth!.accountId);
  });
  for (const [path, status] of [
    ["suspend", "SUSPENDED"],
    ["disable", "DISABLED"],
    ["restore", "ACTIVE"],
    ["close", "CLOSED"],
  ] as const) {
    app.post(`/identity/accounts/:accountId/${path}`, { preHandler: statusHandlers }, async (request) => {
      const { accountId } = accountParams.parse(request.params);
      return service.changeStatus(accountId, status, reasonSchema.parse(request.body).reason, request.auth!.accountId);
    });
  }
  app.post("/identity/accounts/:accountId/require-mfa-recovery", {
    preHandler: protectedBy(PERMISSIONS.IDENTITY_MFA_RECOVERY_ADMIN),
  }, async (request) => {
    const { accountId } = accountParams.parse(request.params);
    return service.requireMfaRecovery(accountId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.get("/identity/accounts/:accountId/sessions", { preHandler: sessionHandlers }, async (request) => {
    const { accountId } = accountParams.parse(request.params);
    const query = sessionListSchema.parse(request.query);
    return service.listSessions(accountId, query.includeRevoked, query.page, query.pageSize, request.auth!.accountId);
  });
  app.post("/identity/accounts/:accountId/sessions/:sessionId/revoke", { preHandler: sessionHandlers }, async (request) => {
    const { accountId, sessionId } = sessionParams.parse(request.params);
    return service.revokeSession(accountId, sessionId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.post("/identity/accounts/:accountId/sessions/revoke-all", { preHandler: sessionHandlers }, async (request) => {
    const { accountId } = accountParams.parse(request.params);
    return service.revokeAllSessions(accountId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
}
