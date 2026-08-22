import type { FastifyRequest } from "fastify";
import type { ScopeType } from "@prisma/client";
import { AuthenticationError } from "../errors/application-error.js";
import type { AuthorizationService } from "../../modules/access-control/authorization.service.js";

export function requirePermission(
  authorizationService: AuthorizationService,
  permissionCode: string,
  scope: { type: ScopeType; value: string } = { type: "BARANGAY", value: "CURRENT" },
) {
  return async function authorizeRequest(request: FastifyRequest): Promise<void> {
    if (!request.auth) {
      throw new AuthenticationError();
    }
    await authorizationService.require(request.auth.accountId, permissionCode, scope);
  };
}
