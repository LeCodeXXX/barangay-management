import type { OfficialAssignmentStatus, ScopeType } from "@prisma/client";
import { AuditService } from "../audit/audit.service.js";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AccessControlRepository } from "./access-control.repository.js";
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

export class AccessControlService {
  constructor(
    private readonly repository: AccessControlRepository,
    private readonly audit: AuditService,
  ) {}

  listPositions() {
    return this.repository.listPositions();
  }

  async createPosition(input: { code: string; name: string; description?: string | undefined }, actorAccountId: string) {
    const position = await this.repository.createPosition(input);
    await this.audit.record({
      actorAccountId,
      action: "POSITION_CREATED",
      targetType: "Position",
      targetId: position.id,
      newValue: { code: position.code, name: position.name },
    });
    return position;
  }

  async replacePositionDefaults(positionId: string, roleIds: string[], actorAccountId: string) {
    await this.repository.transaction(async (transaction) => {
      const [position, roleCount] = await Promise.all([
        transaction.position.findUnique({ where: { id: positionId }, select: { id: true } }),
        transaction.role.count({ where: { id: { in: roleIds }, active: true } }),
      ]);
      if (!position) throw new NotFoundError("Position");
      if (roleCount !== roleIds.length) throw new ConflictError("One or more roles are missing or inactive.");
      const previous = await transaction.positionDefaultRole.findMany({ where: { positionId }, select: { roleId: true } });
      await transaction.positionDefaultRole.deleteMany({ where: { positionId } });
      if (roleIds.length > 0) {
        await transaction.positionDefaultRole.createMany({
          data: roleIds.map((roleId) => ({ positionId, roleId, createdByAccountId: actorAccountId })),
        });
      }
      await this.audit.record({
        actorAccountId,
        action: "POSITION_DEFAULT_ROLES_REPLACED",
        targetType: "Position",
        targetId: positionId,
        oldValue: { roleIds: previous.map((item) => item.roleId) },
        newValue: { roleIds },
      }, transaction);
    });
  }

  listRoles() {
    return this.repository.listRoles();
  }

  listPermissions() {
    return this.repository.listPermissions();
  }

  async listAssignments(page: number, pageSize: number, view: "current" | "history" = "current") {
    const now = new Date();
    const statuses: OfficialAssignmentStatus[] = view === "history"
      ? ["ENDED", "EXPIRED", "REVOKED"]
      : ["PENDING", "ACTIVE", "SUSPENDED"];
    const [items, total] = await Promise.all([
      this.repository.listAssignments(page, pageSize, statuses),
      this.repository.prisma.officialAssignment.count({ where: { status: { in: statuses } } }),
    ]);
    return {
      items: items.map((assignment) => ({
        ...assignment,
        effectiveStatus: assignment.status === "ACTIVE" && assignment.startAt > now ? "SCHEDULED" : assignment.status,
      })),
      page,
      pageSize,
      total,
    };
  }

  async getAssignmentReview(assignmentId: string, actorAccountId: string) {
    const assignment = await this.repository.getAssignmentReview(assignmentId);
    if (!assignment) throw new NotFoundError("Official assignment");
    const requiresMfa = assignment.roles.some((grant) => grant.role.requiresMfa);
    const checks = [
      { code: "PENDING", label: "Assignment is pending", passed: assignment.status === "PENDING" },
      { code: "SEPARATE_CREATOR", label: "Reviewer did not create the assignment", passed: assignment.createdByAccountId !== actorAccountId },
      { code: "SEPARATE_RECIPIENT", label: "Reviewer is not the assignment recipient", passed: assignment.account.id !== actorAccountId },
      { code: "PERSON_ACTIVE", label: "Official's person record is active", passed: assignment.person.status === "ACTIVE" },
      { code: "ACCOUNT_ACTIVE", label: "Account is active", passed: assignment.account.status === "ACTIVE" },
      { code: "IDENTITY_VERIFIED", label: "Account identity is verified", passed: assignment.account.identityStatus === "VERIFIED" },
      {
        code: "PERSON_LINKED",
        label: "Account is linked to the official",
        passed: assignment.account.personLinks.some((link) => link.personId === assignment.person.id),
      },
      { code: "POSITION_ACTIVE", label: "Position is active", passed: assignment.position.active },
      {
        code: "ROLES_READY",
        label: "Every role is active and explicitly scoped",
        passed: assignment.roles.length > 0
          && assignment.roles.every((grant) => grant.status === "ACTIVE" && grant.role.active && grant.scopes.length > 0),
      },
      {
        code: "DATES_VALID",
        label: "Assignment has not expired",
        passed: !assignment.endAt || assignment.endAt > new Date(),
      },
      {
        code: "MFA_READY",
        label: requiresMfa ? "Required MFA is enrolled" : "No assigned role requires MFA",
        passed: !requiresMfa || assignment.account.mfaStatus === "ENROLLED",
      },
    ];
    return {
      ...assignment,
      review: {
        canApprove: checks.every((check) => check.passed),
        checks,
        temporaryPasswordChanged: !assignment.account.mustChangePassword,
      },
    };
  }

