import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { IdentityService } from "../identity/identity.service.js";
import { AccessControlService } from "./access-control.service.js";
import type { AccessChangeReviewService } from "./access-change-review.service.js";
import type { AccessChangeService } from "./access-change.service.js";
import type { AuthorizationService } from "./authorization.service.js";
import { PERMISSIONS } from "./permissions.js";

const positionParams = z.object({ positionId: z.uuid() });
const roleParams = z.object({ roleId: z.uuid() });
const assignmentParams = z.object({ assignmentId: z.uuid() });
const assignmentRoleParams = z.object({ assignmentRoleId: z.uuid() });
const overrideParams = z.object({ overrideId: z.uuid() });
const changeRequestParams = z.object({ changeRequestId: z.uuid() });

const definitionSchema = z.object({
  code: z.string().regex(/^[A-Z][A-Z0-9_]{2,79}$/),
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
});

const roleSchema = definitionSchema.extend({ requiresMfa: z.boolean().default(false) });
const roleIdsSchema = z.object({ roleIds: z.array(z.uuid()).max(50) });
const rolePermissionsSchema = z.object({
  permissions: z.array(z.object({ permissionId: z.uuid(), effect: z.enum(["ALLOW", "DENY"]) })).max(200),
  reason: z.string().min(5).max(1000),
});

const scopeSchema = z.object({
  scopeType: z.enum(["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"]),
  scopeValue: z.string().min(1).max(160),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
}).refine((value) => !value.endsAt || !value.startsAt || value.endsAt > value.startsAt, {
  message: "Scope end must be after scope start.",
});

