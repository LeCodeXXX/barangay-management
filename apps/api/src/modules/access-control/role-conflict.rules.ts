import type { Prisma, PrismaClient } from "@prisma/client";
import { ConflictError } from "../../shared/errors/application-error.js";

export interface ProposedRoleGrant {
  roleId: string;
  startsAt: Date;
  endsAt?: Date | null | undefined;
}

export async function assertNoRoleConflicts(
  transaction: Prisma.TransactionClient | PrismaClient,
  accountId: string,
  assignmentId: string | undefined,
  proposedRoles: ProposedRoleGrant[],
  excludeAssignmentRoleId?: string,
): Promise<void> {
  const roleIds = [...new Set(proposedRoles.map((item) => item.roleId))];
  const policies = await transaction.roleConflictPolicy.findMany({
    where: {
      active: true,
      OR: [{ firstRoleId: { in: roleIds } }, { secondRoleId: { in: roleIds } }],
    },
    select: {
      firstRoleId: true,
      secondRoleId: true,
      mode: true,
      description: true,
      firstRole: { select: { code: true } },
      secondRole: { select: { code: true } },
    },
  });
  if (policies.length === 0) return;

  for (let leftIndex = 0; leftIndex < proposedRoles.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < proposedRoles.length; rightIndex += 1) {
      const left = proposedRoles[leftIndex]!;
      const right = proposedRoles[rightIndex]!;
      const policy = policies.find((item) => rolePairMatches(item, left.roleId, right.roleId));
      if (policy && intervalsOverlap(left.startsAt, left.endsAt, right.startsAt, right.endsAt)) {
        throw conflictError(policy);
      }
    }
  }

  const conflictingRoleIds = [...new Set(policies.flatMap((policy) => [policy.firstRoleId, policy.secondRoleId]))];
  const existing = await transaction.assignmentRole.findMany({
    where: {
      roleId: { in: conflictingRoleIds },
      status: { in: ["ACTIVE", "SUSPENDED"] },
      ...(excludeAssignmentRoleId ? { id: { not: excludeAssignmentRoleId } } : {}),
      officialAssignment: {
        accountId,
        status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] },
      },
    },
    select: { roleId: true, startsAt: true, endsAt: true, officialAssignmentId: true },
  });
  for (const proposed of proposedRoles) {
    for (const held of existing) {
      const policy = policies.find((item) => rolePairMatches(item, proposed.roleId, held.roleId));
      if (!policy) continue;
      if (policy.mode === "SAME_ASSIGNMENT" && held.officialAssignmentId !== assignmentId) continue;
      if (intervalsOverlap(proposed.startsAt, proposed.endsAt, held.startsAt, held.endsAt)) throw conflictError(policy);
    }
  }
}

function rolePairMatches(
  policy: { firstRoleId: string; secondRoleId: string },
  leftRoleId: string,
  rightRoleId: string,
): boolean {
  return (policy.firstRoleId === leftRoleId && policy.secondRoleId === rightRoleId)
    || (policy.firstRoleId === rightRoleId && policy.secondRoleId === leftRoleId);
}

function intervalsOverlap(
  leftStart: Date,
  leftEnd: Date | null | undefined,
  rightStart: Date,
  rightEnd: Date | null | undefined,
): boolean {
  return (!leftEnd || rightStart < leftEnd) && (!rightEnd || leftStart < rightEnd);
}

function conflictError(policy: {
  mode: string;
  description: string;
  firstRole: { code: string };
  secondRole: { code: string };
}) {
  return new ConflictError(
    `Roles ${policy.firstRole.code} and ${policy.secondRole.code} are incompatible under ${policy.mode}: ${policy.description}`,
    "INCOMPATIBLE_ROLES",
  );
}
