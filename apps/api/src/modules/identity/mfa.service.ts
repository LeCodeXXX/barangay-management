import argon2 from "argon2";
import type { PrismaClient } from "@prisma/client";
import { AuditService } from "../audit/audit.service.js";
import { AuthenticationError, ConflictError } from "../../shared/errors/application-error.js";
import {
  decryptMfaSecret,
  encryptMfaSecret,
  generateMfaSecret,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  verifyTotp,
} from "../../shared/security/totp.js";
import { sha256 } from "../../shared/utils/normalization.js";

export interface MfaChallengeVerifier {
  verifyAccountCode(accountId: string, code: string): Promise<boolean>;
}

export class MfaService implements MfaChallengeVerifier {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
    private readonly encryptionKey: string,
  ) {}

  async beginEnrollment(accountId: string, currentPassword: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        passwordHash: true,
        mustChangePassword: true,
        mfaStatus: true,
        identifiers: { where: { isPrimary: true }, select: { value: true }, take: 1 },
      },
    });
    if (!account || !(await argon2.verify(account.passwordHash, currentPassword))) {
      throw new AuthenticationError("The current password is incorrect.");
    }
    if (account.mustChangePassword) {
      throw new ConflictError("Change the temporary password before enrolling MFA.", "PASSWORD_CHANGE_REQUIRED");
    }
    if (account.mfaStatus === "ENROLLED") {
      throw new ConflictError("MFA is already enrolled for this account.");
    }

    const secret = generateMfaSecret();
    await this.prisma.$transaction(async (transaction) => {
      await transaction.mfaCredential.upsert({
        where: { accountId },
        update: { secretCiphertext: encryptMfaSecret(secret, this.encryptionKey), recoveryCodeHashes: [], confirmedAt: null },
        create: { accountId, secretCiphertext: encryptMfaSecret(secret, this.encryptionKey) },
      });
      await transaction.account.update({ where: { id: accountId }, data: { mfaStatus: "NOT_ENROLLED" } });
      await this.audit.record({
        actorAccountId: accountId,
        action: "MFA_ENROLLMENT_STARTED",
        targetType: "Account",
        targetId: accountId,
      }, transaction);
    });

    const issuer = "Barangay Management System";
    const label = account.identifiers[0]?.value ?? accountId;
    const uriLabel = encodeURIComponent(`${issuer}:${label}`);
    return {
      secret,
      otpauthUri: `otpauth://totp/${uriLabel}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`,
    };
  }

  async confirmEnrollment(accountId: string, sessionId: string, code: string) {
    const credential = await this.prisma.mfaCredential.findUnique({
      where: { accountId },
      select: { secretCiphertext: true, confirmedAt: true },
    });
    if (!credential || credential.confirmedAt) {
      throw new ConflictError("There is no pending MFA enrollment to confirm.");
    }
    const secret = decryptMfaSecret(credential.secretCiphertext, this.encryptionKey);
    if (!verifyTotp(secret, code)) throw new AuthenticationError("The MFA code is invalid.");

    const recoveryCodes = generateRecoveryCodes();
    const now = new Date();
    await this.prisma.$transaction(async (transaction) => {
      await transaction.mfaCredential.update({
        where: { accountId },
        data: {
          confirmedAt: now,
          recoveryCodeHashes: recoveryCodes.map((item) => sha256(normalizeRecoveryCode(item))),
        },
      });
      await transaction.account.update({
        where: { id: accountId },
        data: {
          mfaStatus: "ENROLLED",
          recoveryRequiredAt: null,
          recoveryRequiredByAccountId: null,
          recoveryReason: null,
        },
      });
      await transaction.authSession.updateMany({
        where: { accountId, id: { not: sessionId }, revokedAt: null },
        data: { revokedAt: now, revocationReason: "MFA_ENROLLED" },
      });
      await transaction.authSession.updateMany({
        where: { id: sessionId, accountId, revokedAt: null },
        data: { mfaVerifiedAt: now },
      });
      await this.audit.record({
        actorAccountId: accountId,
        action: "MFA_ENROLLMENT_CONFIRMED",
        targetType: "Account",
        targetId: accountId,
      }, transaction);
    });
    return { recoveryCodes };
  }

  async disable(accountId: string, currentPassword: string, code: string): Promise<void> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { passwordHash: true, mfaStatus: true },
    });
    if (!account || !(await argon2.verify(account.passwordHash, currentPassword))) {
      throw new AuthenticationError("The current password is incorrect.");
    }
    if (account.mfaStatus !== "ENROLLED" || !(await this.verifyAccountCode(accountId, code))) {
      throw new AuthenticationError("The MFA code is invalid.");
    }
    const now = new Date();
    await this.prisma.$transaction(async (transaction) => {
      await transaction.mfaCredential.delete({ where: { accountId } });
      await transaction.account.update({
        where: { id: accountId },
        data: { mfaStatus: "NOT_ENROLLED", securityVersion: { increment: 1 } },
      });
      await transaction.authSession.updateMany({
        where: { accountId, revokedAt: null },
        data: { revokedAt: now, revocationReason: "MFA_DISABLED" },
      });
      await this.audit.record({
        actorAccountId: accountId,
        action: "MFA_DISABLED",
        targetType: "Account",
        targetId: accountId,
      }, transaction);
    });
  }

  async verifyAccountCode(accountId: string, code: string): Promise<boolean> {
    const credential = await this.prisma.mfaCredential.findUnique({
      where: { accountId },
      select: { secretCiphertext: true, recoveryCodeHashes: true, confirmedAt: true },
    });
    if (!credential?.confirmedAt) return false;
    const secret = decryptMfaSecret(credential.secretCiphertext, this.encryptionKey);
    if (verifyTotp(secret, code)) return true;

    const recoveryHash = sha256(normalizeRecoveryCode(code));
    if (!credential.recoveryCodeHashes.includes(recoveryHash)) return false;
    await this.prisma.mfaCredential.update({
      where: { accountId },
      data: { recoveryCodeHashes: credential.recoveryCodeHashes.filter((item) => item !== recoveryHash) },
    });
    await this.audit.record({
      actorAccountId: accountId,
      action: "MFA_RECOVERY_CODE_USED",
      targetType: "Account",
      targetId: accountId,
    });
    return true;
  }
}