const assignmentRoleSchema = z.object({
  roleId: z.uuid(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
  scopes: z.array(scopeSchema).min(1).max(50),
}).refine((value) => !value.endsAt || value.endsAt > value.startsAt, {
  message: "Role grant end must be after its start.",
});
const assignmentRoleChangeSchema = assignmentRoleSchema.and(z.object({ reason: z.string().min(5).max(1000) }));

const assignmentSchema = z.object({
  personId: z.uuid(),
  accountId: z.uuid(),
  positionId: z.uuid(),
  startAt: z.coerce.date(),
  endAt: z.coerce.date().optional(),
  sourceOfAuthority: z.string().max(200).optional(),
  notes: z.string().max(1000).optional(),
  roles: z.array(assignmentRoleSchema).min(1).max(20),
}).refine((value) => !value.endAt || value.endAt > value.startAt, {
  message: "Assignment end must be after its start.",
});

const reasonSchema = z.object({ reason: z.string().min(5).max(500) });
const overrideSchema = z.object({
  permissionId: z.uuid(),
  effect: z.enum(["ALLOW", "DENY"]),
  scopeType: z.enum(["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"]),
  scopeValue: z.string().min(1).max(160),
  reason: z.string().min(5).max(500),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
}).refine((value) => !value.endsAt || value.endsAt > value.startsAt, {
  message: "Override end must be after its start.",
});

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
const assignmentListSchema = paginationSchema.extend({
  view: z.enum(["current", "history"]).default("current"),
});
const changeRequestQuerySchema = paginationSchema.extend({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
});

export async function registerAccessControlRoutes(
  app: FastifyInstance,
  service: AccessControlService,
  changeService: AccessChangeService,
  changeReviewService: AccessChangeReviewService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);
  const protectedBy = (permission: string) => [authenticate, requirePermission(authorizationService, permission)];

  app.get("/access-control/current-permissions", {
    preHandler: authenticate,
  }, async (request) => ({
    permissionCodes: await authorizationService.listAvailablePermissionCodes(request.auth!.accountId),
    mfaVerified: request.auth!.mfaVerified,
  }));

  app.get("/access-control/positions", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS),
  }, async () => service.listPositions());

  app.post("/access-control/positions", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS),
  }, async (request, reply) => {
    const body = definitionSchema.parse(request.body);
    const position = await service.createPosition(body, request.auth!.accountId);
    return reply.status(201).send(position);
  });

  app.put("/access-control/positions/:positionId/default-roles", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS),
  }, async (request, reply) => {
    const { positionId } = positionParams.parse(request.params);
    const { roleIds } = roleIdsSchema.parse(request.body);
    await service.replacePositionDefaults(positionId, [...new Set(roleIds)], request.auth!.accountId);
    return reply.status(204).send();
  });

  app.get("/access-control/roles", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES),
  }, async () => service.listRoles());

  app.get("/access-control/permissions", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES),
  }, async () => service.listPermissions());

  app.post("/access-control/roles", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES),
  }, async (request, reply) => {
    const body = roleSchema.parse(request.body);
    const role = await service.createRole(body, request.auth!.accountId);
    return reply.status(201).send(role);
  });

  app.put("/access-control/roles/:roleId/permissions", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES),
  }, async (request, reply) => {
    const { roleId } = roleParams.parse(request.params);
    const { permissions, reason } = rolePermissionsSchema.parse(request.body);
    const changeRequest = await changeService.requestRolePermissions(roleId, permissions, reason, request.auth!.accountId);
    return reply.status(202).send(changeRequest);
  });

  app.post("/access-control/official-assignments", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_CREATE_ASSIGNMENT),
  }, async (request, reply) => {
    const body = assignmentSchema.parse(request.body);
    const assignment = await service.createAssignment(body, request.auth!.accountId);
    return reply.status(201).send(assignment);
  });

  app.get("/access-control/official-assignments", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_VIEW_ASSIGNMENTS),
  }, async (request) => {
    const query = assignmentListSchema.parse(request.query);
    return service.listAssignments(query.page, query.pageSize, query.view);
  });

  app.get("/access-control/official-assignments/:assignmentId", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_VIEW_ASSIGNMENTS),
  }, async (request) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    return service.getAssignmentReview(assignmentId, request.auth!.accountId);
  });

  app.post("/access-control/official-assignments/:assignmentId/approve", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_APPROVE_ASSIGNMENT),
  }, async (request) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    return service.approveAssignment(assignmentId, request.auth!.accountId);
  });

  app.post("/access-control/official-assignments/:assignmentId/suspend", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_SUSPEND_ASSIGNMENT),
  }, async (request) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    return service.changeAssignmentStatus(assignmentId, "SUSPENDED", reason, request.auth!.accountId);
  });

  app.post("/access-control/official-assignments/:assignmentId/resume", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_RESUME_ASSIGNMENT),
  }, async (request) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    return service.resumeAssignment(assignmentId, reason, request.auth!.accountId);
  });

  app.post("/access-control/official-assignments/:assignmentId/end", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_END_ASSIGNMENT),
  }, async (request) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    return service.endAssignment(assignmentId, reason, request.auth!.accountId);
  });

  app.post("/access-control/official-assignments/:assignmentId/revoke", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_REVOKE_ASSIGNMENT),
  }, async (request) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    return service.changeAssignmentStatus(assignmentId, "REVOKED", reason, request.auth!.accountId);
  });

  app.get("/access-control/official-assignments/:assignmentId/role-differences", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_VIEW_ASSIGNMENTS),
  }, async (request) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    return service.roleDifferences(assignmentId);
  });

  app.post("/access-control/official-assignments/:assignmentId/roles", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ASSIGNMENT_ROLES),
  }, async (request, reply) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    const { reason, ...body } = assignmentRoleChangeSchema.parse(request.body);
    const changeRequest = await changeService.requestAssignmentRole(assignmentId, body, reason, request.auth!.accountId);
    return reply.status(202).send(changeRequest);
  });

  app.post("/access-control/assignment-roles/:assignmentRoleId/revoke", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_ASSIGNMENT_ROLES),
  }, async (request, reply) => {
    const { assignmentRoleId } = assignmentRoleParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    const changeRequest = await changeService.requestAssignmentRoleRevocation(assignmentRoleId, reason, request.auth!.accountId);
    return reply.status(202).send(changeRequest);
  });

  app.post("/access-control/official-assignments/:assignmentId/permission-overrides", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_OVERRIDES),
  }, async (request, reply) => {
    const { assignmentId } = assignmentParams.parse(request.params);
    const body = overrideSchema.parse(request.body);
    const changeRequest = await changeService.requestOverride(assignmentId, body, request.auth!.accountId);
    return reply.status(202).send(changeRequest);
  });

  app.post("/access-control/permission-overrides/:overrideId/revoke", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_MANAGE_OVERRIDES),
  }, async (request, reply) => {
    const { overrideId } = overrideParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    const changeRequest = await changeService.requestOverrideRevocation(overrideId, reason, request.auth!.accountId);
    return reply.status(202).send(changeRequest);
  });

  app.get("/access-control/change-requests", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES),
  }, async (request) => {
    const query = changeRequestQuerySchema.parse(request.query);
    return changeService.list(query.status, query.page, query.pageSize);
  });

  app.get("/access-control/change-requests/:changeRequestId", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES),
  }, async (request) => {
    const { changeRequestId } = changeRequestParams.parse(request.params);
    return changeReviewService.get(changeRequestId, request.auth!.accountId);
  });

  app.post("/access-control/change-requests/:changeRequestId/approve", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES),
  }, async (request) => {
    const { changeRequestId } = changeRequestParams.parse(request.params);
    return changeService.approve(changeRequestId, request.auth!.accountId);
  });

  app.post("/access-control/change-requests/:changeRequestId/reject", {
    preHandler: protectedBy(PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES),
  }, async (request) => {
    const { changeRequestId } = changeRequestParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    return changeService.reject(changeRequestId, reason, request.auth!.accountId);
  });
}
