import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import type { AppConfig } from "../../config/environment.js";
import { AuthenticationError, ConflictError } from "../../shared/errors/application-error.js";
import type { AuthContext } from "../../shared/types/auth.js";
import { createOpaqueToken } from "../../shared/utils/identifiers.js";
import { normalizeLoginIdentifier, sha256 } from "../../shared/utils/normalization.js";
import { IdentityRepository } from "./identity.repository.js";
import type { MfaChallengeVerifier } from "./mfa.service.js";

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;

export interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthenticatedSession {
  accountId: string;
  personId: string;
  sessionId: string;
  securityVersion: number;
  refreshToken: string;
  mustChangePassword: boolean;
  mfaVerifiedAt: Date | null;
}

export class IdentityService {
  constructor(
    private readonly repository: IdentityRepository,
    private readonly config: AppConfig,
    private readonly mfaVerifier: MfaChallengeVerifier,
  ) {}

  async login(identifier: string, password: string, mfaCode: string | undefined, metadata: SessionMetadata): Promise<AuthenticatedSession> {
    const account = await this.repository.findAccountByIdentifier(normalizeLoginIdentifier(identifier));
    if (!account) {
      throw new AuthenticationError("Invalid credentials.");
    }
    if (account.status !== "ACTIVE") {
      throw new AuthenticationError("This account is not active.");
    }
    if (account.lockedUntil && account.lockedUntil > new Date()) {
      throw new AuthenticationError("This account is temporarily locked.");
    }

    const passwordMatches = await argon2.verify(account.passwordHash, password);
    if (!passwordMatches) {
      const failedLoginCount = account.failedLoginCount + 1;
      const lockedUntil = failedLoginCount >= MAX_FAILED_LOGINS
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000)
        : null;
      await this.repository.recordFailedLogin(account.id, failedLoginCount, lockedUntil);
      throw new AuthenticationError("Invalid credentials.");
    }

    const personId = canonicalPersonId(account.personLinks[0]);
    if (!personId) {
      throw new AuthenticationError("This account is not linked to a verified person.");
    }

    let mfaVerifiedAt: Date | null = null;
    if (mfaCode) {
      if (account.mfaStatus !== "ENROLLED" || !(await this.mfaVerifier.verifyAccountCode(account.id, mfaCode))) {
        throw new AuthenticationError("The MFA code is invalid.");
      }
      mfaVerifiedAt = new Date();
    }

    await this.repository.recordSuccessfulLogin(account.id);
    const refreshToken = createOpaqueToken();
    const session = await this.repository.createSession({
      accountId: account.id,
      tokenHash: sha256(refreshToken),
      tokenFamilyId: randomUUID(),
      expiresAt: this.refreshExpiry(),
      ...(mfaVerifiedAt ? { mfaVerifiedAt } : {}),
      ...metadata,
    });

    return {
      accountId: account.id,
      personId,
      sessionId: session.id,
      securityVersion: account.securityVersion,
      refreshToken,
      mustChangePassword: account.mustChangePassword,
      mfaVerifiedAt,
    };
  }

  async refresh(refreshToken: string, metadata: SessionMetadata): Promise<AuthenticatedSession> {
    const previous = await this.repository.findSessionByHash(sha256(refreshToken));
    if (!previous || previous.revokedAt || previous.expiresAt <= new Date()) {
      throw new AuthenticationError("The refresh session is invalid or expired.");
    }
    if (previous.rotatedAt) {
      await this.repository.revokeTokenFamily(previous.tokenFamilyId, "REFRESH_TOKEN_REUSE");
      throw new AuthenticationError("Refresh token reuse was detected.");
    }
    if (previous.account.status !== "ACTIVE") {
      throw new AuthenticationError("This account is not active.");
    }
    const personId = canonicalPersonId(previous.account.personLinks[0]);
    if (!personId) {
      throw new AuthenticationError("This account is not linked to a verified person.");
    }

    const nextRefreshToken = createOpaqueToken();
    const next = await this.repository.rotateSession({
      oldSessionId: previous.id,
      accountId: previous.accountId,
      tokenHash: sha256(nextRefreshToken),
      tokenFamilyId: previous.tokenFamilyId,
      expiresAt: this.refreshExpiry(),
      ...(previous.mfaVerifiedAt ? { mfaVerifiedAt: previous.mfaVerifiedAt } : {}),
      ...metadata,
    });
    return {
      accountId: previous.accountId,
      personId,
      sessionId: next.id,
      securityVersion: previous.account.securityVersion,
      refreshToken: nextRefreshToken,
      mustChangePassword: false,
      mfaVerifiedAt: previous.mfaVerifiedAt,
    };
  }

  async authenticate(accountId: string, sessionId: string, securityVersion: number): Promise<AuthContext> {
    const session = await this.repository.findAuthenticatedSession(sessionId, accountId);
    const personId = canonicalPersonId(session?.account.personLinks[0]);
    if (!session || session.account.status !== "ACTIVE" || !personId) {
      throw new AuthenticationError("The access session is no longer valid.");
    }
    if (session.account.securityVersion !== securityVersion) {
      throw new AuthenticationError("The access token is no longer valid.");
    }
    const mfaFreshAfter = new Date(Date.now() - this.config.MFA_SESSION_TTL_HOURS * 3_600_000);
    return {
      accountId,
      personId,
      sessionId,
      securityVersion,
      mustChangePassword: session.account.mustChangePassword,
      mfaVerified: session.account.mfaStatus === "ENROLLED"
        && Boolean(session.mfaVerifiedAt && session.mfaVerifiedAt > mfaFreshAfter),
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) {
      await this.repository.revokeSessionByHash(sha256(refreshToken), "LOGOUT");
    }
  }

  async changePassword(accountId: string, currentPassword: string, newPassword: string): Promise<void> {
    const account = await this.repository.findPasswordAccount(accountId);
    if (!account || !(await argon2.verify(account.passwordHash, currentPassword))) {
      throw new AuthenticationError("The current password is incorrect.");
    }
    if (currentPassword === newPassword) {
      throw new ConflictError("The new password must be different from the current password.");
    }
    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await this.repository.changePassword(accountId, passwordHash);
  }

  private refreshExpiry(): Date {
    return new Date(Date.now() + this.config.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  }
}

function canonicalPersonId(link: { personId: string; person: { mergedIntoPersonId: string | null } } | undefined): string | undefined {
  return link?.person.mergedIntoPersonId ?? link?.personId;
}
