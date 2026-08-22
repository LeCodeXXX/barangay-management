import type { PermissionEffect, Prisma, PrismaClient, ScopeType } from "@prisma/client";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";
import { AccessRefinementService } from "./access-refinement.service.js";
import {
  actorHoldsRole,
  createPendingChange,
  jsonValue,
  requireEligibleOfficialAccount,
  requireTargetMfa,
  sortPermissionItems,
  uniquePermissionItems,
  validateContainedDates,
  validateRoleScopes,
} from "./access-change.helpers.js";
import { assertNoRoleConflicts } from "./role-conflict.rules.js";

interface RoleScopeInput {
  scopeType: ScopeType;
  scopeValue: string;
  startsAt?: Date | undefined;
  endsAt?: Date | undefined;
}

interface AssignmentRoleInput {
  roleId: string;
  startsAt: Date;
  endsAt?: Date | undefined;
  scopes: RoleScopeInput[];
}

interface OverrideInput {
  permissionId: string;
  effect: PermissionEffect;
  scopeType: ScopeType;
  scopeValue: string;
  reason: string;
  startsAt: Date;
  endsAt?: Date | undefined;
}

const permissionItemSchema = z.object({ permissionId: z.uuid(), effect: z.enum(["ALLOW", "DENY"]) });
const rolePermissionsPayloadSchema = z.object({
  permissions: z.array(permissionItemSchema),
  expectedCurrent: z.array(permissionItemSchema),
});
const scopePayloadSchema = z.object({
  scopeType: z.enum(["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"]),
  scopeValue: z.string(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
});
const assignmentRolePayloadSchema = z.object({
  roleId: z.uuid(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
  scopes: z.array(scopePayloadSchema).min(1),
});
const assignmentRoleRevocationPayloadSchema = z.object({ assignmentRoleId: z.uuid() });
const overridePayloadSchema = z.object({
  permissionId: z.uuid(),
  effect: z.enum(["ALLOW", "DENY"]),
  scopeType: z.enum(["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"]),
  scopeValue: z.string(),
  reason: z.string(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
});
const overrideRevocationPayloadSchema = z.object({ overrideId: z.uuid() });

export class AccessChangeService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
    private readonly refinements = new AccessRefinementService(prisma, audit),
  ) {}

  async requestRolePermissions(
    roleId: string,
    permissions: Array<{ permissionId: string; effect: PermissionEffect }>,
    reason: string,
    actorAccountId: string,
  ) {
    const uniquePermissions = uniquePermissionItems(permissions);
    return this.prisma.$transaction(async (transaction) => {
      const [role, permissionCount, previous, openRequest] = await Promise.all([
        transaction.role.findFirst({ where: { id: roleId, active: true }, select: { id: true } }),
        transaction.permission.count({ where: { id: { in: uniquePermissions.map((item) => item.permissionId) }, active: true } }),
        transaction.rolePermission.findMany({ where: { roleId }, select: { permissionId: true, effect: true } }),
        transaction.accessControlChangeRequest.findFirst({
          where: { type: "ROLE_PERMISSIONS_REPLACE", targetId: roleId, status: "PENDING" },
          select: { id: true },
        }),
      ]);
      if (!role) throw new NotFoundError("Active role");
      if (permissionCount !== uniquePermissions.length) throw new ConflictError("One or more permissions are missing or inactive.");
      if (openRequest) throw new ConflictError("This role already has a pending permission change.");
      if (await actorHoldsRole(transaction, actorAccountId, roleId)) {
        throw new ConflictError("You cannot request permission changes for a role you currently hold.", "SELF_ESCALATION_DENIED");
      }
      const request = await transaction.accessControlChangeRequest.create({
        data: {
          type: "ROLE_PERMISSIONS_REPLACE",
          targetId: roleId,
          payload: jsonValue({ permissions: uniquePermissions, expectedCurrent: sortPermissionItems(previous) }),
          reason,
          requestedByAccountId: actorAccountId,
        },
        select: { id: true, type: true, status: true, requestedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        action: "ACCESS_CHANGE_REQUESTED",
        targetType: "AccessControlChangeRequest",
        targetId: request.id,
        contextType: "Role",
        contextId: roleId,
        newValue: jsonValue({ type: request.type, permissions: uniquePermissions }),
        reason,
      }, transaction);
      return request;
    });
  }

  async requestAssignmentRole(
    assignmentId: string,
    input: AssignmentRoleInput,
    reason: string,
    actorAccountId: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const assignment = await transaction.officialAssignment.findUnique({
        where: { id: assignmentId },
        select: { id: true, personId: true, accountId: true, status: true, startAt: true, endAt: true },
      });
      if (!assignment) throw new NotFoundError("Official assignment");
      if (assignment.status !== "ACTIVE") throw new ConflictError("Roles can only be added to an active assignment.");
      if (assignment.accountId === actorAccountId) throw new ConflictError("You cannot add authority to your own assignment.", "SELF_ESCALATION_DENIED");
      await requireEligibleOfficialAccount(transaction, assignment.accountId, assignment.personId);
      validateContainedDates(input.startsAt, input.endsAt, assignment.startAt, assignment.endAt);
      validateRoleScopes(input.scopes, input.startsAt, input.endsAt);
      const role = await transaction.role.findFirst({
        where: { id: input.roleId, active: true },
        select: { id: true, requiresMfa: true },
      });
      if (!role) throw new NotFoundError("Active role");
      if (role.requiresMfa) await requireTargetMfa(transaction, assignment.accountId);
      const duplicate = await transaction.assignmentRole.findFirst({
        where: { officialAssignmentId: assignmentId, roleId: input.roleId, status: { in: ["ACTIVE", "SUSPENDED"] } },
        select: { id: true },
      });
      if (duplicate) throw new ConflictError("This assignment already has a current or suspended grant for the role.");
      await assertNoRoleConflicts(transaction, assignment.accountId, assignment.id, [input]);
      const request = await createPendingChange(
        transaction,
        "ASSIGNMENT_ROLE_GRANT",
        assignmentId,
        input,
        reason,
        actorAccountId,
      );
      await this.audit.record({
        actorAccountId,
        subjectPersonId: assignment.personId,
        action: "ACCESS_CHANGE_REQUESTED",
        targetType: "AccessControlChangeRequest",
        targetId: request.id,
        contextType: "OfficialAssignment",
        contextId: assignmentId,
        newValue: jsonValue({ type: request.type, roleId: input.roleId }),
        reason,
      }, transaction);
      return request;
    });
  }

  async requestAssignmentRoleRevocation(roleGrantId: string, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const roleGrant = await transaction.assignmentRole.findUnique({
        where: { id: roleGrantId },
        select: {
          id: true,
          status: true,
          roleId: true,
          officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } },
        },
      });
      if (!roleGrant) throw new NotFoundError("Assignment role");
      if (roleGrant.status !== "ACTIVE") throw new ConflictError("Only an active assignment role can be revoked.");
      if (roleGrant.officialAssignment.status !== "ACTIVE") throw new ConflictError("The target assignment is no longer active.");
      if (roleGrant.officialAssignment.accountId === actorAccountId) {
        throw new ConflictError("You cannot change roles on your own assignment.", "SELF_ESCALATION_DENIED");
      }
      const open = await transaction.accessControlChangeRequest.findFirst({
        where: { type: "ASSIGNMENT_ROLE_REVOKE", targetId: roleGrantId, status: "PENDING" }, select: { id: true },
      });
      if (open) throw new ConflictError("A revocation request for this assignment role is already pending.");
      const request = await transaction.accessControlChangeRequest.create({
        data: {
          type: "ASSIGNMENT_ROLE_REVOKE",
          targetId: roleGrantId,
          payload: { assignmentRoleId: roleGrantId },
          reason,
          requestedByAccountId: actorAccountId,
        },
        select: { id: true, type: true, status: true, requestedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: roleGrant.officialAssignment.personId,
        action: "ACCESS_CHANGE_REQUESTED",
        targetType: "AccessControlChangeRequest",
        targetId: request.id,
        contextType: "AssignmentRole",
        contextId: roleGrantId,
        newValue: { type: request.type, roleId: roleGrant.roleId },
        reason,
      }, transaction);
      return request;
    });
  }

  async requestOverride(assignmentId: string, input: OverrideInput, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const assignment = await transaction.officialAssignment.findUnique({
        where: { id: assignmentId },
        select: { id: true, personId: true, accountId: true, status: true, startAt: true, endAt: true },
      });
      if (!assignment) throw new NotFoundError("Official assignment");
      if (assignment.status !== "ACTIVE") throw new ConflictError("Overrides can only be added to an active assignment.");
      if (assignment.accountId === actorAccountId) throw new ConflictError("You cannot change overrides on your own assignment.", "SELF_ESCALATION_DENIED");
      await requireEligibleOfficialAccount(transaction, assignment.accountId, assignment.personId);
      validateContainedDates(input.startsAt, input.endsAt, assignment.startAt, assignment.endAt);
      const permission = await transaction.permission.findFirst({
        where: { id: input.permissionId, active: true },
        select: { id: true, riskLevel: true },
      });
      if (!permission) throw new NotFoundError("Active permission");
      if (input.effect === "ALLOW" && (permission.riskLevel === "HIGH" || permission.riskLevel === "CRITICAL")) {
        await requireTargetMfa(transaction, assignment.accountId);
      }
      const request = await createPendingChange(
        transaction,
        "PERMISSION_OVERRIDE_GRANT",
        assignmentId,
        input,
        input.reason,
        actorAccountId,
      );
      await this.audit.record({
        actorAccountId,
        subjectPersonId: assignment.personId,
        action: "ACCESS_CHANGE_REQUESTED",
        targetType: "AccessControlChangeRequest",
        targetId: request.id,
        contextType: "OfficialAssignment",
        contextId: assignmentId,
        newValue: jsonValue({ type: request.type, permissionId: input.permissionId, effect: input.effect }),
        reason: input.reason,
      }, transaction);
      return request;
    });
  }

  async requestOverrideRevocation(overrideId: string, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const override = await transaction.assignmentPermissionOverride.findUnique({
        where: { id: overrideId },
        select: {
          id: true,
          revokedAt: true,
          effect: true,
          permissionId: true,
          officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } },
        },
      });
      if (!override) throw new NotFoundError("Permission override");
      if (override.revokedAt) throw new ConflictError("The permission override is already revoked.");
      if (override.officialAssignment.status !== "ACTIVE") throw new ConflictError("The target assignment is no longer active.");
      if (override.officialAssignment.accountId === actorAccountId) {
        throw new ConflictError("You cannot revoke an override on your own assignment.", "SELF_ESCALATION_DENIED");
      }
      const open = await transaction.accessControlChangeRequest.findFirst({
        where: { type: "PERMISSION_OVERRIDE_REVOKE", targetId: overrideId, status: "PENDING" }, select: { id: true },
      });
      if (open) throw new ConflictError("A revocation request for this override is already pending.");
      const request = await transaction.accessControlChangeRequest.create({
        data: {
          type: "PERMISSION_OVERRIDE_REVOKE",
          targetId: overrideId,
          payload: { overrideId },
          reason,
          requestedByAccountId: actorAccountId,
        },
        select: { id: true, type: true, status: true, requestedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: override.officialAssignment.personId,
        action: "ACCESS_CHANGE_REQUESTED",
        targetType: "AccessControlChangeRequest",
        targetId: request.id,
        contextType: "AssignmentPermissionOverride",
        contextId: overrideId,
        newValue: { type: request.type, effect: override.effect, permissionId: override.permissionId },
        reason,
      }, transaction);
      return request;
    });
  }

  async list(status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" | undefined, page: number, pageSize: number) {
    const where = status ? { status } : {};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.accessControlChangeRequest.findMany({
        where,
        orderBy: { requestedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.accessControlChangeRequest.count({ where }),
    ]);
    return { items, page, pageSize, total };
  }

  async approve(requestId: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const request = await transaction.accessControlChangeRequest.findUnique({ where: { id: requestId } });
      if (!request) throw new NotFoundError("Access-control change request");
      if (request.status !== "PENDING") throw new ConflictError("Only pending access changes can be approved.");
      if (request.requestedByAccountId === actorAccountId) {
        throw new ConflictError("The requester cannot approve the same access change.", "SEPARATE_APPROVER_REQUIRED");
      }

      let subjectPersonId: string | undefined;
      if (request.type === "ROLE_PERMISSIONS_REPLACE") {
        await this.applyRolePermissions(transaction, request.targetId, request.payload, actorAccountId);
      } else if (request.type === "ASSIGNMENT_ROLE_GRANT") {
        subjectPersonId = await this.applyAssignmentRole(transaction, request.targetId, request.payload, actorAccountId);
      } else if (request.type === "ASSIGNMENT_ROLE_REVOKE") {
        subjectPersonId = await this.applyAssignmentRoleRevocation(transaction, request.payload, request.reason, actorAccountId);
      } else if (request.type === "ASSIGNMENT_ROLE_SCOPES_REPLACE" || request.type === "ASSIGNMENT_ROLE_RESTORE") {
        subjectPersonId = await this.refinements.applyChange(transaction, request, actorAccountId);
      } else if (request.type === "PERMISSION_OVERRIDE_GRANT") {
        subjectPersonId = await this.applyOverride(transaction, request.targetId, request.payload, actorAccountId);
      } else {
        subjectPersonId = await this.applyOverrideRevocation(transaction, request.payload, request.reason, actorAccountId);
      }
      const updated = await transaction.accessControlChangeRequest.update({
        where: { id: requestId },
        data: { status: "APPROVED", reviewedByAccountId: actorAccountId, reviewedAt: new Date(), appliedAt: new Date() },
        select: { id: true, type: true, status: true, appliedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        ...(subjectPersonId ? { subjectPersonId } : {}),
        action: "ACCESS_CHANGE_APPROVED_AND_APPLIED",
        targetType: "AccessControlChangeRequest",
        targetId: requestId,
        contextId: request.targetId,
        reason: request.reason,
      }, transaction);
      return updated;
    });
  }

  async reject(requestId: string, reason: string, actorAccountId: string) {
    const request = await this.prisma.accessControlChangeRequest.findUnique({
      where: { id: requestId },
      select: { id: true, status: true, requestedByAccountId: true },
    });
    if (!request) throw new NotFoundError("Access-control change request");
    if (request.status !== "PENDING") throw new ConflictError("Only pending access changes can be rejected.");
    if (request.requestedByAccountId === actorAccountId) {
      throw new ConflictError("The requester cannot review the same access change.", "SEPARATE_APPROVER_REQUIRED");
    }
    const updated = await this.prisma.accessControlChangeRequest.update({
      where: { id: requestId },
      data: { status: "REJECTED", reviewedByAccountId: actorAccountId, reviewedAt: new Date(), reviewReason: reason },
      select: { id: true, status: true, reviewedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      action: "ACCESS_CHANGE_REJECTED",
      targetType: "AccessControlChangeRequest",
      targetId: requestId,
      reason,
    });
    return updated;
  }

  private async applyRolePermissions(
    transaction: Prisma.TransactionClient,
    roleId: string,
    rawPayload: Prisma.JsonValue,
    actorAccountId: string,
  ): Promise<void> {
    const payload = rolePermissionsPayloadSchema.parse(rawPayload);
    if (await actorHoldsRole(transaction, actorAccountId, roleId)) {
      throw new ConflictError("You cannot approve permission changes for a role you currently hold.", "SELF_ESCALATION_DENIED");
    }
    const current = await transaction.rolePermission.findMany({ where: { roleId }, select: { permissionId: true, effect: true } });
    if (JSON.stringify(sortPermissionItems(current)) !== JSON.stringify(sortPermissionItems(payload.expectedCurrent))) {
      throw new ConflictError("The role permissions changed after this request was created. Reject it and create a new request.", "STALE_ACCESS_CHANGE");
    }
    const permissionCount = await transaction.permission.count({
      where: { id: { in: payload.permissions.map((item) => item.permissionId) }, active: true },
    });
    if (permissionCount !== payload.permissions.length) throw new ConflictError("One or more permissions are missing or inactive.");
    await transaction.rolePermission.deleteMany({ where: { roleId } });
    if (payload.permissions.length > 0) {
      await transaction.rolePermission.createMany({ data: payload.permissions.map((item) => ({ roleId, ...item })) });
    }
    await this.audit.record({
      actorAccountId,
      action: "ROLE_PERMISSIONS_REPLACED",
      targetType: "Role",
      targetId: roleId,
      oldValue: jsonValue({ permissions: current }),
      newValue: jsonValue({ permissions: payload.permissions }),
    }, transaction);
  }

  private async applyAssignmentRole(
    transaction: Prisma.TransactionClient,
    assignmentId: string,
    rawPayload: Prisma.JsonValue,
    actorAccountId: string,
  ): Promise<string> {
    const payload = assignmentRolePayloadSchema.parse(rawPayload);
    const assignment = await transaction.officialAssignment.findUnique({
      where: { id: assignmentId },
      select: { accountId: true, personId: true, status: true, startAt: true, endAt: true },
    });
    if (!assignment || assignment.status !== "ACTIVE") throw new ConflictError("The target assignment is no longer active.");
    if (assignment.accountId === actorAccountId) throw new ConflictError("You cannot approve authority for your own assignment.", "SELF_ESCALATION_DENIED");
    await requireEligibleOfficialAccount(transaction, assignment.accountId, assignment.personId);
    validateContainedDates(payload.startsAt, payload.endsAt, assignment.startAt, assignment.endAt);
    validateRoleScopes(payload.scopes, payload.startsAt, payload.endsAt);
    const role = await transaction.role.findFirst({ where: { id: payload.roleId, active: true }, select: { requiresMfa: true } });
    if (!role) throw new NotFoundError("Active role");
    if (role.requiresMfa) await requireTargetMfa(transaction, assignment.accountId);
    await assertNoRoleConflicts(transaction, assignment.accountId, assignmentId, [payload]);
    const duplicate = await transaction.assignmentRole.findFirst({
      where: { officialAssignmentId: assignmentId, roleId: payload.roleId, status: { in: ["ACTIVE", "SUSPENDED"] } },
      select: { id: true },
    });
    if (duplicate) throw new ConflictError("The assignment already has a current or suspended grant for this role.", "STALE_ACCESS_CHANGE");
    const grant = await transaction.assignmentRole.create({
      data: {
        officialAssignmentId: assignmentId,
        roleId: payload.roleId,
        startsAt: payload.startsAt,
        ...(payload.endsAt ? { endsAt: payload.endsAt } : {}),
        grantedByAccountId: actorAccountId,
        scopes: {
          create: payload.scopes.map((scope) => ({
            scopeType: scope.scopeType,
            scopeValue: scope.scopeValue,
            createdByAccountId: actorAccountId,
            ...(scope.startsAt ? { startsAt: scope.startsAt } : {}),
            ...(scope.endsAt ? { endsAt: scope.endsAt } : {}),
          })),
        },
      },
      select: { id: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: assignment.personId,
      action: "ASSIGNMENT_ROLE_GRANTED",
      targetType: "AssignmentRole",
      targetId: grant.id,
      contextType: "OfficialAssignment",
      contextId: assignmentId,
      newValue: jsonValue(payload),
    }, transaction);
    return assignment.personId;
  }

  private async applyAssignmentRoleRevocation(
    transaction: Prisma.TransactionClient,
    rawPayload: Prisma.JsonValue,
    reason: string,
    actorAccountId: string,
  ): Promise<string> {
    const { assignmentRoleId } = assignmentRoleRevocationPayloadSchema.parse(rawPayload);
    const roleGrant = await transaction.assignmentRole.findUnique({
      where: { id: assignmentRoleId },
      select: { status: true, officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } } },
    });
    if (!roleGrant || roleGrant.status !== "ACTIVE") throw new ConflictError("The assignment role is no longer active.");
    if (roleGrant.officialAssignment.status !== "ACTIVE") throw new ConflictError("The target assignment is no longer active.");
    if (roleGrant.officialAssignment.accountId === actorAccountId) {
      throw new ConflictError("You cannot approve a role change for your own assignment.", "SELF_ESCALATION_DENIED");
    }
    await transaction.assignmentRole.update({
      where: { id: assignmentRoleId },
      data: { status: "REVOKED", revokedAt: new Date(), revokedByAccountId: actorAccountId, revocationReason: reason },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: roleGrant.officialAssignment.personId,
      action: "ASSIGNMENT_ROLE_REVOKED",
      targetType: "AssignmentRole",
      targetId: assignmentRoleId,
      contextType: "OfficialAssignment",
      contextId: roleGrant.officialAssignment.id,
      reason,
    }, transaction);
    return roleGrant.officialAssignment.personId;
  }

  private async applyOverride(
    transaction: Prisma.TransactionClient,
    assignmentId: string,
    rawPayload: Prisma.JsonValue,
    actorAccountId: string,
  ): Promise<string> {
    const payload = overridePayloadSchema.parse(rawPayload);
    const assignment = await transaction.officialAssignment.findUnique({
      where: { id: assignmentId },
      select: { accountId: true, personId: true, status: true, startAt: true, endAt: true },
    });
    if (!assignment || assignment.status !== "ACTIVE") throw new ConflictError("The target assignment is no longer active.");
    if (assignment.accountId === actorAccountId) throw new ConflictError("You cannot approve overrides for your own assignment.", "SELF_ESCALATION_DENIED");
    await requireEligibleOfficialAccount(transaction, assignment.accountId, assignment.personId);
    validateContainedDates(payload.startsAt, payload.endsAt, assignment.startAt, assignment.endAt);
    const permission = await transaction.permission.findFirst({
      where: { id: payload.permissionId, active: true }, select: { riskLevel: true },
    });
    if (!permission) throw new NotFoundError("Active permission");
    if (payload.effect === "ALLOW" && (permission.riskLevel === "HIGH" || permission.riskLevel === "CRITICAL")) {
      await requireTargetMfa(transaction, assignment.accountId);
    }
    const override = await transaction.assignmentPermissionOverride.create({
      data: {
        officialAssignmentId: assignmentId,
        permissionId: payload.permissionId,
        effect: payload.effect,
        scopeType: payload.scopeType,
        scopeValue: payload.scopeValue,
        reason: payload.reason,
        startsAt: payload.startsAt,
        ...(payload.endsAt ? { endsAt: payload.endsAt } : {}),
        createdByAccountId: actorAccountId,
      },
      select: { id: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: assignment.personId,
      action: "ASSIGNMENT_PERMISSION_OVERRIDE_CREATED",
      targetType: "AssignmentPermissionOverride",
      targetId: override.id,
      contextType: "OfficialAssignment",
      contextId: assignmentId,
      reason: payload.reason,
      newValue: jsonValue(payload),
    }, transaction);
    return assignment.personId;
  }

  private async applyOverrideRevocation(
    transaction: Prisma.TransactionClient,
    rawPayload: Prisma.JsonValue,
    reason: string,
    actorAccountId: string,
  ): Promise<string> {
    const { overrideId } = overrideRevocationPayloadSchema.parse(rawPayload);
    const override = await transaction.assignmentPermissionOverride.findUnique({
      where: { id: overrideId },
      select: { revokedAt: true, officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } } },
    });
    if (!override || override.revokedAt) throw new ConflictError("The permission override is no longer active.");
    if (override.officialAssignment.status !== "ACTIVE") throw new ConflictError("The target assignment is no longer active.");
    if (override.officialAssignment.accountId === actorAccountId) {
      throw new ConflictError("You cannot approve an override change for your own assignment.", "SELF_ESCALATION_DENIED");
    }
    await transaction.assignmentPermissionOverride.update({
      where: { id: overrideId },
      data: { revokedAt: new Date(), revokedByAccountId: actorAccountId, revocationReason: reason },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: override.officialAssignment.personId,
      action: "ASSIGNMENT_PERMISSION_OVERRIDE_REVOKED",
      targetType: "AssignmentPermissionOverride",
      targetId: overrideId,
      contextType: "OfficialAssignment",
      contextId: override.officialAssignment.id,
      reason,
    }, transaction);
    return override.officialAssignment.personId;
  }
}
