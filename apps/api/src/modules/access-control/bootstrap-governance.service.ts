import type { Prisma, PrismaClient } from "@prisma/client";
import { AuthorizationError, ConflictError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";
import { PERMISSIONS, type PermissionCode } from "./permissions.js";

interface GovernanceAssignmentInput {
  accountId: string;
  positionId: string;
  sourceOfAuthority: string;
  endAt?: Date | undefined;
}

export interface CompleteBootstrapGovernanceInput {
  accessAdministrator: GovernanceAssignmentInput;
  accessApprover: GovernanceAssignmentInput;
  reason: string;
}

interface GovernanceRoleDefinition {
  code: string;
  name: string;
  description: string;
  permissions: readonly PermissionCode[];
}

const BOOTSTRAP_ROLE_CODE = "BOOTSTRAP_ADMINISTRATOR";
const BOOTSTRAP_POSITION_CODE = "SYSTEM_ADMINISTRATOR";
const BOOTSTRAP_AUTHORITY_SOURCE = "ONE_TIME_BOOTSTRAP";

export const GOVERNANCE_ROLE_DEFINITIONS = [
  {
    code: "RBAC_ADMINISTRATOR",
    name: "RBAC Administrator",
    description: "Creates access definitions and requests scoped authority changes without approving them.",
    permissions: [
      PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS,
      PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES,
      PERMISSIONS.ACCESS_CONTROL_VIEW_ASSIGNMENTS,
      PERMISSIONS.ACCESS_CONTROL_CREATE_ASSIGNMENT,
      PERMISSIONS.ACCESS_CONTROL_MANAGE_ASSIGNMENT_ROLES,
      PERMISSIONS.ACCESS_CONTROL_MANAGE_OVERRIDES,
      PERMISSIONS.ACCESS_CONTROL_MANAGE_CONFLICT_POLICIES,
    ],
  },
  {
    code: "STAFF_IDENTITY_ADMINISTRATOR",
    name: "Staff Identity Administrator",
    description: "Prepares verified staff identities and accounts for separately approved official assignments.",
    permissions: [
      PERMISSIONS.PEOPLE_SEARCH_BASIC,
      PERMISSIONS.PEOPLE_VIEW_SENSITIVE,
      PERMISSIONS.PEOPLE_CREATE,
      PERMISSIONS.PEOPLE_UPDATE,
      PERMISSIONS.PEOPLE_CONTACT_MANAGE,
      PERMISSIONS.IDENTITY_PROVISION_STAFF_ACCOUNT,
      PERMISSIONS.IDENTITY_VERIFICATION_REVIEW,
      PERMISSIONS.IDENTITY_EVIDENCE_MANAGE,
      PERMISSIONS.IDENTITY_MANAGE_ACCOUNT_LINK,
      PERMISSIONS.IDENTITY_ACCOUNT_ADMIN,
      PERMISSIONS.IDENTITY_SESSION_ADMIN,
      PERMISSIONS.IDENTITY_MFA_RECOVERY_ADMIN,
    ],
  },
  {
    code: "ACCESS_CONTROL_APPROVER",
    name: "Access Control Approver",
    description: "Independently reviews assignments and requested access-control changes.",
    permissions: [
      PERMISSIONS.ACCESS_CONTROL_VIEW_ASSIGNMENTS,
      PERMISSIONS.ACCESS_CONTROL_APPROVE_ASSIGNMENT,
      PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES,
      PERMISSIONS.ACCESS_CONTROL_SUSPEND_ASSIGNMENT,
      PERMISSIONS.ACCESS_CONTROL_REVOKE_ASSIGNMENT,
      PERMISSIONS.ACCESS_CONTROL_END_ASSIGNMENT,
      PERMISSIONS.ACCESS_CONTROL_RESUME_ASSIGNMENT,
      PERMISSIONS.AUDIT_VIEW,
    ],
  },
] as const satisfies readonly GovernanceRoleDefinition[];

const RESERVED_ROLE_CODES = GOVERNANCE_ROLE_DEFINITIONS.map((role) => role.code);
const REQUIRED_PERMISSION_CODES = [...new Set(
  GOVERNANCE_ROLE_DEFINITIONS.flatMap((role) => role.permissions),
)];

export class BootstrapGovernanceService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async complete(input: CompleteBootstrapGovernanceInput, actorAccountId: string) {
    validateParticipants(input);
    const now = new Date();
    validateEndDate(input.accessAdministrator.endAt, now);
    validateEndDate(input.accessApprover.endAt, now);

    return this.prisma.$transaction(async (transaction) => {
      const bootstrapAssignment = await findBootstrapAssignment(transaction, actorAccountId, now);
      if (!bootstrapAssignment) {
        throw new AuthorizationError("Only the original active bootstrap administrator can complete governance setup.");
      }
      const bootstrapRole = bootstrapAssignment.roles[0];
      if (!bootstrapRole) {
        throw new AuthorizationError("The bootstrap administrator role is no longer active.");
      }

      const targets = [input.accessAdministrator, input.accessApprover];
      const accountIds = targets.map((target) => target.accountId);
      const positionIds = [...new Set(targets.map((target) => target.positionId))];
      const [accounts, positions, conflictingAssignments, permissions, reservedRoles] = await Promise.all([
        transaction.account.findMany({
          where: { id: { in: accountIds } },
          select: {
            id: true,
            status: true,
            identityStatus: true,
            mustChangePassword: true,
            mfaStatus: true,
            personLinks: {
              where: { status: "ACTIVE" },
              select: {
                personId: true,
                person: { select: { status: true, mergedIntoPersonId: true } },
              },
            },
          },
        }),
        transaction.position.findMany({
          where: { id: { in: positionIds }, active: true },
          select: { id: true },
        }),
        transaction.officialAssignment.findMany({
          where: {
            accountId: { in: accountIds },
            status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] },
            id: { not: bootstrapAssignment.id },
          },
          select: { accountId: true },
        }),
        transaction.permission.findMany({
          where: { code: { in: REQUIRED_PERMISSION_CODES }, active: true },
          select: { id: true, code: true },
        }),
        transaction.role.findMany({
          where: { code: { in: RESERVED_ROLE_CODES } },
          select: { id: true, code: true, _count: { select: { assignments: true } } },
        }),
      ]);

      const readyAccounts = new Map(accounts.map((account) => [account.id, requireReadyAccount(account)]));
      for (const accountId of accountIds) {
        if (!readyAccounts.has(accountId)) {
          throw new ConflictError(
            "Both governance accounts must exist, be active and verified, have changed their temporary passwords, and have enrolled MFA.",
            "GOVERNANCE_ACCOUNT_NOT_READY",
          );
        }
      }
      if (positions.length !== positionIds.length) {
        throw new ConflictError("Both governance assignments require active positions.", "GOVERNANCE_POSITION_NOT_READY");
      }
      if (conflictingAssignments.length > 0) {
        throw new ConflictError(
          "Governance participants cannot have other pending, active, or suspended assignments before the one-time transition.",
          "GOVERNANCE_ACCOUNT_ALREADY_ASSIGNED",
        );
      }
      if (permissions.length !== REQUIRED_PERMISSION_CODES.length) {
        throw new ConflictError(
          "The permission catalog is incomplete. Synchronize permissions before completing bootstrap governance.",
          "PERMISSION_CATALOG_INCOMPLETE",
        );
      }
      if (reservedRoles.some((role) => role._count.assignments > 0)) {
        throw new ConflictError(
          "A reserved governance role is already assigned. Resolve it before completing the one-time transition.",
          "RESERVED_GOVERNANCE_ROLE_IN_USE",
        );
      }

      const retirement = await transaction.officialAssignment.updateMany({
        where: { id: bootstrapAssignment.id, status: "ACTIVE" },
        data: {
          status: "ENDED",
          endAt: now,
          endedAt: now,
          endReason: "One-time bootstrap governance transition completed",
        },
      });
      if (retirement.count !== 1) {
        throw new ConflictError("Bootstrap governance has already been completed.", "BOOTSTRAP_GOVERNANCE_ALREADY_COMPLETED");
      }

      const permissionIds = new Map(permissions.map((permission) => [permission.code, permission.id]));
      const roleIds = new Map<string, string>();
      for (const definition of GOVERNANCE_ROLE_DEFINITIONS) {
        const role = await upsertGovernanceRole(transaction, definition, permissionIds);
        roleIds.set(definition.code, role.id);
      }

      const administrator = readyAccounts.get(input.accessAdministrator.accountId)!;
      const approver = readyAccounts.get(input.accessApprover.accountId)!;
      const administratorAssignment = await createGovernanceAssignment(
        transaction,
        input.accessAdministrator,
        administrator.personId,
        [requiredRoleId(roleIds, "RBAC_ADMINISTRATOR"), requiredRoleId(roleIds, "STAFF_IDENTITY_ADMINISTRATOR")],
        actorAccountId,
        now,
      );
      const approverAssignment = await createGovernanceAssignment(
        transaction,
        input.accessApprover,
        approver.personId,
        [requiredRoleId(roleIds, "ACCESS_CONTROL_APPROVER")],
        actorAccountId,
        now,
      );

      await Promise.all([
        transaction.assignmentRole.updateMany({
          where: { officialAssignmentId: bootstrapAssignment.id, status: { in: ["ACTIVE", "SUSPENDED"] } },
          data: { status: "ENDED", endsAt: now },
        }),
        transaction.positionDefaultRole.deleteMany({ where: { roleId: bootstrapRole.roleId } }),
        transaction.role.update({ where: { id: bootstrapRole.roleId }, data: { active: false } }),
        transaction.account.update({
          where: { id: actorAccountId },
          data: { securityVersion: { increment: 1 } },
        }),
        transaction.authSession.updateMany({
          where: { accountId: actorAccountId, revokedAt: null },
          data: { revokedAt: now, revocationReason: "BOOTSTRAP_GOVERNANCE_COMPLETED" },
        }),
      ]);

      const result = {
        completedAt: now,
        accessAdministrator: {
          accountId: input.accessAdministrator.accountId,
          personId: administrator.personId,
          positionId: input.accessAdministrator.positionId,
          assignmentId: administratorAssignment.id,
          roleCodes: ["RBAC_ADMINISTRATOR", "STAFF_IDENTITY_ADMINISTRATOR"],
          sourceOfAuthority: input.accessAdministrator.sourceOfAuthority,
          endAt: input.accessAdministrator.endAt?.toISOString() ?? null,
        },
        accessApprover: {
          accountId: input.accessApprover.accountId,
          personId: approver.personId,
          positionId: input.accessApprover.positionId,
          assignmentId: approverAssignment.id,
          roleCodes: ["ACCESS_CONTROL_APPROVER"],
          sourceOfAuthority: input.accessApprover.sourceOfAuthority,
          endAt: input.accessApprover.endAt?.toISOString() ?? null,
        },
        bootstrap: {
          accountId: actorAccountId,
          assignmentId: bootstrapAssignment.id,
          accountStatus: "ACTIVE" as const,
          assignmentStatus: "ENDED" as const,
          authorityRetired: true,
        },
      };
      await this.audit.record({
        actorAccountId,
        subjectPersonId: bootstrapAssignment.personId,
        action: "BOOTSTRAP_GOVERNANCE_COMPLETED",
        targetType: "OfficialAssignment",
        targetId: bootstrapAssignment.id,
        oldValue: { accountStatus: "ACTIVE", assignmentStatus: "ACTIVE", roleCode: BOOTSTRAP_ROLE_CODE },
        newValue: {
          accessAdministrator: result.accessAdministrator,
          accessApprover: result.accessApprover,
          bootstrap: result.bootstrap,
        },
        reason: input.reason,
      }, transaction);
      return result;
    });
  }
}