  async createRole(
    input: { code: string; name: string; description?: string | undefined; requiresMfa: boolean },
    actorAccountId: string,
  ) {
    const role = await this.repository.createRole(input);
    await this.audit.record({
      actorAccountId,
      action: "ROLE_CREATED",
      targetType: "Role",
      targetId: role.id,
      newValue: { code: role.code, name: role.name, requiresMfa: role.requiresMfa },
    });
    return role;
  }

  async createAssignment(input: {
    personId: string;
    accountId: string;
    positionId: string;
    startAt: Date;
    endAt?: Date | undefined;
    sourceOfAuthority?: string | undefined;
    notes?: string | undefined;
    roles: AssignmentRoleInput[];
  }, actorAccountId: string) {
    if (input.roles.length === 0 || input.roles.some((role) => role.scopes.length === 0)) {
      throw new ConflictError("Every assignment requires at least one role and every role requires an explicit scope.");
    }
    if (input.accountId === actorAccountId) {
      throw new ConflictError("You cannot create an official assignment for your own account.", "SELF_ESCALATION_DENIED");
    }
    validateAssignmentAuthorityDates(input.startAt, input.endAt, input.roles);
    return this.repository.transaction(async (transaction) => {
      const [person, account, position, roleCount] = await Promise.all([
        transaction.person.findUnique({ where: { id: input.personId }, select: { id: true } }),
        transaction.account.findFirst({
          where: {
            id: input.accountId,
            status: "ACTIVE",
            identityStatus: "VERIFIED",
            personLinks: { some: { personId: input.personId, status: "ACTIVE" } },
          },
          select: { id: true },
        }),
        transaction.position.findFirst({ where: { id: input.positionId, active: true }, select: { id: true } }),
        transaction.role.count({ where: { id: { in: input.roles.map((role) => role.roleId) }, active: true } }),
      ]);
      if (!person) throw new NotFoundError("Person");
      if (!account) throw new ConflictError("The account must be active, identity-verified, and linked to the person.");
      if (!position) throw new NotFoundError("Position");
      if (roleCount !== input.roles.length) throw new ConflictError("One or more roles are missing or inactive.");
      await assertNoRoleConflicts(transaction, input.accountId, undefined, input.roles);

      const assignment = await transaction.officialAssignment.create({
        data: {
          personId: input.personId,
          accountId: input.accountId,
          positionId: input.positionId,
          startAt: input.startAt,
          createdByAccountId: actorAccountId,
          ...(input.endAt ? { endAt: input.endAt } : {}),
          ...(input.sourceOfAuthority ? { sourceOfAuthority: input.sourceOfAuthority } : {}),
          ...(input.notes ? { notes: input.notes } : {}),
          roles: {
            create: input.roles.map((role) => ({
              roleId: role.roleId,
              startsAt: role.startsAt,
              ...(role.endsAt ? { endsAt: role.endsAt } : {}),
              grantedByAccountId: actorAccountId,
              scopes: {
                create: role.scopes.map((scope) => ({
                  scopeType: scope.scopeType,
                  scopeValue: scope.scopeValue,
                  createdByAccountId: actorAccountId,
                  ...(scope.startsAt ? { startsAt: scope.startsAt } : {}),
                  ...(scope.endsAt ? { endsAt: scope.endsAt } : {}),
                })),
              },
            })),
          },
        },
        select: { id: true, status: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: input.personId,
        action: "OFFICIAL_ASSIGNMENT_CREATED",
        targetType: "OfficialAssignment",
        targetId: assignment.id,
        newValue: { positionId: input.positionId, roleIds: input.roles.map((role) => role.roleId) },
      }, transaction);
      return assignment;
    });
  }

  async approveAssignment(assignmentId: string, actorAccountId: string) {
    const assignment = await this.repository.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError("Official assignment");
    if (assignment.status !== "PENDING") throw new ConflictError("Only pending assignments can be approved.");
    if (assignment.createdByAccountId === actorAccountId) throw new ConflictError("The assignment creator cannot approve the same assignment.");
    if (assignment.accountId === actorAccountId) throw new ConflictError("The assignment recipient cannot approve their own assignment.", "SELF_ESCALATION_DENIED");
    if (assignment.person.status !== "ACTIVE") throw new ConflictError("The official's person record must remain active.");
    if (assignment.roles.length === 0 || assignment.roles.some((role) => role.scopes.length === 0)) {
      throw new ConflictError("The assignment has a role without an explicit scope.");
    }
    if (!assignment.position.active || assignment.roles.some((role) => !role.role.active)) {
      throw new ConflictError("The assignment position and all roles must remain active.");
    }
    if (assignment.endAt && assignment.endAt <= new Date()) throw new ConflictError("An expired assignment cannot be approved.");
    if (assignment.account.status !== "ACTIVE"
      || assignment.account.identityStatus !== "VERIFIED"
      || !assignment.account.personLinks.some((link) => link.personId === assignment.personId)) {
      throw new ConflictError("The assigned account must remain active, identity-verified, and linked to the official.");
    }
    if (assignment.roles.some((role) => role.role.requiresMfa) && assignment.account.mfaStatus !== "ENROLLED") {
      throw new ConflictError("The assigned account must enroll MFA before this assignment can be activated.", "TARGET_MFA_REQUIRED");
    }
    await assertNoRoleConflicts(
      this.repository.prisma,
      assignment.accountId,
      assignment.id,
      assignment.roles.map((role) => ({ roleId: role.roleId, startsAt: role.startsAt, endsAt: role.endsAt })),
    );
    const updated = await this.repository.prisma.officialAssignment.update({
      where: { id: assignmentId },
      data: { status: "ACTIVE", approvedByAccountId: actorAccountId, approvedAt: new Date() },
      select: { id: true, status: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: assignment.personId,
      action: "OFFICIAL_ASSIGNMENT_APPROVED",
      targetType: "OfficialAssignment",
      targetId: assignmentId,
    });
    return updated;
  }

  async changeAssignmentStatus(
    assignmentId: string,
    status: "SUSPENDED" | "REVOKED",
    reason: string,
    actorAccountId: string,
  ) {
    const assignment = await this.repository.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError("Official assignment");
    if (status === "SUSPENDED" && assignment.status !== "ACTIVE") {
      throw new ConflictError("This assignment cannot transition to the requested status.");
    }
    if (status === "REVOKED" && !(["PENDING", "ACTIVE", "SUSPENDED"] as const).includes(assignment.status as "PENDING" | "ACTIVE" | "SUSPENDED")) {
      throw new ConflictError("This assignment cannot transition to the requested status.");
    }
    const now = new Date();
    return this.repository.transaction(async (transaction) => {
      const updated = await transaction.officialAssignment.update({
        where: { id: assignmentId },
        data: status === "REVOKED"
          ? { status, revokedAt: now, revocationReason: reason }
          : { status, suspendedAt: now, suspendedByAccountId: actorAccountId, suspensionReason: reason },
        select: { id: true, status: true },
      });
      if (status === "REVOKED") {
        await transaction.assignmentRole.updateMany({
          where: { officialAssignmentId: assignmentId, status: { in: ["ACTIVE", "SUSPENDED"] } },
          data: { status: "REVOKED", revokedAt: now, revokedByAccountId: actorAccountId, revocationReason: reason },
        });
      }
      await this.audit.record({
        actorAccountId,
        subjectPersonId: assignment.personId,
        action: `OFFICIAL_ASSIGNMENT_${status}`,
        targetType: "OfficialAssignment",
        targetId: assignmentId,
        oldValue: { status: assignment.status },
        newValue: { status },
        reason,
      }, transaction);
      return updated;
    });
  }

  async resumeAssignment(assignmentId: string, reason: string, actorAccountId: string) {
    const assignment = await this.repository.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError("Official assignment");
    if (assignment.status !== "SUSPENDED") throw new ConflictError("Only a suspended assignment can be resumed.");
    if (assignment.accountId === actorAccountId) throw new ConflictError("You cannot resume your own assignment.", "SELF_ESCALATION_DENIED");
    if (assignment.endAt && assignment.endAt <= new Date()) throw new ConflictError("An expired assignment cannot be resumed.");
    if (assignment.account.status !== "ACTIVE"
      || assignment.account.identityStatus !== "VERIFIED"
      || !assignment.account.personLinks.some((link) => link.personId === assignment.personId)) {
      throw new ConflictError("The assigned account must remain active, identity-verified, and linked to the official.");
    }
    if (assignment.roles.some((role) => role.role.requiresMfa) && assignment.account.mfaStatus !== "ENROLLED") {
      throw new ConflictError("The assigned account must restore MFA before this assignment can be resumed.", "TARGET_MFA_REQUIRED");
    }
    const updated = await this.repository.prisma.officialAssignment.update({
      where: { id: assignmentId },
      data: {
        status: "ACTIVE",
        lastResumedAt: new Date(),
        lastResumedByAccountId: actorAccountId,
        suspendedAt: null,
        suspendedByAccountId: null,
        suspensionReason: null,
      },
      select: { id: true, status: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: assignment.personId,
      action: "OFFICIAL_ASSIGNMENT_RESUMED",
      targetType: "OfficialAssignment",
      targetId: assignmentId,
      oldValue: { status: assignment.status },
      newValue: { status: "ACTIVE" },
      reason,
    });
    return updated;
  }

  async endAssignment(assignmentId: string, reason: string, actorAccountId: string) {
    const assignment = await this.repository.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError("Official assignment");
    if (!(["ACTIVE", "SUSPENDED"] as const).includes(assignment.status as "ACTIVE" | "SUSPENDED")) {
      throw new ConflictError("Only an active or suspended assignment can be ended.");
    }
    const now = new Date();
    if (assignment.startAt >= now) throw new ConflictError("A future assignment must be revoked instead of ended.");
    return this.repository.transaction(async (transaction) => {
      const updated = await transaction.officialAssignment.update({
        where: { id: assignmentId },
        data: { status: "ENDED", endedAt: now, endAt: now, endReason: reason },
        select: { id: true, status: true, endedAt: true },
      });
      await transaction.assignmentRole.updateMany({
        where: {
          officialAssignmentId: assignmentId,
          status: { in: ["ACTIVE", "SUSPENDED"] },
          startsAt: { lte: now },
        },
        data: { status: "ENDED", endsAt: now },
      });
      await transaction.assignmentRole.updateMany({
        where: {
          officialAssignmentId: assignmentId,
          status: { in: ["ACTIVE", "SUSPENDED"] },
          startsAt: { gt: now },
        },
        data: { status: "ENDED" },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: assignment.personId,
        action: "OFFICIAL_ASSIGNMENT_ENDED",
        targetType: "OfficialAssignment",
        targetId: assignmentId,
        oldValue: { status: assignment.status, scheduledEndAt: assignment.endAt?.toISOString() ?? null },
        newValue: { status: "ENDED", endedAt: now.toISOString() },
        reason,
      }, transaction);
      return updated;
    });
  }

  async roleDifferences(assignmentId: string) {
    const assignment = await this.repository.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError("Official assignment");
    const defaults = new Map(assignment.position.defaultRoles.map((item) => [item.roleId, item.role.code]));
    const assigned = new Map(assignment.roles.map((item) => [item.roleId, item.role.code]));
    return {
      missingDefaultRoles: [...defaults].filter(([id]) => !assigned.has(id)).map(([roleId, code]) => ({ roleId, code })),
      additionalAssignedRoles: [...assigned].filter(([id]) => !defaults.has(id)).map(([roleId, code]) => ({ roleId, code })),
    };
  }

}

function validateAssignmentAuthorityDates(
  assignmentStart: Date,
  assignmentEnd: Date | undefined,
  roles: AssignmentRoleInput[],
): void {
  for (const role of roles) {
    if (role.startsAt < assignmentStart
      || (assignmentEnd && role.startsAt >= assignmentEnd)
      || (assignmentEnd && role.endsAt && role.endsAt > assignmentEnd)) {
      throw new ConflictError("Role-grant dates must remain within the official assignment dates.");
    }
    if (role.endsAt && role.endsAt <= role.startsAt) throw new ConflictError("Role-grant end must be after its start.");
    for (const scope of role.scopes) {
      const scopeStart = scope.startsAt ?? role.startsAt;
      const scopeEnd = scope.endsAt ?? role.endsAt;
      if (scopeStart < role.startsAt || (role.endsAt && (!scopeEnd || scopeEnd > role.endsAt))) {
        throw new ConflictError("Scope dates must remain within their role-grant dates.");
      }
      if (scopeEnd && scopeEnd <= scopeStart) throw new ConflictError("Scope end must be after its start.");
    }
  }
}
