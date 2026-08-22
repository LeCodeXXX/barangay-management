import type { FastifyRequest } from "fastify";
import type { ScopeType } from "@prisma/client";
import { AuthenticationError, PasswordChangeRequiredError } from "../errors/application-error.js";
import type { AuthorizationService } from "../../modules/access-control/authorization.service.js";
import { setRequestAuthorization } from "../request-context.js";

export function requirePermission(
  authorizationService: AuthorizationService,
  permissionCode: string,
  scope: { type: ScopeType; value: string } = { type: "BARANGAY", value: "CURRENT" },
) {
  return async function authorizeRequest(request: FastifyRequest): Promise<void> {
    if (!request.auth) {
      throw new AuthenticationError();
    }
    if (request.auth.mustChangePassword) throw new PasswordChangeRequiredError();
    const authorization = await authorizationService.require(
      request.auth.accountId,
      permissionCode,
      scope,
      request.auth.mfaVerified,
    );
    setRequestAuthorization({
      assignmentIds: authorization.assignmentIds,
      roleCodes: authorization.roleCodes,
      positionCodes: authorization.positionCodes,
      permissionCode,
      scopeType: scope.type,
      scopeValue: scope.value,
    });
  };
}
