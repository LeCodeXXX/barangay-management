import type {
  AccessChangeRequest,
  AccessChangeReview,
  AccessChangeStatus,
  AccountSession,
  AccountStatus,
  AssignmentListView,
  AssignmentRoleInput,
  AuditEvent,
  ManagedAccount,
  OfficialAssignment,
  OfficialAssignmentReview,
  PaginatedResponse,
  PendingChangeReceipt,
  Permission,
  PermissionEffect,
  Position,
  Role,
  RoleConflictPolicy,
  RoleDifferences,
  ScopeType,
} from "./types";
import {
  backendRequest,
  BrowserApiError as AdministrationApiError,
  buildQueryString as queryString,
  jsonBody,
  parseArrayResponse as parseArray,
  parseObjectResponse as parseObject,
  parsePaginatedResponse as parsePaginated,
} from "@/lib/api/client";

export { AdministrationApiError };

async function request<T>(path: string, init: RequestInit = {}, parse?: (value: unknown) => T): Promise<T> {
  return backendRequest(path, {
    ...init,
    credentials: "include",
  }, parse);
}

export const administrationApi = {
  listAccounts(status: AccountStatus | undefined, page: number, pageSize = 25) {
    return request<PaginatedResponse<ManagedAccount>>(`identity/accounts${queryString({ status, page, pageSize })}`, {}, parsePaginated);
  },
  changeAccountStatus(accountId: string, action: "suspend" | "disable" | "restore" | "close", reason: string) {
    return request<{ id: string; status: AccountStatus; statusChangedAt: string }>(`identity/accounts/${accountId}/${action}`, {
      method: "POST",
      body: jsonBody({ reason }),
    }, parseObject);
  },
  requireMfaRecovery(accountId: string, reason: string) {
    return request<{ id: string; mfaStatus: string; recoveryRequiredAt: string }>(
      `identity/accounts/${accountId}/require-mfa-recovery`,
      { method: "POST", body: jsonBody({ reason }) }, parseObject,
    );
  },
  listSessions(accountId: string, includeRevoked: boolean, page: number, pageSize = 25) {
    return request<PaginatedResponse<AccountSession>>(
      `identity/accounts/${accountId}/sessions${queryString({ includeRevoked, page, pageSize })}`,
      {}, parsePaginated,
    );
  },
  revokeSession(accountId: string, sessionId: string, reason: string) {
    return request<{ id: string; revokedAt: string; revocationReason: string }>(
      `identity/accounts/${accountId}/sessions/${sessionId}/revoke`,
      { method: "POST", body: jsonBody({ reason }) }, parseObject,
    );
  },
  revokeAllSessions(accountId: string, reason: string) {
    return request<{ accountId: string; revokedSessionCount: number; revokedAt: string }>(
      `identity/accounts/${accountId}/sessions/revoke-all`,
      { method: "POST", body: jsonBody({ reason }) }, parseObject,
    );
  },
  linkAccountToPerson(accountId: string, personId: string, identityVerificationId: string, reason: string) {
    return request<{ id: string; accountId: string; personId: string; status: string }>(
      `identity/accounts/${accountId}/person-link`,
      { method: "POST", body: jsonBody({ personId, identityVerificationId, reason }) },
      parseObject,
    );
  },
  revokeAccountLink(linkId: string, reason: string) {
    return request<{ id: string; status: string; unlinkedAt: string }>(`identity/account-links/${linkId}/revoke`, {
      method: "POST",
      body: jsonBody({ reason }),
    }, parseObject);
  },

  listPositions() {
    return request<Position[]>("access-control/positions", {}, parseArray);
  },
  createPosition(body: { code: string; name: string; description?: string }) {
    return request<Position>("access-control/positions", { method: "POST", body: jsonBody(body) }, parseObject);
  },
  replacePositionDefaults(positionId: string, roleIds: string[]) {
    return request<void>(`access-control/positions/${positionId}/default-roles`, {
      method: "PUT",
      body: jsonBody({ roleIds }),
    });
  },
  setPositionActive(positionId: string, active: boolean, reason: string) {
    return request<{ id: string; code: string; active: boolean; deactivatedAt: string | null }>(
      `access-control/positions/${positionId}/${active ? "reactivate" : "deactivate"}`,
      { method: "POST", body: jsonBody({ reason }) }, parseObject,
    );
  },

  listRoles() {
    return request<Role[]>("access-control/roles", {}, parseArray);
  },
  listPermissions() {
    return request<Permission[]>("access-control/permissions", {}, parseArray);
  },
  createRole(body: { code: string; name: string; description?: string; requiresMfa: boolean }) {
    return request<Role>("access-control/roles", { method: "POST", body: jsonBody(body) }, parseObject);
  },
  requestRolePermissions(roleId: string, permissions: Array<{ permissionId: string; effect: PermissionEffect }>, reason: string) {
    return request<PendingChangeReceipt>(`access-control/roles/${roleId}/permissions`, {
      method: "PUT",
      body: jsonBody({ permissions, reason }),
    }, parseObject);
  },
  setRoleActive(roleId: string, active: boolean, reason: string) {
    return request<{ id: string; code: string; active: boolean; deactivatedAt: string | null }>(
      `access-control/roles/${roleId}/${active ? "reactivate" : "deactivate"}`,
      { method: "POST", body: jsonBody({ reason }) }, parseObject,
    );
  },

  listAssignments(page: number, view: AssignmentListView = "current", pageSize = 25) {
    return request<PaginatedResponse<OfficialAssignment>>(
      `access-control/official-assignments${queryString({ page, pageSize, view })}`,
      {}, parsePaginated,
    );
  },
  getAssignment(assignmentId: string) {
    return request<OfficialAssignmentReview>(`access-control/official-assignments/${assignmentId}`, {}, parseObject);
  },
  createAssignment(body: {
    personId: string;
    accountId: string;
    positionId: string;
    startAt: string;
    endAt?: string;
    sourceOfAuthority?: string;
    notes?: string;
    roles: AssignmentRoleInput[];
  }) {
    return request<{ id: string; status: AssignmentStatus }>("access-control/official-assignments", {
      method: "POST",
      body: jsonBody(body),
    }, parseObject);
  },
  assignmentAction(assignmentId: string, action: "approve" | "suspend" | "resume" | "end" | "revoke", reason?: string) {
    return request<{ id: string; status: string }>(`access-control/official-assignments/${assignmentId}/${action}`, {
      method: "POST",
      ...(reason ? { body: jsonBody({ reason }) } : {}),
    }, parseObject);
  },
  roleDifferences(assignmentId: string) {
    return request<RoleDifferences>(`access-control/official-assignments/${assignmentId}/role-differences`, {}, parseObject);
  },
  requestAssignmentRole(assignmentId: string, role: AssignmentRoleInput, reason: string) {
    return request<PendingChangeReceipt>(`access-control/official-assignments/${assignmentId}/roles`, {
      method: "POST",
      body: jsonBody({ ...role, reason }),
    }, parseObject);
  },
  suspendAssignmentRole(assignmentRoleId: string, reason: string) {
    return request<{ id: string; status: string; suspendedAt: string }>(
      `access-control/assignment-roles/${assignmentRoleId}/suspend`,
      { method: "POST", body: jsonBody({ reason }) }, parseObject,
    );
  },
  requestAssignmentRoleRestoration(assignmentRoleId: string, reason: string) {
    return request<PendingChangeReceipt>(`access-control/assignment-roles/${assignmentRoleId}/restore`, {
      method: "POST",
      body: jsonBody({ reason }),
    }, parseObject);
  },
  requestAssignmentRoleRevocation(assignmentRoleId: string, reason: string) {
    return request<PendingChangeReceipt>(`access-control/assignment-roles/${assignmentRoleId}/revoke`, {
      method: "POST",
      body: jsonBody({ reason }),
    }, parseObject);
  },
  requestScopeReplacement(
    assignmentRoleId: string,
    scopes: Array<{ scopeType: ScopeType; scopeValue: string }>,
    reason: string,
  ) {
    return request<PendingChangeReceipt>(`access-control/assignment-roles/${assignmentRoleId}/scopes`, {
      method: "PUT",
      body: jsonBody({ scopes, reason }),
    }, parseObject);
  },
  requestPermissionOverride(assignmentId: string, body: {
    permissionId: string;
    effect: PermissionEffect;
    scopeType: ScopeType;
    scopeValue: string;
    reason: string;
    startsAt: string;
    endsAt?: string;
  }) {
    return request<PendingChangeReceipt>(`access-control/official-assignments/${assignmentId}/permission-overrides`, {
      method: "POST",
      body: jsonBody(body),
    }, parseObject);
  },
  requestPermissionOverrideRevocation(overrideId: string, reason: string) {
    return request<PendingChangeReceipt>(`access-control/permission-overrides/${overrideId}/revoke`, {
      method: "POST",
      body: jsonBody({ reason }),
    }, parseObject);
  },

  listChangeRequests(status: AccessChangeStatus | undefined, page: number, pageSize = 25) {
    return request<PaginatedResponse<AccessChangeRequest>>(
      `access-control/change-requests${queryString({ status, page, pageSize })}`,
      {}, parsePaginated,
    );
  },
  getChangeRequestReview(id: string) {
    return request<AccessChangeReview>(`access-control/change-requests/${id}`, {}, parseObject);
  },
  approveChangeRequest(id: string) {
    return request<{ id: string; status: string; appliedAt: string }>(`access-control/change-requests/${id}/approve`, {
      method: "POST",
    }, parseObject);
  },
  reviewChangeRequest(id: string, action: "reject" | "cancel", reason: string) {
    return request<{ id: string; status: string; reviewedAt: string }>(`access-control/change-requests/${id}/${action}`, {
      method: "POST",
      body: jsonBody({ reason }),
    }, parseObject);
  },

  listConflictPolicies(includeInactive: boolean) {
    return request<RoleConflictPolicy[]>(
      `access-control/role-conflict-policies${queryString({ includeInactive })}`,
      {}, parseArray,
    );
  },
  createConflictPolicy(body: {
    firstRoleId: string;
    secondRoleId: string;
    mode: "SAME_ASSIGNMENT" | "SAME_ACCOUNT";
    description: string;
  }) {
    return request<RoleConflictPolicy>("access-control/role-conflict-policies", {
      method: "POST",
      body: jsonBody(body),
    }, parseObject);
  },
  deactivateConflictPolicy(policyId: string, reason: string) {
    return request<{ id: string; active: boolean; deactivatedAt: string }>(
      `access-control/role-conflict-policies/${policyId}/deactivate`,
      { method: "POST", body: jsonBody({ reason }) }, parseObject,
    );
  },

  completeBootstrapGovernance(body: {
    accessAdministrator: { accountId: string; positionId: string; sourceOfAuthority: string; endAt?: string };
    accessApprover: { accountId: string; positionId: string; sourceOfAuthority: string; endAt?: string };
    reason: string;
  }) {
    return request<{ completedAt: string }>("access-control/bootstrap-governance/complete", {
      method: "POST",
      body: jsonBody(body),
    }, parseObject);
  },

  listAuditEvents(filters: {
    targetType?: string;
    targetId?: string;
    subjectPersonId?: string;
    page: number;
    pageSize?: number;
  }) {
    return request<PaginatedResponse<AuditEvent>>(`audit-events${queryString({ ...filters, pageSize: filters.pageSize ?? 25 })}`, {}, parsePaginated);
  },
};

type AssignmentStatus = OfficialAssignment["status"];
