import type { AccessControlChangeRequest, PrismaClient } from "@prisma/client";
import { NotFoundError } from "../../shared/errors/application-error.js";
import {
  assignmentRolePayloadSchema,
  assignmentRoleRevocationPayloadSchema,
  overridePayloadSchema,
  overrideRevocationPayloadSchema,
  rolePermissionsPayloadSchema,
  roleRestorePayloadSchema,
  scopeReplacementPayloadSchema,
} from "./access-change.schemas.js";

type ReviewValue = string | string[] | null;

interface ReviewChange {
  key: string;
  label: string;
  currentValue: ReviewValue;
  proposedValue: ReviewValue;
  detail?: string | undefined;
}

interface ReviewResolution {
  target: {
    kind: "ROLE" | "OFFICIAL_ASSIGNMENT" | "ASSIGNMENT_ROLE" | "PERMISSION_OVERRIDE";
    id: string;
    label: string;
    accountId?: string | undefined;
    person?: { id: string; name: string } | undefined;
    position?: { id: string; code: string; name: string } | undefined;
  };
  changes: ReviewChange[];
  stale: boolean;
  warnings: string[];
}

export class AccessChangeReviewService {
  constructor(private readonly prisma: PrismaClient) {}

  async get(requestId: string, actorAccountId: string) {
    const request = await this.prisma.accessControlChangeRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new NotFoundError("Access-control change request");
    const [resolution, requester, reviewer] = await Promise.all([
      this.resolve(request),
      this.accountSummary(request.requestedByAccountId),
      request.reviewedByAccountId ? this.accountSummary(request.reviewedByAccountId) : Promise.resolve(null),
    ]);
    const reviewerIsRequester = request.requestedByAccountId === actorAccountId;
    return {
      id: request.id,
      type: request.type,
      status: request.status,
      reason: request.reason,
      requestedAt: request.requestedAt,
      reviewedAt: request.reviewedAt,
      reviewReason: request.reviewReason,
      appliedAt: request.appliedAt,
      requester,
      reviewer,
      reviewerIsRequester,
      canApprove: request.status === "PENDING" && !reviewerIsRequester && !resolution.stale,
      canReject: request.status === "PENDING" && !reviewerIsRequester,
      ...resolution,
    };
  }

  private async resolve(request: AccessControlChangeRequest): Promise<ReviewResolution> {
    switch (request.type) {
      case "ROLE_PERMISSIONS_REPLACE": return this.rolePermissions(request);
      case "ASSIGNMENT_ROLE_GRANT": return this.roleGrant(request);
      case "ASSIGNMENT_ROLE_REVOKE": return this.roleRevoke(request);
      case "ASSIGNMENT_ROLE_SCOPES_REPLACE": return this.scopeReplacement(request);
      case "ASSIGNMENT_ROLE_RESTORE": return this.roleRestore(request);
      case "PERMISSION_OVERRIDE_GRANT": return this.overrideGrant(request);
      case "PERMISSION_OVERRIDE_REVOKE": return this.overrideRevoke(request);
    }
  }

