export type AccountStatus =
  | "PENDING_VERIFICATION"
  | "ACTIVE"
  | "SUSPENDED"
  | "DISABLED"
  | "CLOSED";

export type IdentityStatus = "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED" | "EXPIRED";
export type MfaStatus = "NOT_ENROLLED" | "ENROLLED" | "RECOVERY_REQUIRED";
export type PermissionEffect = "ALLOW" | "DENY";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ScopeType = "BARANGAY" | "PUROK" | "PROGRAM" | "COMMITTEE" | "MODULE" | "RECORD" | "SHIFT";
export type AssignmentStatus = "PENDING" | "ACTIVE" | "SUSPENDED" | "ENDED" | "REVOKED" | "EXPIRED";
export type AssignmentListView = "current" | "history";
export type AssignmentRoleStatus = "ACTIVE" | "SUSPENDED" | "ENDED" | "REVOKED" | "EXPIRED";
export type AccessChangeStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface PersonSummary {
  id: string;
  legalFirstName: string | null;
  legalLastName: string | null;
  unstructuredName: string | null;
}

export interface AccountIdentifier {
  type: "EMAIL" | "MOBILE";
  maskedValue: string;
  isPrimary: boolean;
  verifiedAt: string | null;
}

export interface ManagedAccount {
  id: string;
  status: AccountStatus;
  identityStatus: IdentityStatus;
  mfaStatus: MfaStatus;
  mustChangePassword: boolean;
  statusChangedAt: string | null;
  statusReason: string | null;
  recoveryRequiredAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  identifiers: AccountIdentifier[];
  personLinks: Array<{
    id: string;
    status: "ACTIVE";
    linkedAt: string | null;
    person: PersonSummary;
  }>;
  _count: { sessions: number; officialAssignments: number };
}

export interface AccountSession {
  id: string;
  createdAt: string;
  expiresAt: string;
  rotatedAt: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
  mfaVerifiedAt: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
}

export interface Position {
  id: string;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
  defaultRoles: Array<{ role: RoleSummary }>;
}

export interface Permission {
  id: string;
  code: string;
  module: string;
  description: string;
  riskLevel: RiskLevel;
}

export interface Role extends RoleSummary {
  description: string | null;
  requiresMfa: boolean;
  active: boolean;
  permissions: Array<{ effect: PermissionEffect; permission: Omit<Permission, "description"> }>;
}

export interface AssignmentScope {
  scopeType: ScopeType;
  scopeValue: string;
  startsAt: string | null;
  endsAt: string | null;
}

export interface AssignmentRole {
  id: string;
  status: AssignmentRoleStatus;
  startsAt: string;
  endsAt: string | null;
  role: RoleSummary;
  scopes: AssignmentScope[];
}

export interface OfficialAssignment {
  id: string;
  status: AssignmentStatus;
  effectiveStatus?: AssignmentStatus | "SCHEDULED";
  startAt: string;
  endAt: string | null;
  person: PersonSummary;
  account: { id: string; status: AccountStatus };
  position: RoleSummary;
  roles: AssignmentRole[];
}

export interface AssignmentPermissionOverride {
  id: string;
  effect: PermissionEffect;
  scopeType: ScopeType;
  scopeValue: string;
  reason: string;
  startsAt: string;
  endsAt: string | null;
  createdAt: string;
  permission: Pick<Permission, "id" | "code" | "description" | "riskLevel">;
}

export interface OfficialAssignmentReview extends Omit<OfficialAssignment, "account" | "position" | "roles"> {
  sourceOfAuthority: string | null;
  notes: string | null;
  createdByAccountId: string;
  createdAt: string;
  approvedByAccountId: string | null;
  approvedAt: string | null;
  suspendedAt: string | null;
  suspensionReason: string | null;
  endedAt: string | null;
  endReason: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
  person: PersonSummary & { status: string };
  account: {
    id: string;
    status: AccountStatus;
    identityStatus: IdentityStatus;
    mfaStatus: MfaStatus;
    mustChangePassword: boolean;
    personLinks: Array<{ personId: string }>;
  };
  position: RoleSummary & { active: boolean };
  roles: Array<AssignmentRole & { role: RoleSummary & { active: boolean; requiresMfa: boolean } }>;
  overrides: AssignmentPermissionOverride[];
  review: {
    canApprove: boolean;
    temporaryPasswordChanged: boolean;
    checks: Array<{ code: string; label: string; passed: boolean }>;
  };
}

export interface RoleDifferences {
  missingDefaultRoles: Array<{ roleId: string; code: string }>;
  additionalAssignedRoles: Array<{ roleId: string; code: string }>;
}

export type AccessChangeType =
  | "ROLE_PERMISSIONS_REPLACE"
  | "ASSIGNMENT_ROLE_GRANT"
  | "ASSIGNMENT_ROLE_REVOKE"
  | "ASSIGNMENT_ROLE_SCOPES_REPLACE"
  | "ASSIGNMENT_ROLE_RESTORE"
  | "PERMISSION_OVERRIDE_GRANT"
  | "PERMISSION_OVERRIDE_REVOKE";

export interface AccessChangeRequest {
  id: string;
  type: AccessChangeType;
  status: AccessChangeStatus;
  targetId: string;
  payload: unknown;
  reason: string;
  requestedByAccountId: string;
  requestedAt: string;
  reviewedByAccountId: string | null;
  reviewedAt: string | null;
  reviewReason: string | null;
  appliedAt: string | null;
}

export interface AccessChangeReview {
  id: string;
  type: AccessChangeType;
  status: AccessChangeStatus;
  reason: string;
  requestedAt: string;
  reviewedAt: string | null;
  reviewReason: string | null;
  appliedAt: string | null;
  requester: { id: string; person: { id: string; name: string } | null };
  reviewer: { id: string; person: { id: string; name: string } | null } | null;
  reviewerIsRequester: boolean;
  canApprove: boolean;
  canReject: boolean;
  stale: boolean;
  warnings: string[];
  target: {
    kind: "ROLE" | "OFFICIAL_ASSIGNMENT" | "ASSIGNMENT_ROLE" | "PERMISSION_OVERRIDE";
    id: string;
    label: string;
    accountId?: string;
    person?: { id: string; name: string };
    position?: RoleSummary;
  };
  changes: Array<{
    key: string;
    label: string;
    currentValue: string | string[] | null;
    proposedValue: string | string[] | null;
    detail?: string;
  }>;
}

export interface RoleConflictPolicy {
  id: string;
  mode: "SAME_ASSIGNMENT" | "SAME_ACCOUNT";
  description: string;
  active: boolean;
  createdAt: string;
  firstRole: RoleSummary;
  secondRole: RoleSummary;
}

export interface AuditEvent {
  id: string;
  actorAccountId: string | null;
  actorPersonId: string | null;
  officialAssignmentId: string | null;
  officialAssignmentIds: string[];
  actingRoleCodes: string[];
  actingPositionCode: string | null;
  actingPositionCodes: string[];
  authorizationPermissionCode: string | null;
  authorizationScopeType: ScopeType | null;
  authorizationScopeValue: string | null;
  subjectPersonId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  intakeChannel: string | null;
  contextType: string | null;
  contextId: string | null;
  reason: string | null;
  occurredAt: string;
}

export interface PendingChangeReceipt {
  id: string;
  type: AccessChangeType;
  status: "PENDING";
  requestedAt: string;
}

export interface AssignmentRoleInput {
  roleId: string;
  startsAt: string;
  endsAt?: string;
  scopes: Array<{
    scopeType: ScopeType;
    scopeValue: string;
    startsAt?: string;
    endsAt?: string;
  }>;
}
