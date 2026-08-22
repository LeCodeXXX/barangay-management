import type { PrismaClient } from "@prisma/client";

export class IdentityRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAccountByIdentifier(normalizedIdentifier: string) {
    return this.prisma.account.findFirst({
      where: { identifiers: { some: { normalizedValue: normalizedIdentifier } } },
      select: {
        id: true,
        status: true,
        passwordHash: true,
        mustChangePassword: true,
        failedLoginCount: true,
        lockedUntil: true,
        securityVersion: true,
        mfaStatus: true,
        personLinks: {
          where: { status: "ACTIVE" },
          select: { personId: true, person: { select: { mergedIntoPersonId: true } } },
          take: 1,
        },
      },
    });
  }

  recordFailedLogin(accountId: string, failedLoginCount: number, lockedUntil: Date | null) {
    return this.prisma.account.update({
      where: { id: accountId },
      data: { failedLoginCount, lockedUntil },
    });
  }

  recordSuccessfulLogin(accountId: string) {
    return this.prisma.account.update({
      where: { id: accountId },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
  }

  createSession(input: {
    accountId: string;
    tokenHash: string;
    tokenFamilyId: string;
    expiresAt: Date;
    mfaVerifiedAt?: Date;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.prisma.authSession.create({
      data: {
        accountId: input.accountId,
        tokenHash: input.tokenHash,
        tokenFamilyId: input.tokenFamilyId,
        expiresAt: input.expiresAt,
        ...(input.mfaVerifiedAt ? { mfaVerifiedAt: input.mfaVerifiedAt } : {}),
        ...(input.ipAddress ? { ipAddress: input.ipAddress } : {}),
        ...(input.userAgent ? { userAgent: input.userAgent } : {}),
      },
      select: { id: true },
    });
  }

  findSessionByHash(tokenHash: string) {
    return this.prisma.authSession.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        accountId: true,
        tokenFamilyId: true,
        expiresAt: true,
        rotatedAt: true,
        revokedAt: true,
        mfaVerifiedAt: true,
        account: {
          select: {
            status: true,
            securityVersion: true,
            mfaStatus: true,
            personLinks: {
              where: { status: "ACTIVE" },
              select: { personId: true, person: { select: { mergedIntoPersonId: true } } },
              take: 1,
            },
          },
        },
      },
    });
  }

  async rotateSession(input: {
    oldSessionId: string;
    accountId: string;
    tokenHash: string;
    tokenFamilyId: string;
    expiresAt: Date;
    mfaVerifiedAt?: Date;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.authSession.update({
        where: { id: input.oldSessionId },
        data: { rotatedAt: new Date() },
      });
      return transaction.authSession.create({
        data: {
          accountId: input.accountId,
          tokenHash: input.tokenHash,
          tokenFamilyId: input.tokenFamilyId,
          expiresAt: input.expiresAt,
          ...(input.mfaVerifiedAt ? { mfaVerifiedAt: input.mfaVerifiedAt } : {}),
          ...(input.ipAddress ? { ipAddress: input.ipAddress } : {}),
          ...(input.userAgent ? { userAgent: input.userAgent } : {}),
        },
        select: { id: true },
      });
    });
  }

  revokeSessionByHash(tokenHash: string, reason: string) {
    return this.prisma.authSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date(), revocationReason: reason },
    });
  }

  revokeTokenFamily(tokenFamilyId: string, reason: string) {
    return this.prisma.authSession.updateMany({
      where: { tokenFamilyId, revokedAt: null },
      data: { revokedAt: new Date(), revocationReason: reason },
    });
  }

  findAuthenticatedSession(sessionId: string, accountId: string) {
    return this.prisma.authSession.findFirst({
      where: { id: sessionId, accountId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        mfaVerifiedAt: true,
        account: {
          select: {
            status: true,
            securityVersion: true,
            mustChangePassword: true,
            mfaStatus: true,
            personLinks: {
              where: { status: "ACTIVE" },
              select: { personId: true, person: { select: { mergedIntoPersonId: true } } },
              take: 1,
            },
          },
        },
      },
    });
  }

  findPasswordAccount(accountId: string) {
    return this.prisma.account.findUnique({
      where: { id: accountId },
      select: { id: true, passwordHash: true },
    });
  }

  async changePassword(accountId: string, passwordHash: string) {
    await this.prisma.$transaction([
      this.prisma.account.update({
        where: { id: accountId },
        data: {
          passwordHash,
          passwordChangedAt: new Date(),
          mustChangePassword: false,
          securityVersion: { increment: 1 },
        },
      }),
      this.prisma.authSession.updateMany({
        where: { accountId, revokedAt: null },
        data: { revokedAt: new Date(), revocationReason: "PASSWORD_CHANGED" },
      }),
    ]);
  }
}