  private async rolePermissions(request: AccessControlChangeRequest): Promise<ReviewResolution> {
    const payload = rolePermissionsPayloadSchema.parse(request.payload);
    const role = await this.prisma.role.findUnique({
      where: { id: request.targetId },
      select: {
        id: true,
        code: true,
        name: true,
        active: true,
        permissions: { select: { permissionId: true, effect: true } },
      },
    });
    if (!role) throw new NotFoundError("Target role");
    const permissionIds = [...new Set([
      ...role.permissions.map((item) => item.permissionId),
      ...payload.permissions.map((item) => item.permissionId),
      ...payload.expectedCurrent.map((item) => item.permissionId),
    ])];
    const permissions = await this.prisma.permission.findMany({
      where: { id: { in: permissionIds } },
      select: { id: true, code: true, module: true, description: true, riskLevel: true },
    });
    const definitions = new Map(permissions.map((permission) => [permission.id, permission]));
    const current = new Map(role.permissions.map((item) => [item.permissionId, item.effect]));
    const proposed = new Map(payload.permissions.map((item) => [item.permissionId, item.effect]));
    const changes = permissionIds
      .map((permissionId): ReviewChange => {
        const permission = definitions.get(permissionId);
        return {
          key: permissionId,
          label: permission?.code ?? permissionId,
          currentValue: current.get(permissionId) ?? null,
          proposedValue: proposed.get(permissionId) ?? null,
          detail: permission ? `${permission.module} · ${permission.riskLevel} · ${permission.description}` : "Permission is unavailable",
        };
      })
      .filter((change) => change.currentValue !== change.proposedValue)
      .sort((left, right) => left.label.localeCompare(right.label));
    const stale = permissionState(role.permissions) !== permissionState(payload.expectedCurrent) || !role.active;
    return {
      target: { kind: "ROLE", id: role.id, label: `${role.name} (${role.code})` },
      changes,
      stale,
      warnings: stale ? ["The role or its current permission bundle changed after this request was submitted."] : [],
    };
  }

  private async roleGrant(request: AccessControlChangeRequest): Promise<ReviewResolution> {
    const payload = assignmentRolePayloadSchema.parse(request.payload);
    const [assignment, role, duplicate] = await Promise.all([
      this.assignment(request.targetId),
      this.prisma.role.findUnique({ where: { id: payload.roleId }, select: { id: true, code: true, name: true, active: true } }),
      this.prisma.assignmentRole.findFirst({
        where: { officialAssignmentId: request.targetId, roleId: payload.roleId, status: { in: ["ACTIVE", "SUSPENDED"] } },
        select: { status: true },
      }),
    ]);
    if (!role) throw new NotFoundError("Requested role");
    const stale = assignment.status !== "ACTIVE" || !role.active || Boolean(duplicate);
    return {
      target: assignmentTarget(assignment),
      changes: [
        { key: "role", label: "Role", currentValue: duplicate ? `${role.name} (${duplicate!.status})` : null, proposedValue: `${role.name} (${role.code})` },
        { key: "dates", label: "Role dates", currentValue: null, proposedValue: dateRange(payload.startsAt, payload.endsAt) },
        { key: "scopes", label: "Scopes", currentValue: null, proposedValue: payload.scopes.map(scopeLabel) },
      ],
      stale,
      warnings: stale ? ["The assignment, role, or existing role grants no longer match this request."] : [],
    };
  }

  private async roleRevoke(request: AccessControlChangeRequest): Promise<ReviewResolution> {
    const { assignmentRoleId } = assignmentRoleRevocationPayloadSchema.parse(request.payload);
    const grant = await this.assignmentRole(assignmentRoleId);
    const stale = grant.status !== "ACTIVE" || grant.officialAssignment.status !== "ACTIVE";
    return {
      target: roleTarget(grant),
      changes: [
        { key: "status", label: "Role-grant status", currentValue: grant.status, proposedValue: "REVOKED" },
        { key: "scopes", label: "Scopes removed", currentValue: grant.scopes.map(scopeLabel), proposedValue: null },
      ],
      stale,
      warnings: stale ? ["The role grant or assignment is no longer active."] : [],
    };
  }

  private async scopeReplacement(request: AccessControlChangeRequest): Promise<ReviewResolution> {
    const payload = scopeReplacementPayloadSchema.parse(request.payload);
    const grant = await this.assignmentRole(payload.assignmentRoleId);
    const stale = grant.status !== "ACTIVE"
      || grant.officialAssignment.status !== "ACTIVE"
      || scopeState(grant.scopes) !== scopeState(payload.expectedCurrent);
    return {
      target: roleTarget(grant),
      changes: [{
        key: "scopes",
        label: "Complete scope set",
        currentValue: grant.scopes.map(scopeLabel),
        proposedValue: payload.scopes.map(scopeLabel),
      }],
      stale,
      warnings: stale ? ["The current role scopes changed after this replacement was requested."] : [],
    };
  }

