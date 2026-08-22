import type { AccessControlChangeType, PermissionEffect, Prisma, ScopeType } from "@prisma/client";
import { ConflictError } from "../../shared/errors/application-error.js";

export async function createPendingChange(
  transaction: Prisma.TransactionClient,
  type: Extract<AccessControlChangeType, "ASSIGNMENT_ROLE_GRANT" | "PERMISSION_OVERRIDE_GRANT">,
  targetId: string,
  payload: unknown,
  reason: string,
  actorAccountId: string,
) {
  const serializedPayload = jsonValue(payload);
  const existing = await transaction.accessControlChangeRequest.findFirst({
    where: { type, targetId, status: "PENDING", payload: { equals: serializedPayload } },
    select: { id: true },
  });
  if (existing) throw new ConflictError("An identical access change is already pending.");
  return transaction.accessControlChangeRequest.create({
    data: { type, targetId, payload: serializedPayload, reason, requestedByAccountId: actorAccountId },
    select: { id: true, type: true, status: true, requestedAt: true },
  });
}

export async function actorHoldsRole(
  transaction: Prisma.TransactionClient,
  accountId: string,
  roleId: string,
): Promise<boolean> {
  const now = new Date();
  return (await transaction.assignmentRole.count({
    where: {
      roleId,
      status: "ACTIVE",
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      officialAssignment: {
        accountId,
        status: "ACTIVE",
        startAt: { lte: now },
        OR: [{ endAt: null }, { endAt: { gt: now } }],
      },
    },
  })) > 0;
}

export async function requireTargetMfa(transaction: Prisma.TransactionClient, accountId: string): Promise<void> {
  const account = await transaction.account.findUnique({ where: { id: accountId }, select: { mfaStatus: true } });
  if (account?.mfaStatus !== "ENROLLED") {
    throw new ConflictError("The target account must enroll MFA before receiving this role or permission.", "TARGET_MFA_REQUIRED");
  }
}

export async function requireEligibleOfficialAccount(
  transaction: Prisma.TransactionClient,
  accountId: string,
  personId: string,
): Promise<void> {
  const account = await transaction.account.findFirst({
    where: {
      id: accountId,
      status: "ACTIVE",
      identityStatus: "VERIFIED",
      personLinks: { some: { personId, status: "ACTIVE" } },
    },
    select: { id: true },
  });
  if (!account) {
    throw new ConflictError("The assigned account must remain active, identity-verified, and linked to the official.");
  }
}

export function validateContainedDates(
  startAt: Date,
  endAt: Date | undefined,
  assignmentStart: Date,
  assignmentEnd: Date | null,
): void {
  if (startAt < assignmentStart || (assignmentEnd && (!endAt || endAt > assignmentEnd))) {
    throw new ConflictError("The requested authority dates must remain within the assignment dates.");
  }
  if (endAt && endAt <= startAt) throw new ConflictError("The authority end must be after its start.");
}

export function validateRoleScopes(
  scopes: Array<{ scopeType: ScopeType; scopeValue: string; startsAt?: Date | null | undefined; endsAt?: Date | null | undefined }>,
  roleStart: Date,
  roleEnd: Date | null | undefined,
): void {
  const uniqueScopes = new Set(scopes.map((scope) => `${scope.scopeType}:${scope.scopeValue}`));
  if (uniqueScopes.size !== scopes.length) throw new ConflictError("Each scope type and value can appear only once.");
  for (const scope of scopes) {
    validateContainedDates(
      scope.startsAt ?? roleStart,
      scope.endsAt ?? roleEnd ?? undefined,
      roleStart,
      roleEnd ?? null,
    );
  }
}

export function uniquePermissionItems(items: Array<{ permissionId: string; effect: PermissionEffect }>) {
  const unique = new Map(items.map((item) => [item.permissionId, item]));
  if (unique.size !== items.length) throw new ConflictError("Each permission can appear only once.");
  return sortPermissionItems([...unique.values()]);
}

export function sortPermissionItems<T extends { permissionId: string; effect: PermissionEffect }>(items: T[]): T[] {
  return [...items].sort((left, right) => left.permissionId.localeCompare(right.permissionId));
}

export function jsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
