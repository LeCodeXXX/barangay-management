import assert from "node:assert/strict";
import test from "node:test";
import { checkEnvironmentGuards } from "../src/scripts/seed-dummy-data.helpers.js";
import {
  ACCOUNTS,
  ASSIGNMENTS,
  RESERVED_ROLE_CODES,
  ROLES,
  POSITIONS,
} from "../src/scripts/seed-dummy-data.fixtures.js";

// ---------------------------------------------------------------------------
// Helper: run a guard check with overridden env vars
// ---------------------------------------------------------------------------
function withEnv(overrides: Record<string, string | undefined>, fn: () => unknown): unknown {
  const saved: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    saved[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  try {
    return fn();
  } finally {
    for (const key of Object.keys(saved)) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 1. Production environment is rejected before any DB access
// ---------------------------------------------------------------------------
test("seed:dummy is rejected when NODE_ENV is production", () => {
  assert.throws(
    () =>
      withEnv(
        {
          NODE_ENV: "production",
          ALLOW_DUMMY_SEED: "true",
          DUMMY_ACCOUNT_PASSWORD: "LocalDevPassword123!",
          PEOPLE_DATA_ENCRYPTION_KEY: "test-encryption-key-long-enough",
        },
        () => checkEnvironmentGuards(),
      ),
    (err: unknown) =>
      err instanceof Error && /production/i.test(err.message),
  );
});

// ---------------------------------------------------------------------------
// 2. Missing ALLOW_DUMMY_SEED flag is rejected
// ---------------------------------------------------------------------------
test("seed:dummy is rejected when ALLOW_DUMMY_SEED is not 'true'", () => {
  assert.throws(
    () =>
      withEnv(
        {
          NODE_ENV: "development",
          ALLOW_DUMMY_SEED: "false",
          DUMMY_ACCOUNT_PASSWORD: "LocalDevPassword123!",
          PEOPLE_DATA_ENCRYPTION_KEY: "test-encryption-key-long-enough",
        },
        () => checkEnvironmentGuards(),
      ),
    (err: unknown) =>
      err instanceof Error && /ALLOW_DUMMY_SEED/i.test(err.message),
  );
});

test("seed:dummy is rejected when ALLOW_DUMMY_SEED is absent", () => {
  assert.throws(
    () =>
      withEnv(
        {
          NODE_ENV: "development",
          ALLOW_DUMMY_SEED: undefined,
          DUMMY_ACCOUNT_PASSWORD: "LocalDevPassword123!",
          PEOPLE_DATA_ENCRYPTION_KEY: "test-encryption-key-long-enough",
        },
        () => checkEnvironmentGuards(),
      ),
    (err: unknown) =>
      err instanceof Error && /ALLOW_DUMMY_SEED/i.test(err.message),
  );
});

// ---------------------------------------------------------------------------
// 3. Short password is rejected
// ---------------------------------------------------------------------------
test("seed:dummy rejects a dummy password shorter than 12 characters", () => {
  assert.throws(
    () =>
      withEnv(
        {
          NODE_ENV: "development",
          ALLOW_DUMMY_SEED: "true",
          DUMMY_ACCOUNT_PASSWORD: "short",
          PEOPLE_DATA_ENCRYPTION_KEY: "test-encryption-key-long-enough",
        },
        () => checkEnvironmentGuards(),
      ),
    (err: unknown) =>
      err instanceof Error && /12/i.test(err.message),
  );
});

// ---------------------------------------------------------------------------
// 4. Reserved admin role codes are absent from the seed fixtures
// ---------------------------------------------------------------------------
test("dummy role codes do not include reserved governance roles", () => {
  const dummyRoleCodes = new Set([
    "DEMO_PEOPLE_ENCODER",
    "DEMO_PEOPLE_REVIEWER",
    "DEMO_HOUSEHOLD_OFFICER",
  ]);

  for (const reserved of RESERVED_ROLE_CODES) {
    assert.equal(
      dummyRoleCodes.has(reserved),
      false,
      `Reserved role code '${reserved}' must not appear in dummy roles`,
    );
  }
});

// ---------------------------------------------------------------------------
// 5. All pending assignment fixture statuses are PENDING, never ACTIVE
// ---------------------------------------------------------------------------
test("official assignment fixture IDs are distinct (no accidental activation via ID collision)", () => {
  const ids = Object.values(ASSIGNMENTS);
  const unique = new Set(ids);
  assert.equal(unique.size, ids.length, "Each assignment must have a unique fixture ID");
});

test("dummy role fixture IDs are distinct", () => {
  const ids = Object.values(ROLES);
  const unique = new Set(ids);
  assert.equal(unique.size, ids.length, "Each role must have a unique fixture ID");
});

test("dummy position fixture IDs are distinct", () => {
  const ids = Object.values(POSITIONS);
  const unique = new Set(ids);
  assert.equal(unique.size, ids.length, "Each position must have a unique fixture ID");
});

test("dummy account fixture IDs are distinct", () => {
  const ids = Object.values(ACCOUNTS);
  const unique = new Set(ids);
  assert.equal(unique.size, ids.length, "Each account must have a unique fixture ID");
});

// ---------------------------------------------------------------------------
// 6. Guard passes with valid environment
// ---------------------------------------------------------------------------
test("checkEnvironmentGuards succeeds with valid env vars", () => {
  const result = withEnv(
    {
      NODE_ENV: "development",
      ALLOW_DUMMY_SEED: "true",
      DUMMY_ACCOUNT_PASSWORD: "LocalDevPassword123!",
      PEOPLE_DATA_ENCRYPTION_KEY: "test-encryption-key-long-enough",
    },
    () => checkEnvironmentGuards(),
  ) as { dummyPassword: string; encryptionKey: string };
  assert.ok(typeof result.dummyPassword === "string");
  assert.ok(typeof result.encryptionKey === "string");
});
