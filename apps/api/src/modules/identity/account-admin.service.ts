import type { AccountIdentifierType, AccountStatus, PrismaClient } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";

type ManagedAccountStatus = Extract<AccountStatus, "SUSPENDED" | "DISABLED" | "ACTIVE" | "CLOSED">;

export class AccountAdminService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async list(status: AccountStatus | undefined, page: number, pageSize: number, actorAccountId: string) {
    const where = status ? { status } : {};
    const [records, total] = await this.prisma.$transaction([
      this.prisma.account.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          status: true,
          identityStatus: true,
          mfaStatus: true,
          mustChangePassword: true,
          statusChangedAt: true,
          statusReason: true,
          recoveryRequiredAt: true,
          lastLoginAt: true,
          createdAt: true,
          identifiers: { select: { type: true, value: true, isPrimary: true, verifiedAt: true } },
          personLinks: {
            where: { status: "ACTIVE" },
            select: {
              id: true,
              status: true,
              linkedAt: true,
              person: { select: { id: true, legalFirstName: true, legalLastName: true, unstructuredName: true } },
            },
          },
          _count: {
            select: {
              sessions: true,
              officialAssignments: { where: { status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] } } },
            },
          },
        },
      }),
      this.prisma.account.count({ where }),
    ]);
    const response = {
      items: records.map((record) => ({
        ...record,
        identifiers: record.identifiers.map(({ value, ...identifier }) => ({
          ...identifier,
          maskedValue: maskIdentifier(identifier.type, value),
        })),
      })),
      page,
      pageSize,
      total,
    };
    await this.audit.record({
      actorAccountId,
      action: "ACCOUNT_ADMIN_INVENTORY_VIEWED",
      targetType: "AccountCollection",
      targetId: "accounts",
      newValue: { status: status ?? null, page, pageSize, resultCount: records.length },
    });
    return response;
  }

  async changeStatus(accountId: string, status: ManagedAccountStatus, reason: string, actorAccountId: string) {
    ensureNotSelf(accountId, actorAccountId);
    return this.prisma.$transaction(async (transaction) => {
      const account = await transaction.account.findUnique({
        where: { id: accountId },
        select: {
          id: true,
          status: true,
          identityStatus: true,
          officialAssignments: {
            where: { status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] } },
            select: { id: true },
            take: 1,
          },
        },
      });
      if (!account) throw new NotFoundError("Account");
      validateStatusTransition(account.status, status, account.identityStatus);
      if (status === "CLOSED" && account.officialAssignments.length > 0) {
        throw new ConflictError("End or revoke all current official assignments before closing the account.");
      }
      const now = new Date();
      const updated = await transaction.account.update({
        where: { id: accountId },
        data: {
          status,
          statusChangedAt: now,
          statusChangedByAccountId: actorAccountId,
          statusReason: reason,
          securityVersion: { increment: 1 },
          ...(status === "CLOSED" ? { closedAt: now } : { closedAt: null }),
        },
        select: { id: true, status: true, statusChangedAt: true },
      });
      await transaction.authSession.updateMany({
        where: { accountId, revokedAt: null },
        data: { revokedAt: now, revokedByAccountId: actorAccountId, revocationReason: `ACCOUNT_${status}` },
      });
      if (status === "CLOSED") {
        await transaction.accountPersonLink.updateMany({
          where: { accountId, status: { in: ["PENDING", "ACTIVE"] } },
          data: {
            status: "REVOKED",
            unlinkedAt: now,
            unlinkedByAccountId: actorAccountId,
            unlinkReason: reason,
          },
        });
      }
      await this.audit.record({
        actorAccountId,
        action: `ACCOUNT_${status}`,
        targetType: "Account",
        targetId: accountId,
        oldValue: { status: account.status },
        newValue: { status },
        reason,
      }, transaction);
      return updated;
    });
  }

  async requireMfaRecovery(accountId: string, reason: string, actorAccountId: string) {
    ensureNotSelf(accountId, actorAccountId);
    return this.prisma.$transaction(async (transaction) => {
      const account = await transaction.account.findUnique({
        where: { id: accountId },
        select: { id: true, status: true, mfaStatus: true },
      });
      if (!account) throw new NotFoundError("Account");
      if (account.status === "CLOSED") throw new ConflictError("A closed account cannot enter MFA recovery.");
      if (account.mfaStatus === "RECOVERY_REQUIRED") throw new ConflictError("MFA recovery is already required for this account.");
      const now = new Date();
      const updated = await transaction.account.update({
        where: { id: accountId },
        data: {
          mfaStatus: "RECOVERY_REQUIRED",
          recoveryRequiredAt: now,
          recoveryRequiredByAccountId: actorAccountId,
          recoveryReason: reason,
          securityVersion: { increment: 1 },
        },
        select: { id: true, mfaStatus: true, recoveryRequiredAt: true },
      });
      await transaction.authSession.updateMany({
        where: { accountId, revokedAt: null },
        data: { revokedAt: now, revokedByAccountId: actorAccountId, revocationReason: "MFA_RECOVERY_REQUIRED" },
      });
      await this.audit.record({
        actorAccountId,
        action: "ACCOUNT_MFA_RECOVERY_REQUIRED",
        targetType: "Account",
        targetId: accountId,
        oldValue: { mfaStatus: account.mfaStatus },
        newValue: { mfaStatus: "RECOVERY_REQUIRED" },
        reason,
      }, transaction);
      return updated;
    });
  }

  async listSessions(accountId: string, includeRevoked: boolean, page: number, pageSize: number, actorAccountId: string) {
    const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { id: true } });
    if (!account) throw new NotFoundError("Account");
    const where = { accountId, ...(!includeRevoked ? { revokedAt: null } : {}) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.authSession.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          createdAt: true,
          expiresAt: true,
          rotatedAt: true,
          revokedAt: true,
          revocationReason: true,
          mfaVerifiedAt: true,
          ipAddress: true,
          userAgent: true,
        },
      }),
      this.prisma.authSession.count({ where }),
    ]);
    await this.audit.record({
      actorAccountId,
      action: "ACCOUNT_SESSION_INVENTORY_VIEWED",
      targetType: "Account",
      targetId: accountId,
      newValue: { includeRevoked, page, pageSize, resultCount: items.length },
    });
    return { items, page, pageSize, total };
  }

  async revokeSession(accountId: string, sessionId: string, reason: string, actorAccountId: string) {
    ensureNotSelf(accountId, actorAccountId);
    const session = await this.prisma.authSession.findFirst({
      where: { id: sessionId, accountId },
      select: { id: true, revokedAt: true },
    });
    if (!session) throw new NotFoundError("Account session");
    if (session.revokedAt) throw new ConflictError("This session is already revoked.");
    const updated = await this.prisma.authSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date(), revokedByAccountId: actorAccountId, revocationReason: reason },
      select: { id: true, revokedAt: true, revocationReason: true },
    });
    await this.audit.record({
      actorAccountId,
      action: "ACCOUNT_SESSION_REVOKED_BY_ADMIN",
      targetType: "AuthSession",
      targetId: sessionId,
      contextType: "Account",
      contextId: accountId,
      reason,
    });
    return updated;
  }

  async revokeAllSessions(accountId: string, reason: string, actorAccountId: string) {
    ensureNotSelf(accountId, actorAccountId);
    const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { id: true } });
    if (!account) throw new NotFoundError("Account");
    const now = new Date();
    const result = await this.prisma.authSession.updateMany({
      where: { accountId, revokedAt: null },
      data: { revokedAt: now, revokedByAccountId: actorAccountId, revocationReason: reason },
    });
    await this.audit.record({
      actorAccountId,
      action: "ACCOUNT_SESSIONS_REVOKED_BY_ADMIN",
      targetType: "Account",
      targetId: accountId,
      newValue: { revokedSessionCount: result.count },
      reason,
    });
    return { accountId, revokedSessionCount: result.count, revokedAt: now };
  }
}

