import type { PermissionEffect, RiskLevel, ScopeType } from "@prisma/client";
import { AuthorizationError, MfaRequiredError } from "../../shared/errors/application-error.js";
import { AuthorizationRepository } from "./authorization.repository.js";

export type ActiveAssignments = Awaited<ReturnType<AuthorizationRepository["findActiveAssignments"]>>;

export interface AuthorizationAssignmentSource {
  findActiveAssignments(accountId: string, now: Date): Promise<ActiveAssignments>;
}

export interface RequiredScope {
  type: ScopeType;
  value: string;
}

interface PermissionGrant {
  code: string;
  effect: PermissionEffect;
  assignmentId: string;
  positionCode: string;
  roleCode?: string;
  requiresMfa: boolean;
}

export interface EffectiveAuthorization {
  allowed: boolean;
  assignmentIds: string[];
  roleCodes: string[];
  positionCodes: string[];
  mfaRequired: boolean;
}

export class AuthorizationService {
  constructor(private readonly repository: AuthorizationAssignmentSource) {}

  async evaluate(
    accountId: string,
    permissionCode: string,
    requiredScope: RequiredScope,
    mfaVerified = false,
  ): Promise<EffectiveAuthorization> {
    const now = new Date();
    const assignments = await this.repository.findActiveAssignments(accountId, now);
    return evaluateAssignments(assignments, permissionCode, requiredScope, mfaVerified, now);
  }

  async listAvailablePermissionCodes(
    accountId: string,
    requiredScope: RequiredScope = { type: "BARANGAY", value: "CURRENT" },
  ): Promise<string[]> {
    const now = new Date();
    const assignments = await this.repository.findActiveAssignments(accountId, now);
    const codes = new Set<string>();

    for (const assignment of assignments) {
      for (const assignmentRole of assignment.roles) {
        for (const rolePermission of assignmentRole.role.permissions) {
          codes.add(rolePermission.permission.code);
        }
      }
      for (const override of assignment.overrides) codes.add(override.permission.code);
    }

    return [...codes]
      .filter((code) => evaluateAssignments(assignments, code, requiredScope, true, now).allowed)
      .sort();
  }

  async require(
    accountId: string,
    permissionCode: string,
    requiredScope: RequiredScope,
    mfaVerified = false,
  ): Promise<EffectiveAuthorization> {
    const result = await this.evaluate(accountId, permissionCode, requiredScope, mfaVerified);
    if (!result.allowed) {
      if (result.mfaRequired) throw new MfaRequiredError();
      throw new AuthorizationError();
    }
    return result;
  }
}

function evaluateAssignments(
  assignments: ActiveAssignments,
  permissionCode: string,
  requiredScope: RequiredScope,
  mfaVerified: boolean,
  now: Date,
): EffectiveAuthorization {
  const grants: PermissionGrant[] = [];
  const assignmentIds = new Set<string>();
  const roleCodes = new Set<string>();
  const positionCodes = new Set<string>();

  for (const assignment of assignments) {
    for (const assignmentRole of assignment.roles) {
      if (!assignmentRole.role.active || !scopeListMatches(assignmentRole.scopes, requiredScope, now)) {
        continue;
      }
      for (const rolePermission of assignmentRole.role.permissions) {
        grants.push({
          code: rolePermission.permission.code,
          effect: rolePermission.effect,
          assignmentId: assignment.id,
          positionCode: assignment.position.code,
          roleCode: assignmentRole.role.code,
          requiresMfa: assignmentRole.role.requiresMfa || permissionRequiresMfa(rolePermission.permission.riskLevel),
        });
      }
    }
    for (const override of assignment.overrides) {
      if (scopeMatches(override.scopeType, override.scopeValue, requiredScope)) {
        grants.push({
          code: override.permission.code,
          effect: override.effect,
          assignmentId: assignment.id,
          positionCode: assignment.position.code,
          requiresMfa: permissionRequiresMfa(override.permission.riskLevel),
        });
      }
    }
  }

  const relevant = grants.filter((grant) => grant.code === permissionCode);
  const denied = relevant.some((grant) => grant.effect === "DENY");
  const eligibleAllows = relevant.filter((grant) => grant.effect === "ALLOW" && (!grant.requiresMfa || mfaVerified));
  const mfaRequired = !denied && eligibleAllows.length === 0
    && relevant.some((grant) => grant.effect === "ALLOW" && grant.requiresMfa);
  const allowed = !denied && eligibleAllows.length > 0;
  const attribution = allowed ? eligibleAllows : relevant;
  for (const grant of attribution) {
    assignmentIds.add(grant.assignmentId);
    positionCodes.add(grant.positionCode);
    if (grant.roleCode) roleCodes.add(grant.roleCode);
  }
  return {
    allowed,
    assignmentIds: [...assignmentIds],
    roleCodes: [...roleCodes],
    positionCodes: [...positionCodes],
    mfaRequired,
  };
}

function permissionRequiresMfa(riskLevel: RiskLevel): boolean {
  return riskLevel === "HIGH" || riskLevel === "CRITICAL";
}

export function scopeMatches(scopeType: ScopeType, scopeValue: string, required: RequiredScope): boolean {
  if (scopeType === "BARANGAY") {
    return scopeValue === "CURRENT";
  }
  return scopeType === required.type && scopeValue === required.value;
}

function scopeListMatches(
  scopes: Array<{ scopeType: ScopeType; scopeValue: string; startsAt: Date | null; endsAt: Date | null }>,
  required: RequiredScope,
  now: Date,
): boolean {
  return scopes.some((scope) =>
    (!scope.startsAt || scope.startsAt <= now) &&
    (!scope.endsAt || scope.endsAt > now) &&
    scopeMatches(scope.scopeType, scope.scopeValue, required),
  );
}
