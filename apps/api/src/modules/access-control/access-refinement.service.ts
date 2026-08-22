import type { AccessControlChangeRequest, Prisma, PrismaClient, RoleConflictMode, ScopeType } from "@prisma/client";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";
import { jsonValue, requireEligibleOfficialAccount, requireTargetMfa, validateRoleScopes } from "./access-change.helpers.js";
import { assertNoRoleConflicts } from "./role-conflict.rules.js";

interface RoleScopeInput {
  scopeType: ScopeType;
  scopeValue: string;
  startsAt?: Date | undefined;
  endsAt?: Date | undefined;
}

const scopeSchema = z.object({
  scopeType: z.enum(["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"]),
  scopeValue: z.string(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
});
const scopeReplacementPayloadSchema = z.object({
  assignmentRoleId: z.uuid(),
  scopes: z.array(scopeSchema).min(1),
  expectedCurrent: z.array(scopeSchema),
});
const roleRestorePayloadSchema = z.object({ assignmentRoleId: z.uuid(), expectedSuspendedAt: z.coerce.date() });

export class AccessRefinementService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async cancelRequest(requestId: string, reason: string, actorAccountId: string) {
    const request = await this.prisma.accessControlChangeRequest.findUnique({
      where: { id: requestId },
      select: { id: true, status: true, requestedByAccountId: true },
    });
    if (!request) throw new NotFoundError("Access-control change request");
    if (request.status !== "PENDING") throw new ConflictError("Only a pending access change can be cancelled.");
    if (request.requestedByAccountId !== actorAccountId) throw new ConflictError("Only the requester can cancel this access change.");
    const updated = await this.prisma.accessControlChangeRequest.update({
      where: { id: requestId },
      data: { status: "CANCELLED", reviewedByAccountId: actorAccountId, reviewedAt: new Date(), reviewReason: reason },
      select: { id: true, status: true, reviewedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      action: "ACCESS_CHANGE_CANCELLED",
      targetType: "AccessControlChangeRequest",
      targetId: requestId,
      reason,
    });
    return updated;
  }

  async setPositionActive(positionId: string, active: boolean, reason: string, actorAccountId: string) {
    const position = await this.prisma.position.findUnique({
      where: { id: positionId },
      select: {
        id: true,
        active: true,
        assignments: { where: { status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] } }, select: { id: true }, take: 1 },
      },
    });
    if (!position) throw new NotFoundError("Position");
    if (position.active === active) throw new ConflictError(`The position is already ${active ? "active" : "inactive"}.`);
    if (!active && position.assignments.length > 0) {
      throw new ConflictError("End or revoke all current assignments for this position before deactivating it.");
    }
    const now = new Date();
    const updated = await this.prisma.position.update({
      where: { id: positionId },
      data: active
        ? { active: true, deactivatedAt: null, deactivatedByAccountId: null, deactivationReason: null }
        : { active: false, deactivatedAt: now, deactivatedByAccountId: actorAccountId, deactivationReason: reason },
      select: { id: true, code: true, active: true, deactivatedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      action: active ? "POSITION_REACTIVATED" : "POSITION_DEACTIVATED",
      targetType: "Position",
      targetId: positionId,
      oldValue: { active: position.active },
      newValue: { active },
      reason,
    });
    return updated;
  }

  async setRoleActive(roleId: string, active: boolean, reason: string, actorAccountId: string) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      select: {
        id: true,
        active: true,
        assignments: { where: { status: { in: ["ACTIVE", "SUSPENDED"] } }, select: { id: true }, take: 1 },
        positions: { select: { positionId: true }, take: 1 },
      },
    });
    if (!role) throw new NotFoundError("Role");
    if (role.active === active) throw new ConflictError(`The role is already ${active ? "active" : "inactive"}.`);
    if (!active && (role.assignments.length > 0 || role.positions.length > 0)) {
      throw new ConflictError("Remove this role from active grants and position defaults before deactivating it.");
    }
    const now = new Date();
    const updated = await this.prisma.role.update({
      where: { id: roleId },
      data: active
        ? { active: true, deactivatedAt: null, deactivatedByAccountId: null, deactivationReason: null }
        : { active: false, deactivatedAt: now, deactivatedByAccountId: actorAccountId, deactivationReason: reason },
      select: { id: true, code: true, active: true, deactivatedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      action: active ? "ROLE_REACTIVATED" : "ROLE_DEACTIVATED",
      targetType: "Role",
      targetId: roleId,
      oldValue: { active: role.active },
      newValue: { active },
      reason,
    });
    return updated;
  }

  async suspendAssignmentRole(assignmentRoleId: string, reason: string, actorAccountId: string) {
    const grant = await this.prisma.assignmentRole.findUnique({
      where: { id: assignmentRoleId },
      select: {
        id: true,
        status: true,
        officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } },
      },
    });
    if (!grant) throw new NotFoundError("Assignment role");
    if (grant.status !== "ACTIVE" || grant.officialAssignment.status !== "ACTIVE") {
      throw new ConflictError("Only an active role on an active assignment can be suspended.");
    }
    if (grant.officialAssignment.accountId === actorAccountId) {
      throw new ConflictError("You cannot suspend a role on your own assignment.", "SELF_ESCALATION_DENIED");
    }
    const updated = await this.prisma.assignmentRole.update({
      where: { id: assignmentRoleId },
      data: {
        status: "SUSPENDED",
        suspendedAt: new Date(),
        suspendedByAccountId: actorAccountId,
        suspensionReason: reason,
      },
      select: { id: true, status: true, suspendedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: grant.officialAssignment.personId,
      action: "ASSIGNMENT_ROLE_SUSPENDED",
      targetType: "AssignmentRole",
      targetId: assignmentRoleId,
      contextType: "OfficialAssignment",
      contextId: grant.officialAssignment.id,
      reason,
    });
    return updated;
  }

  async requestScopeReplacement(assignmentRoleId: string, scopes: RoleScopeInput[], reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const grant = await transaction.assignmentRole.findUnique({
        where: { id: assignmentRoleId },
        select: {
          id: true,
          status: true,
          startsAt: true,
          endsAt: true,
          scopes: { select: { scopeType: true, scopeValue: true, startsAt: true, endsAt: true } },
          officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } },
        },
      });
      if (!grant) throw new NotFoundError("Assignment role");
      if (grant.status !== "ACTIVE" || grant.officialAssignment.status !== "ACTIVE") {
        throw new ConflictError("Scopes can only be replaced on an active assignment role.");
      }
      if (grant.officialAssignment.accountId === actorAccountId) {
        throw new ConflictError("You cannot replace scopes on your own assignment.", "SELF_ESCALATION_DENIED");
      }
      validateRoleScopes(scopes, grant.startsAt, grant.endsAt);
      const open = await transaction.accessControlChangeRequest.findFirst({
        where: { type: "ASSIGNMENT_ROLE_SCOPES_REPLACE", targetId: assignmentRoleId, status: "PENDING" },
        select: { id: true },
      });
      if (open) throw new ConflictError("This role grant already has a pending scope replacement.");
      const request = await transaction.accessControlChangeRequest.create({
        data: {
          type: "ASSIGNMENT_ROLE_SCOPES_REPLACE",
          targetId: assignmentRoleId,
          payload: jsonValue({ scopes: sortScopes(scopes), expectedCurrent: sortScopes(grant.scopes), assignmentRoleId }),
          reason,
          requestedByAccountId: actorAccountId,
        },
        select: { id: true, type: true, status: true, requestedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: grant.officialAssignment.personId,
        action: "ACCESS_CHANGE_REQUESTED",
        targetType: "AccessControlChangeRequest",
        targetId: request.id,
        contextType: "AssignmentRole",
        contextId: assignmentRoleId,
        newValue: jsonValue({ type: request.type, scopes }),
        reason,
      }, transaction);
      return request;
    });
  }

  async requestRoleRestoration(assignmentRoleId: string, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const grant = await transaction.assignmentRole.findUnique({
        where: { id: assignmentRoleId },
        select: {
          id: true,
          roleId: true,
          status: true,
          startsAt: true,
          endsAt: true,
          suspendedAt: true,
          role: { select: { active: true, requiresMfa: true } },
          officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } },
        },
      });
      if (!grant) throw new NotFoundError("Assignment role");
      if (grant.status !== "SUSPENDED" || !grant.suspendedAt || grant.officialAssignment.status !== "ACTIVE") {
        throw new ConflictError("Only a suspended role on an active assignment can be restored.");
      }
      if (!grant.role.active) throw new ConflictError("An inactive role cannot be restored.");
      if (grant.officialAssignment.accountId === actorAccountId) {
        throw new ConflictError("You cannot restore a role on your own assignment.", "SELF_ESCALATION_DENIED");
      }
      await requireEligibleOfficialAccount(transaction, grant.officialAssignment.accountId, grant.officialAssignment.personId);
      if (grant.role.requiresMfa) await requireTargetMfa(transaction, grant.officialAssignment.accountId);
      await assertNoRoleConflicts(
        transaction,
        grant.officialAssignment.accountId,
        grant.officialAssignment.id,
        [{ roleId: grant.roleId, startsAt: grant.startsAt, endsAt: grant.endsAt }],
        grant.id,
      );
      const open = await transaction.accessControlChangeRequest.findFirst({
        where: { type: "ASSIGNMENT_ROLE_RESTORE", targetId: assignmentRoleId, status: "PENDING" }, select: { id: true },
      });
      if (open) throw new ConflictError("This role grant already has a pending restoration request.");
      const request = await transaction.accessControlChangeRequest.create({
        data: {
          type: "ASSIGNMENT_ROLE_RESTORE",
          targetId: assignmentRoleId,
          payload: jsonValue({ assignmentRoleId, expectedSuspendedAt: grant.suspendedAt }),
          reason,
          requestedByAccountId: actorAccountId,
        },
        select: { id: true, type: true, status: true, requestedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: grant.officialAssignment.personId,
        action: "ACCESS_CHANGE_REQUESTED",
        targetType: "AccessControlChangeRequest",
        targetId: request.id,
        contextType: "AssignmentRole",
        contextId: assignmentRoleId,
        newValue: { type: request.type },
        reason,
      }, transaction);
      return request;
    });
  }

  listConflictPolicies(includeInactive: boolean) {
    return this.prisma.roleConflictPolicy.findMany({
      where: includeInactive ? {} : { active: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        mode: true,
        description: true,
        active: true,
        createdAt: true,
        firstRole: { select: { id: true, code: true, name: true } },
        secondRole: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async createConflictPolicy(
    firstInputRoleId: string,
    secondInputRoleId: string,
    mode: RoleConflictMode,
    description: string,
    actorAccountId: string,
  ) {
    if (firstInputRoleId === secondInputRoleId) throw new ConflictError("A role cannot conflict with itself.");
    const [firstRoleId, secondRoleId] = [firstInputRoleId, secondInputRoleId].sort() as [string, string];
    return this.prisma.$transaction(async (transaction) => {
      const roleCount = await transaction.role.count({ where: { id: { in: [firstRoleId, secondRoleId] }, active: true } });
      if (roleCount !== 2) throw new NotFoundError("Active roles");
      if (await hasExistingConflict(transaction, firstRoleId, secondRoleId, mode)) {
        throw new ConflictError("Resolve existing assignments that hold this incompatible role pair before activating the policy.");
      }
      const policy = await transaction.roleConflictPolicy.create({
        data: { firstRoleId, secondRoleId, mode, description, createdByAccountId: actorAccountId },
        select: { id: true, mode: true, description: true, active: true },
      });
      await this.audit.record({
        actorAccountId,
        action: "ROLE_CONFLICT_POLICY_CREATED",
        targetType: "RoleConflictPolicy",
        targetId: policy.id,
        newValue: { firstRoleId, secondRoleId, mode, description },
      }, transaction);
      return policy;
    });
  }

  async deactivateConflictPolicy(policyId: string, reason: string, actorAccountId: string) {
    const policy = await this.prisma.roleConflictPolicy.findUnique({ where: { id: policyId }, select: { id: true, active: true } });
    if (!policy) throw new NotFoundError("Role conflict policy");
    if (!policy.active) throw new ConflictError("The role conflict policy is already inactive.");
    const updated = await this.prisma.roleConflictPolicy.update({
      where: { id: policyId },
      data: {
        active: false,
        deactivatedAt: new Date(),
        deactivatedByAccountId: actorAccountId,
        deactivationReason: reason,
      },
      select: { id: true, active: true, deactivatedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      action: "ROLE_CONFLICT_POLICY_DEACTIVATED",
      targetType: "RoleConflictPolicy",
      targetId: policyId,
      reason,
    });
    return updated;
  }

  async applyChange(
    transaction: Prisma.TransactionClient,
    request: AccessControlChangeRequest,
    actorAccountId: string,
  ): Promise<string> {
    if (request.type === "ASSIGNMENT_ROLE_SCOPES_REPLACE") {
      return this.applyScopeReplacement(transaction, request.payload, actorAccountId);
    }
    if (request.type === "ASSIGNMENT_ROLE_RESTORE") {
      return this.applyRoleRestoration(transaction, request.payload, request.reason, actorAccountId);
    }
    throw new ConflictError("Unsupported access refinement change type.");
  }

  private async applyScopeReplacement(transaction: Prisma.TransactionClient, rawPayload: Prisma.JsonValue, actorAccountId: string) {
    const payload = scopeReplacementPayloadSchema.parse(rawPayload);
    const grant = await transaction.assignmentRole.findUnique({
      where: { id: payload.assignmentRoleId },
      select: {
        id: true,
        status: true,
        startsAt: true,
        endsAt: true,
        scopes: { select: { scopeType: true, scopeValue: true, startsAt: true, endsAt: true } },
        officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } },
      },
    });
    if (!grant || grant.status !== "ACTIVE" || grant.officialAssignment.status !== "ACTIVE") {
      throw new ConflictError("The role grant is no longer active.");
    }
    if (grant.officialAssignment.accountId === actorAccountId) {
      throw new ConflictError("You cannot approve scopes on your own assignment.", "SELF_ESCALATION_DENIED");
    }
    if (JSON.stringify(sortScopes(grant.scopes)) !== JSON.stringify(sortScopes(payload.expectedCurrent))) {
      throw new ConflictError("The role scopes changed after this request was created.", "STALE_ACCESS_CHANGE");
    }
    validateRoleScopes(payload.scopes, grant.startsAt, grant.endsAt);
    await transaction.assignmentRoleScope.deleteMany({ where: { assignmentRoleId: grant.id } });
    await transaction.assignmentRoleScope.createMany({
      data: payload.scopes.map((scope) => ({
        assignmentRoleId: grant.id,
        scopeType: scope.scopeType,
        scopeValue: scope.scopeValue,
        createdByAccountId: actorAccountId,
        ...(scope.startsAt ? { startsAt: scope.startsAt } : {}),
        ...(scope.endsAt ? { endsAt: scope.endsAt } : {}),
      })),
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: grant.officialAssignment.personId,
      action: "ASSIGNMENT_ROLE_SCOPES_REPLACED",
      targetType: "AssignmentRole",
      targetId: grant.id,
      oldValue: jsonValue({ scopes: grant.scopes }),
      newValue: jsonValue({ scopes: payload.scopes }),
    }, transaction);
    return grant.officialAssignment.personId;
  }

  private async applyRoleRestoration(
    transaction: Prisma.TransactionClient,
    rawPayload: Prisma.JsonValue,
    reason: string,
    actorAccountId: string,
  ) {
    const payload = roleRestorePayloadSchema.parse(rawPayload);
    const grant = await transaction.assignmentRole.findUnique({
      where: { id: payload.assignmentRoleId },
      select: {
        id: true,
        roleId: true,
        status: true,
        startsAt: true,
        endsAt: true,
        suspendedAt: true,
        role: { select: { active: true, requiresMfa: true } },
        officialAssignment: { select: { id: true, accountId: true, personId: true, status: true } },
      },
    });
    if (!grant || grant.status !== "SUSPENDED" || !grant.suspendedAt || grant.officialAssignment.status !== "ACTIVE") {
      throw new ConflictError("The assignment role is no longer eligible for restoration.");
    }
    if (grant.suspendedAt.getTime() !== payload.expectedSuspendedAt.getTime()) {
      throw new ConflictError("The role suspension changed after this request was created.", "STALE_ACCESS_CHANGE");
    }
    if (!grant.role.active) throw new ConflictError("An inactive role cannot be restored.");
    if (grant.officialAssignment.accountId === actorAccountId) {
      throw new ConflictError("You cannot approve a role on your own assignment.", "SELF_ESCALATION_DENIED");
    }
    await requireEligibleOfficialAccount(transaction, grant.officialAssignment.accountId, grant.officialAssignment.personId);
    if (grant.role.requiresMfa) await requireTargetMfa(transaction, grant.officialAssignment.accountId);
    await assertNoRoleConflicts(
      transaction,
      grant.officialAssignment.accountId,
      grant.officialAssignment.id,
      [{ roleId: grant.roleId, startsAt: grant.startsAt, endsAt: grant.endsAt }],
      grant.id,
    );
    await transaction.assignmentRole.update({
      where: { id: grant.id },
      data: {
        status: "ACTIVE",
        restoredAt: new Date(),
        restoredByAccountId: actorAccountId,
        suspendedAt: null,
        suspendedByAccountId: null,
        suspensionReason: null,
      },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: grant.officialAssignment.personId,
      action: "ASSIGNMENT_ROLE_RESTORED",
      targetType: "AssignmentRole",
      targetId: grant.id,
      contextType: "OfficialAssignment",
      contextId: grant.officialAssignment.id,
      reason,
    }, transaction);
    return grant.officialAssignment.personId;
  }
}

function sortScopes<T extends { scopeType: ScopeType; scopeValue: string; startsAt?: Date | null | undefined; endsAt?: Date | null | undefined }>(scopes: T[]) {
  return [...scopes]
    .map((scope) => ({
      scopeType: scope.scopeType,
      scopeValue: scope.scopeValue,
      startsAt: scope.startsAt ?? null,
      endsAt: scope.endsAt ?? null,
    }))
    .sort((left, right) => `${left.scopeType}:${left.scopeValue}`.localeCompare(`${right.scopeType}:${right.scopeValue}`));
}

async function hasExistingConflict(
  transaction: Prisma.TransactionClient,
  firstRoleId: string,
  secondRoleId: string,
  mode: RoleConflictMode,
) {
  const firstHoldings = await transaction.assignmentRole.findMany({
    where: {
      roleId: firstRoleId,
      status: { in: ["ACTIVE", "SUSPENDED"] },
      officialAssignment: { status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] } },
    },
    select: { officialAssignmentId: true, officialAssignment: { select: { accountId: true } } },
  });
  if (firstHoldings.length === 0) return false;
  return (await transaction.assignmentRole.count({
    where: {
      roleId: secondRoleId,
      status: { in: ["ACTIVE", "SUSPENDED"] },
      officialAssignment: mode === "SAME_ASSIGNMENT"
        ? { id: { in: firstHoldings.map((item) => item.officialAssignmentId) } }
        : { accountId: { in: firstHoldings.map((item) => item.officialAssignment.accountId) }, status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] } },
    },
  })) > 0;
}
