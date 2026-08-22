import type { FastifyRequest } from "fastify";
import { AuthenticationError } from "../errors/application-error.js";
import type { IdentityService } from "../../modules/identity/identity.service.js";
import { setAuthenticatedActor } from "../request-context.js";

export function requireAuthentication(identityService: IdentityService) {
  return async function authenticateRequest(request: FastifyRequest): Promise<void> {
    try {
      await request.jwtVerify();
      request.auth = await identityService.authenticate(request.user.sub, request.user.sid, request.user.sv);
      setAuthenticatedActor(request.auth.accountId, request.auth.personId);
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw error;
      }
      throw new AuthenticationError();
    }
  };
}