  private async roleRestore(request: AccessControlChangeRequest): Promise<ReviewResolution> {
    const payload = roleRestorePayloadSchema.parse(request.payload);
    const grant = await this.assignmentRole(payload.assignmentRoleId);
    const stale = grant.status !== "SUSPENDED"
      || grant.officialAssignment.status !== "ACTIVE"
      || !grant.suspendedAt
      || grant.suspendedAt.getTime() !== payload.expectedSuspendedAt.getTime();
    return {
      target: roleTarget(grant),
      changes: [{ key: "status", label: "Role-grant status", currentValue: grant.status, proposedValue: "ACTIVE" }],
      stale,
      warnings: stale ? ["The suspended role grant changed after restoration was requested."] : [],
    };
  }

  private async overrideGrant(request: AccessControlChangeRequest): Promise<ReviewResolution> {
    const payload = overridePayloadSchema.parse(request.payload);
    const [assignment, permission] = await Promise.all([
      this.assignment(request.targetId),
      this.prisma.permission.findUnique({
        where: { id: payload.permissionId },
        select: { id: true, code: true, description: true, riskLevel: true, active: true },
      }),
    ]);
    if (!permission) throw new NotFoundError("Requested permission");
    const stale = assignment.status !== "ACTIVE" || !permission.active;
    return {
      target: assignmentTarget(assignment),
      changes: [
        { key: "permission", label: "Permission", currentValue: null, proposedValue: permission.code, detail: `${permission.riskLevel} · ${permission.description}` },
        { key: "effect", label: "Effect", currentValue: null, proposedValue: payload.effect },
        { key: "scope", label: "Scope", currentValue: null, proposedValue: `${payload.scopeType}: ${payload.scopeValue}` },
        { key: "dates", label: "Effective dates", currentValue: null, proposedValue: dateRange(payload.startsAt, payload.endsAt) },
      ],
      stale,
      warnings: stale ? ["The assignment or permission is no longer active."] : [],
    };
  }

  private async overrideRevoke(request: AccessControlChangeRequest): Promise<ReviewResolution> {
    const { overrideId } = overrideRevocationPayloadSchema.parse(request.payload);
    const override = await this.prisma.assignmentPermissionOverride.findUnique({
      where: { id: overrideId },
      select: {
        id: true,
        effect: true,
        scopeType: true,
        scopeValue: true,
        startsAt: true,
        endsAt: true,
        revokedAt: true,
        permission: { select: { code: true, description: true, riskLevel: true } },
        officialAssignment: { select: assignmentContextSelect },
      },
    });
    if (!override) throw new NotFoundError("Permission override");
    const stale = Boolean(override.revokedAt) || override.officialAssignment.status !== "ACTIVE";
    return {
      target: {
        ...assignmentTarget(override.officialAssignment),
        kind: "PERMISSION_OVERRIDE",
        id: override.id,
        label: `${override.permission.code} override for ${personName(override.officialAssignment.person)}`,
      },
      changes: [
        { key: "permission", label: "Permission", currentValue: override.permission.code, proposedValue: null, detail: `${override.permission.riskLevel} · ${override.permission.description}` },
        { key: "effect", label: "Effect", currentValue: override.effect, proposedValue: "REVOKED" },
        { key: "scope", label: "Scope", currentValue: `${override.scopeType}: ${override.scopeValue}`, proposedValue: null },
        { key: "dates", label: "Effective dates", currentValue: dateRange(override.startsAt, override.endsAt ?? undefined), proposedValue: null },
      ],
      stale,
      warnings: stale ? ["The permission override was already revoked or its assignment is no longer active."] : [],
    };
  }

  private async assignment(assignmentId: string) {
    const assignment = await this.prisma.officialAssignment.findUnique({
      where: { id: assignmentId },
      select: assignmentContextSelect,
    });
    if (!assignment) throw new NotFoundError("Target official assignment");
    return assignment;
  }

