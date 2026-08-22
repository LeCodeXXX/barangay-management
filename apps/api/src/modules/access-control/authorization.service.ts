import type { PermissionEffect, ScopeType } from "@prisma/client";
import { AuthorizationError } from "../../shared/errors/application-error.js";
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
  scopeType: ScopeType;
  scopeValue: string;
}

export interface EffectiveAuthorization {
  allowed: boolean;
  assignmentIds: string[];
  roleCodes: string[];
  positionCodes: string[];
}

export class AuthorizationService {
  constructor(private readonly repository: AuthorizationAssignmentSource) {}

  async evaluate(accountId: string, permissionCode: string, requiredScope: RequiredScope): Promise<EffectiveAuthorization> {
    const now = new Date();
    const assignments = await this.repository.findActiveAssignments(accountId, now);
    const grants: PermissionGrant[] = [];
    const assignmentIds = new Set<string>();
    const roleCodes = new Set<string>();
    const positionCodes = new Set<string>();

    for (const assignment of assignments) {
      for (const assignmentRole of assignment.roles) {
        if (!assignmentRole.role.active || !scopeListMatches(assignmentRole.scopes, requiredScope, now)) {
          continue;
        }
        assignmentIds.add(assignment.id);
        roleCodes.add(assignmentRole.role.code);
        positionCodes.add(assignment.position.code);
        for (const rolePermission of assignmentRole.role.permissions) {
          grants.push({
            code: rolePermission.permission.code,
            effect: rolePermission.effect,
            scopeType: requiredScope.type,
            scopeValue: requiredScope.value,
          });
        }
      }
      for (const override of assignment.overrides) {
        if (scopeMatches(override.scopeType, override.scopeValue, requiredScope)) {
          assignmentIds.add(assignment.id);
          positionCodes.add(assignment.position.code);
          grants.push({
            code: override.permission.code,
            effect: override.effect,
            scopeType: override.scopeType,
            scopeValue: override.scopeValue,
          });
        }
      }
    }

    const relevant = grants.filter((grant) => grant.code === permissionCode);
    const denied = relevant.some((grant) => grant.effect === "DENY");
    const allowed = !denied && relevant.some((grant) => grant.effect === "ALLOW");
    return {
      allowed,
      assignmentIds: [...assignmentIds],
      roleCodes: [...roleCodes],
      positionCodes: [...positionCodes],
    };
  }

  async require(accountId: string, permissionCode: string, requiredScope: RequiredScope): Promise<EffectiveAuthorization> {
    const result = await this.evaluate(accountId, permissionCode, requiredScope);
    if (!result.allowed) {
      throw new AuthorizationError();
    }
    return result;
  }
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