function validateParticipants(input: CompleteBootstrapGovernanceInput): void {
  if (input.accessAdministrator.accountId === input.accessApprover.accountId) {
    throw new ConflictError(
      "The access administrator and access approver must be different accounts.",
      "SEPARATE_GOVERNANCE_ACTORS_REQUIRED",
    );
  }
}

function validateEndDate(endAt: Date | undefined, now: Date): void {
  if (endAt && endAt <= now) {
    throw new ConflictError("A governance assignment end must be in the future.", "INVALID_ASSIGNMENT_DATES");
  }
}

async function findBootstrapAssignment(transaction: Prisma.TransactionClient, actorAccountId: string, now: Date) {
  return transaction.officialAssignment.findFirst({
    where: {
      accountId: actorAccountId,
      status: "ACTIVE",
      startAt: { lte: now },
      OR: [{ endAt: null }, { endAt: { gt: now } }],
      sourceOfAuthority: BOOTSTRAP_AUTHORITY_SOURCE,
      createdByAccountId: actorAccountId,
      approvedByAccountId: actorAccountId,
      position: { code: BOOTSTRAP_POSITION_CODE, active: true },
      roles: {
        some: {
          status: "ACTIVE",
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          role: { code: BOOTSTRAP_ROLE_CODE, active: true },
        },
      },
    },
    select: {
      id: true,
      personId: true,
      roles: {
        where: { status: "ACTIVE", role: { code: BOOTSTRAP_ROLE_CODE, active: true } },
        select: { roleId: true },
        take: 1,
      },
    },
  });
}

