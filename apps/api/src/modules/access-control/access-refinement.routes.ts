import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { IdentityService } from "../identity/identity.service.js";
import type { AccessRefinementService } from "./access-refinement.service.js";
import type { AuthorizationService } from "./authorization.service.js";
import { PERMISSIONS } from "./permissions.js";

const positionParams = z.object({ positionId: z.uuid() });
const roleParams = z.object({ roleId: z.uuid() });
const assignmentRoleParams = z.object({ assignmentRoleId: z.uuid() });
const requestParams = z.object({ changeRequestId: z.uuid() });
const policyParams = z.object({ policyId: z.uuid() });
const reasonSchema = z.object({ reason: z.string().min(5).max(1000) });
const scopeSchema = z.object({
  scopeType: z.enum(["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"]),
  scopeValue: z.string().min(1).max(160),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
}).refine((value) => !value.endsAt || !value.startsAt || value.endsAt > value.startsAt, {
  message: "Scope end must be after scope start.",
});
const scopeReplacementSchema = reasonSchema.extend({ scopes: z.array(scopeSchema).min(1).max(50) });
const policySchema = z.object({
  firstRoleId: z.uuid(),
  secondRoleId: z.uuid(),
  mode: z.enum(["SAME_ASSIGNMENT", "SAME_ACCOUNT"]),
  description: z.string().min(5).max(500),
});
const policyListSchema = z.object({ includeInactive: z.stringbool().default(false) });

export async function registerAccessRefinementRoutes(
  app: FastifyInstance,
  service: AccessRefinementService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);
  const protectedBy = (permission: string) => [authenticate, requirePermission(authorizationService, permission)];

  for (const [entity, active, permission] of [
    ["positions", false, PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS],
    ["positions", true, PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS],
    ["roles", false, PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES],
    ["roles", true, PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES],
  ] as const) {
    const action = active ? "reactivate" : "deactivate";
    app.post(`/access-control/${entity}/:${entity === "positions" ? "positionId" : "roleId"}/${action}`, {
      preHandler: protectedBy(permission),
    }, async (request) => {
      const reason = reasonSchema.parse(request.body).reason;
      if (entity === "positions") {
        return service.setPositionActive(positionParams.parse(request.params).positionId, active, reason, request.auth!.accountId);
      }
      return service.setRoleActive(roleParams.parse(request.params).roleId, active, reason, request.auth!.accountId);
    });
  }

  app.post("/access-control/assignment-roles/:assignmentRoleId/suspend", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ASSIGNMENT_ROLES),
  }, async (request) => {
    const { assignmentRoleId } = assignmentRoleParams.parse(request.params);
    return service.suspendAssignmentRole(assignmentRoleId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.post("/access-control/assignment-roles/:assignmentRoleId/restore", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ASSIGNMENT_ROLES),
  }, async (request, reply) => {
    const { assignmentRoleId } = assignmentRoleParams.parse(request.params);
    const change = await service.requestRoleRestoration(assignmentRoleId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
    return reply.status(202).send(change);
  });
  app.put("/access-control/assignment-roles/:assignmentRoleId/scopes", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ASSIGNMENT_ROLES),
  }, async (request, reply) => {
    const { assignmentRoleId } = assignmentRoleParams.parse(request.params);
    const { scopes, reason } = scopeReplacementSchema.parse(request.body);
    const change = await service.requestScopeReplacement(assignmentRoleId, scopes, reason, request.auth!.accountId);
    return reply.status(202).send(change);
  });
  app.post("/access-control/change-requests/:changeRequestId/cancel", { preHandler: [authenticate] }, async (request) => {
    const { changeRequestId } = requestParams.parse(request.params);
    return service.cancelRequest(changeRequestId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.get("/access-control/role-conflict-policies", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_CONFLICT_POLICIES),
  }, async (request) => service.listConflictPolicies(policyListSchema.parse(request.query).includeInactive));
  app.post("/access-control/role-conflict-policies", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_CONFLICT_POLICIES),
  }, async (request, reply) => {
    const body = policySchema.parse(request.body);
    const policy = await service.createConflictPolicy(
      body.firstRoleId,
      body.secondRoleId,
      body.mode,
      body.description,
      request.auth!.accountId,
    );
    return reply.status(201).send(policy);
  });
  app.post("/access-control/role-conflict-policies/:policyId/deactivate", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_CONFLICT_POLICIES),
  }, async (request) => {
    const { policyId } = policyParams.parse(request.params);
    return service.deactivateConflictPolicy(policyId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
}
