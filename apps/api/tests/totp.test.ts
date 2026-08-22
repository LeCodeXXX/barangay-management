import assert from "node:assert/strict";
import test from "node:test";
import {
  createTotp,
  decryptMfaSecret,
  encryptMfaSecret,
  generateMfaSecret,
  normalizeRecoveryCode,
  verifyTotp,
} from "../src/shared/security/totp.js";

test("generated TOTP validates only inside the accepted time window", () => {
  const secret = generateMfaSecret();
  const timestamp = Date.UTC(2026, 7, 22, 12, 0, 0);
  const code = createTotp(secret, timestamp);
  assert.equal(verifyTotp(secret, code, timestamp), true);
  assert.equal(verifyTotp(secret, code, timestamp + 120_000), false);
});

test("MFA secrets are encrypted with authenticated encryption", () => {
  const secret = generateMfaSecret();
  const key = "test-encryption-key-that-is-more-than-thirty-two-characters";
  const encrypted = encryptMfaSecret(secret, key);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptMfaSecret(encrypted, key), secret);
  assert.throws(() => decryptMfaSecret(encrypted, `${key}-wrong`));
});

test("recovery codes normalize consistently", () => {
  assert.equal(normalizeRecoveryCode("abcd-1234-efgh-5678"), "ABCD1234EFGH5678");
});