function ensureNotSelf(accountId: string, actorAccountId: string) {
  if (accountId === actorAccountId) throw new ConflictError("Administrators cannot perform this action on their own account.", "SELF_ADMINISTRATION_DENIED");
}

function validateStatusTransition(current: AccountStatus, next: ManagedAccountStatus, identityStatus: string) {
  if (current === next) throw new ConflictError(`The account is already ${next.toLowerCase()}.`);
  const allowed: Record<ManagedAccountStatus, AccountStatus[]> = {
    SUSPENDED: ["ACTIVE"],
    DISABLED: ["PENDING_VERIFICATION", "ACTIVE", "SUSPENDED"],
    ACTIVE: ["SUSPENDED", "DISABLED"],
    CLOSED: ["PENDING_VERIFICATION", "ACTIVE", "SUSPENDED", "DISABLED"],
  };
  if (!allowed[next].includes(current)) throw new ConflictError(`The account cannot transition from ${current} to ${next}.`);
  if (next === "ACTIVE" && identityStatus !== "VERIFIED") {
    throw new ConflictError("Only an identity-verified account can be restored to active status.");
  }
}

function maskIdentifier(type: AccountIdentifierType, value: string): string {
  if (type === "EMAIL") {
    const [local = "", domain = ""] = value.split("@");
    return domain ? `${local.slice(0, 1) || "*"}***@${domain}` : "***";
  }
  const digits = value.replace(/\D/gu, "");
  return digits.length > 4 ? `${"*".repeat(Math.min(8, digits.length - 4))}${digits.slice(-4)}` : "****";
}