  private async assignmentRole(assignmentRoleId: string) {
    const grant = await this.prisma.assignmentRole.findUnique({
      where: { id: assignmentRoleId },
      select: {
        id: true,
        status: true,
        startsAt: true,
        endsAt: true,
        suspendedAt: true,
        role: { select: { id: true, code: true, name: true } },
        scopes: { select: { scopeType: true, scopeValue: true, startsAt: true, endsAt: true } },
        officialAssignment: { select: assignmentContextSelect },
      },
    });
    if (!grant) throw new NotFoundError("Target assignment role");
    return grant;
  }

  private async accountSummary(accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        personLinks: {
          where: { status: "ACTIVE" },
          take: 1,
          select: { person: { select: personSelect } },
        },
      },
    });
    return account ? {
      id: account.id,
      person: account.personLinks[0]?.person
        ? { id: account.personLinks[0].person.id, name: personName(account.personLinks[0].person) }
        : null,
    } : { id: accountId, person: null };
  }
}

const personSelect = {
  id: true,
  legalFirstName: true,
  legalLastName: true,
  unstructuredName: true,
} as const;

const assignmentContextSelect = {
  id: true,
  status: true,
  accountId: true,
  person: { select: personSelect },
  position: { select: { id: true, code: true, name: true } },
} as const;

function assignmentTarget(assignment: {
  id: string;
  accountId: string;
  person: { id: string; legalFirstName: string | null; legalLastName: string | null; unstructuredName: string | null };
  position: { id: string; code: string; name: string };
}) {
  return {
    kind: "OFFICIAL_ASSIGNMENT" as const,
    id: assignment.id,
    label: `${personName(assignment.person)} · ${assignment.position.name}`,
    accountId: assignment.accountId,
    person: { id: assignment.person.id, name: personName(assignment.person) },
    position: assignment.position,
  };
}

function roleTarget(grant: {
  id: string;
  role: { code: string; name: string };
  officialAssignment: {
    id: string;
    accountId: string;
    person: { id: string; legalFirstName: string | null; legalLastName: string | null; unstructuredName: string | null };
    position: { id: string; code: string; name: string };
  };
}) {
  return {
    ...assignmentTarget(grant.officialAssignment),
    kind: "ASSIGNMENT_ROLE" as const,
    id: grant.id,
    label: `${grant.role.name} (${grant.role.code}) for ${personName(grant.officialAssignment.person)}`,
  };
}

function personName(person: { legalFirstName: string | null; legalLastName: string | null; unstructuredName: string | null }): string {
  return person.unstructuredName ?? ([person.legalFirstName, person.legalLastName].filter(Boolean).join(" ") || "Unnamed person");
}

function permissionState(items: Array<{ permissionId: string; effect: string }>): string {
  return items.map((item) => `${item.permissionId}:${item.effect}`).sort().join("|");
}

function scopeState(items: Array<{ scopeType: string; scopeValue: string; startsAt?: Date | null | undefined; endsAt?: Date | null | undefined }>): string {
  return items.map((item) => [
    item.scopeType,
    item.scopeValue,
    item.startsAt?.toISOString() ?? "",
    item.endsAt?.toISOString() ?? "",
  ].join(":"))
    .sort()
    .join("|");
}

function scopeLabel(scope: { scopeType: string; scopeValue: string; startsAt?: Date | null | undefined; endsAt?: Date | null | undefined }): string {
  const dates = scope.startsAt || scope.endsAt ? ` (${dateRange(scope.startsAt ?? undefined, scope.endsAt ?? undefined)})` : "";
  return `${scope.scopeType}: ${scope.scopeValue}${dates}`;
}

function dateRange(startsAt: Date | undefined, endsAt: Date | undefined): string {
  return `${startsAt ? startsAt.toISOString() : "No start"} to ${endsAt ? endsAt.toISOString() : "No end"}`;
}
