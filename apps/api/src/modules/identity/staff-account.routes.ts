import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { IdentityService } from "./identity.service.js";
import { StaffAccountService } from "./staff-account.service.js";

const provisionSchema = z.object({
  personId: z.uuid(),
  email: z.email(),
  temporaryPassword: z.string().min(12).max(200),
});

export async function registerStaffAccountRoutes(
  app: FastifyInstance,
  service: StaffAccountService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  app.post("/identity/staff-accounts", {
    preHandler: [
      requireAuthentication(identityService),
      requirePermission(authorizationService, PERMISSIONS.IDENTITY_PROVISION_STAFF_ACCOUNT),
    ],
  }, async (request, reply) => {
    const body = provisionSchema.parse(request.body);
    const account = await service.provision(body, request.auth!.accountId);
    return reply.status(201).send(account);
  });
}
