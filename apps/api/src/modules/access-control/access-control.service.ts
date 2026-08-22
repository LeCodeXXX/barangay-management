import type { PermissionEffect, ScopeType } from "@prisma/client";
import { AuditService } from "../audit/audit.service.js";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AccessControlRepository } from "./access-control.repository.js";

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

  async listAssignments(page: number, pageSize: number) {
    const [items, total] = await Promise.all([
      this.repository.listAssignments(page, pageSize),
      this.repository.prisma.officialAssignment.count(),
    ]);
    return { items, page, pageSize, total };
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

  async replaceRolePermissions(
    roleId: string,
    permissions: Array<{ permissionId: string; effect: PermissionEffect }>,
    actorAccountId: string,
  ) {
    await this.repository.transaction(async (transaction) => {
      const [role, permissionCount, previous] = await Promise.all([
        transaction.role.findUnique({ where: { id: roleId }, select: { id: true } }),
        transaction.permission.count({ where: { id: { in: permissions.map((item) => item.permissionId) }, active: true } }),
        transaction.rolePermission.findMany({ where: { roleId }, select: { permissionId: true, effect: true } }),
      ]);
      if (!role) throw new NotFoundError("Role");
      if (permissionCount !== permissions.length) throw new ConflictError("One or more permissions are missing or inactive.");
      await transaction.rolePermission.deleteMany({ where: { roleId } });
      if (permissions.length > 0) {
        await transaction.rolePermission.createMany({ data: permissions.map((item) => ({ roleId, ...item })) });
      }
      await this.audit.record({
        actorAccountId,
        action: "ROLE_PERMISSIONS_REPLACED",
        targetType: "Role",
        targetId: roleId,
        oldValue: { permissions: previous },
        newValue: { permissions },
      }, transaction);
    });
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
    if (assignment.roles.length === 0 || assignment.roles.some((role) => role.scopes.length === 0)) {
      throw new ConflictError("The assignment has a role without an explicit scope.");
    }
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
    if (!(["ACTIVE", "SUSPENDED"] as const).includes(assignment.status as "ACTIVE" | "SUSPENDED")) {
      throw new ConflictError("This assignment cannot transition to the requested status.");
    }
    const now = new Date();
    const updated = await this.repository.prisma.officialAssignment.update({
      where: { id: assignmentId },
      data: status === "REVOKED"
        ? { status, revokedAt: now, revocationReason: reason }
        : { status, notes: reason },
      select: { id: true, status: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: assignment.personId,
      action: `OFFICIAL_ASSIGNMENT_${status}`,
      targetType: "OfficialAssignment",
      targetId: assignmentId,
      reason,
    });
    return updated;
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

  async addAssignmentRole(assignmentId: string, input: AssignmentRoleInput, actorAccountId: string) {
    if (input.scopes.length === 0) throw new ConflictError("An assignment role requires an explicit scope.");
    const assignment = await this.repository.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError("Official assignment");
    const role = await this.repository.prisma.assignmentRole.create({
      data: {
        officialAssignmentId: assignmentId,
        roleId: input.roleId,
        startsAt: input.startsAt,
        ...(input.endsAt ? { endsAt: input.endsAt } : {}),
        grantedByAccountId: actorAccountId,
        scopes: {
          create: input.scopes.map((scope) => ({
            scopeType: scope.scopeType,
            scopeValue: scope.scopeValue,
            createdByAccountId: actorAccountId,
            ...(scope.startsAt ? { startsAt: scope.startsAt } : {}),
            ...(scope.endsAt ? { endsAt: scope.endsAt } : {}),
          })),
        },
      },
      select: { id: true, roleId: true, status: true },
    });
    await this.audit.record({ actorAccountId, subjectPersonId: assignment.personId, action: "ASSIGNMENT_ROLE_GRANTED", targetType: "AssignmentRole", targetId: role.id });
    return role;
  }

  async revokeAssignmentRole(roleGrantId: string, reason: string, actorAccountId: string) {
    const existing = await this.repository.prisma.assignmentRole.findUnique({
      where: { id: roleGrantId },
      select: { id: true, status: true, officialAssignment: { select: { personId: true } } },
    });
    if (!existing) throw new NotFoundError("Assignment role");
    if (existing.status !== "ACTIVE") throw new ConflictError("Only an active assignment role can be revoked.");
    const updated = await this.repository.prisma.assignmentRole.update({
      where: { id: roleGrantId },
      data: { status: "REVOKED", revokedAt: new Date(), revokedByAccountId: actorAccountId, revocationReason: reason },
      select: { id: true, status: true },
    });
    await this.audit.record({ actorAccountId, subjectPersonId: existing.officialAssignment.personId, action: "ASSIGNMENT_ROLE_REVOKED", targetType: "AssignmentRole", targetId: roleGrantId, reason });
    return updated;
  }

  async addOverride(assignmentId: string, input: {
    permissionId: string;
    effect: PermissionEffect;
    scopeType: ScopeType;
    scopeValue: string;
    reason: string;
    startsAt: Date;
    endsAt?: Date | undefined;
  }, actorAccountId: string) {
    const assignment = await this.repository.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError("Official assignment");
    const override = await this.repository.prisma.assignmentPermissionOverride.create({
      data: {
        officialAssignmentId: assignmentId,
        permissionId: input.permissionId,
        effect: input.effect,
        scopeType: input.scopeType,
        scopeValue: input.scopeValue,
        reason: input.reason,
        startsAt: input.startsAt,
        ...(input.endsAt ? { endsAt: input.endsAt } : {}),
        createdByAccountId: actorAccountId,
      },
      select: { id: true, effect: true },
    });
    await this.audit.record({ actorAccountId, subjectPersonId: assignment.personId, action: "ASSIGNMENT_PERMISSION_OVERRIDE_CREATED", targetType: "AssignmentPermissionOverride", targetId: override.id, reason: input.reason });
    return override;
  }

  async revokeOverride(overrideId: string, reason: string, actorAccountId: string) {
    const existing = await this.repository.prisma.assignmentPermissionOverride.findUnique({
      where: { id: overrideId },
      select: { id: true, revokedAt: true, officialAssignment: { select: { personId: true } } },
    });
    if (!existing) throw new NotFoundError("Permission override");
    if (existing.revokedAt) throw new ConflictError("The permission override is already revoked.");
    const updated = await this.repository.prisma.assignmentPermissionOverride.update({
      where: { id: overrideId },
      data: { revokedAt: new Date(), revokedByAccountId: actorAccountId, revocationReason: reason },
      select: { id: true, revokedAt: true },
    });
    await this.audit.record({ actorAccountId, subjectPersonId: existing.officialAssignment.personId, action: "ASSIGNMENT_PERMISSION_OVERRIDE_REVOKED", targetType: "AssignmentPermissionOverride", targetId: overrideId, reason });
    return updated;
  }
}