function requireReadyAccount(account: {
  id: string;
  status: string;
  identityStatus: string;
  mustChangePassword: boolean;
  mfaStatus: string;
  personLinks: Array<{ personId: string; person: { status: string; mergedIntoPersonId: string | null } }>;
}) {
  const link = account.personLinks[0];
  if (account.status !== "ACTIVE"
    || account.identityStatus !== "VERIFIED"
    || account.mustChangePassword
    || account.mfaStatus !== "ENROLLED"
    || account.personLinks.length !== 1
    || !link
    || link.person.status !== "ACTIVE"
    || link.person.mergedIntoPersonId) {
    throw new ConflictError(
      "Both governance accounts must be active, identity-verified, linked to active people, password-ready, and enrolled in MFA.",
      "GOVERNANCE_ACCOUNT_NOT_READY",
    );
  }
  return { accountId: account.id, personId: link.personId };
}

async function upsertGovernanceRole(
  transaction: Prisma.TransactionClient,
  definition: GovernanceRoleDefinition,
  permissionIds: Map<string, string>,
) {
  const role = await transaction.role.upsert({
    where: { code: definition.code },
    update: {
      name: definition.name,
      description: definition.description,
      requiresMfa: true,
      active: true,
    },
    create: {
      code: definition.code,
      name: definition.name,
      description: definition.description,
      requiresMfa: true,
    },
    select: { id: true },
  });
  await transaction.rolePermission.deleteMany({ where: { roleId: role.id } });
  await transaction.rolePermission.createMany({
    data: definition.permissions.map((code) => ({ roleId: role.id, permissionId: requiredPermissionId(permissionIds, code) })),
  });
  return role;
}

