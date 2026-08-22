import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { IdentityService } from "../identity/identity.service.js";
import type { AuthorizationService } from "./authorization.service.js";
import type { BootstrapGovernanceService } from "./bootstrap-governance.service.js";
import { PERMISSIONS } from "./permissions.js";

const governanceAssignmentSchema = z.object({
  accountId: z.uuid(),
  positionId: z.uuid(),
  sourceOfAuthority: z.string().min(3).max(200),
  endAt: z.coerce.date().optional(),
});

const completeBootstrapGovernanceSchema = z.object({
  accessAdministrator: governanceAssignmentSchema,
  accessApprover: governanceAssignmentSchema,
  reason: z.string().min(10).max(1000),
});

export async function registerBootstrapGovernanceRoutes(
  app: FastifyInstance,
  service: BootstrapGovernanceService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  app.post("/access-control/bootstrap-governance/complete", {
    config: { rateLimit: { max: 3, timeWindow: "1 minute" } },
    preHandler: [
      requireAuthentication(identityService),
      requirePermission(authorizationService, PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES),
    ],
  }, async (request, reply) => {
    const body = completeBootstrapGovernanceSchema.parse(request.body);
    const result = await service.complete(body, request.auth!.accountId);
    return reply.status(201).send(result);
  });
}
