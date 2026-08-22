import assert from "node:assert/strict";
import test from "node:test";
import argon2 from "argon2";
import type { AppConfig } from "../src/config/environment.js";
import { IdentityService } from "../src/modules/identity/identity.service.js";
import type { IdentityRepository } from "../src/modules/identity/identity.repository.js";
import type { MfaChallengeVerifier } from "../src/modules/identity/mfa.service.js";

const config: AppConfig = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 4000,
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/test",
  JWT_ACCESS_SECRET: "test-secret-that-is-at-least-thirty-two-characters",
  ACCESS_TOKEN_TTL: "15m",
  REFRESH_TOKEN_TTL_DAYS: 30,
  MFA_ENCRYPTION_KEY: "test-mfa-encryption-key-that-is-long-enough",
  PEOPLE_DATA_ENCRYPTION_KEY: "test-people-encryption-key-that-is-long-enough",
  MFA_SESSION_TTL_HOURS: 12,
  ACCESS_LIFECYCLE_SWEEP_SECONDS: 0,
  COOKIE_SECURE: false,
  R2_MAX_UPLOAD_BYTES: 1024,
};

const acceptingMfa: MfaChallengeVerifier = { verifyAccountCode: async () => true };

test("login verifies the password and creates a refresh session", async () => {
  const passwordHash = await argon2.hash("secure-password", { type: argon2.argon2id });
  let successfulLoginRecorded = false;
  const repository = {
    findAccountByIdentifier: async () => ({
      id: "account-1",
      status: "ACTIVE",
      passwordHash,
      mustChangePassword: true,
      failedLoginCount: 0,
      lockedUntil: null,
      securityVersion: 1,
      mfaStatus: "NOT_ENROLLED",
      personLinks: [{ personId: "person-1", person: { mergedIntoPersonId: null } }],
    }),
    recordSuccessfulLogin: async () => { successfulLoginRecorded = true; },
    createSession: async () => ({ id: "session-1" }),
  } as unknown as IdentityRepository;
  const service = new IdentityService(repository, config, acceptingMfa);
  const result = await service.login("STAFF@EXAMPLE.COM", "secure-password", undefined, {});
  assert.equal(result.accountId, "account-1");
  assert.equal(result.personId, "person-1");
  assert.equal(result.sessionId, "session-1");
  assert.equal(result.mustChangePassword, true);
  assert.equal(result.mfaVerifiedAt, null);
  assert.equal(successfulLoginRecorded, true);
});

test("login records MFA verification when a valid code is supplied", async () => {
  const passwordHash = await argon2.hash("secure-password", { type: argon2.argon2id });
  const repository = {
    findAccountByIdentifier: async () => ({
      id: "account-1",
      status: "ACTIVE",
      passwordHash,
      mustChangePassword: false,
      failedLoginCount: 0,
      lockedUntil: null,
      securityVersion: 1,
      mfaStatus: "ENROLLED",
      personLinks: [{ personId: "person-1", person: { mergedIntoPersonId: null } }],
    }),
    recordSuccessfulLogin: async () => undefined,
    createSession: async () => ({ id: "session-1" }),
  } as unknown as IdentityRepository;
  const service = new IdentityService(repository, config, acceptingMfa);
  const result = await service.login("staff@example.com", "secure-password", "123456", {});
  assert.ok(result.mfaVerifiedAt instanceof Date);
});

test("reused refresh token revokes the complete token family", async () => {
  let revokedFamily: string | null = null;
  const repository = {
    findSessionByHash: async () => ({
      id: "session-1",
      accountId: "account-1",
      tokenFamilyId: "family-1",
      expiresAt: new Date(Date.now() + 60_000),
      rotatedAt: new Date(),
      revokedAt: null,
      mfaVerifiedAt: null,
      account: {
        status: "ACTIVE",
        securityVersion: 1,
        personLinks: [{ personId: "person-1", person: { mergedIntoPersonId: null } }],
      },
    }),
    revokeTokenFamily: async (familyId: string) => { revokedFamily = familyId; },
  } as unknown as IdentityRepository;
  const service = new IdentityService(repository, config, acceptingMfa);
  await assert.rejects(() => service.refresh("reused-token", {}), /reuse was detected/i);
  assert.equal(revokedFamily, "family-1");
});