function requiredPermissionId(permissionIds: Map<string, string>, code: string): string {
  const permissionId = permissionIds.get(code);
  if (!permissionId) {
    throw new ConflictError("The permission catalog is incomplete.", "PERMISSION_CATALOG_INCOMPLETE");
  }
  return permissionId;
}

function requiredRoleId(roleIds: Map<string, string>, code: string): string {
  const roleId = roleIds.get(code);
  if (!roleId) throw new ConflictError("A governance role could not be prepared.", "GOVERNANCE_ROLE_NOT_READY");
  return roleId;
}

function createGovernanceAssignment(
  transaction: Prisma.TransactionClient,
  target: GovernanceAssignmentInput,
  personId: string,
  roleIds: string[],
  actorAccountId: string,
  now: Date,
) {
  return transaction.officialAssignment.create({
    data: {
      personId,
      accountId: target.accountId,
      positionId: target.positionId,
      status: "ACTIVE",
      startAt: now,
      ...(target.endAt ? { endAt: target.endAt } : {}),
      sourceOfAuthority: target.sourceOfAuthority,
      notes: "Created by the one-time bootstrap governance transition.",
      createdByAccountId: actorAccountId,
      approvedByAccountId: actorAccountId,
      approvedAt: now,
      roles: {
        create: roleIds.map((roleId) => ({
          roleId,
          startsAt: now,
          ...(target.endAt ? { endsAt: target.endAt } : {}),
          grantedByAccountId: actorAccountId,
          scopes: {
            create: { scopeType: "BARANGAY", scopeValue: "CURRENT", createdByAccountId: actorAccountId },
          },
        })),
      },
    },
    select: { id: true },
  });
}
