import assert from "node:assert/strict";
import test from "node:test";
import { buildApp } from "../src/app.js";
import { createPrismaClient } from "../src/infrastructure/database/prisma.js";

const databaseUrl = "postgresql://postgres:postgres@127.0.0.1:5432/test_not_connected";
const config = {
  NODE_ENV: "test" as const,
  HOST: "127.0.0.1",
  PORT: 4000,
  DATABASE_URL: databaseUrl,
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

test("health endpoint is available without database access", async () => {
  const prisma = createPrismaClient(databaseUrl);
  const app = await buildApp({ config, prisma });
  try {
    const response = await app.inject({ method: "GET", url: "/health" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { status: "ok" });
  } finally {
    await app.close();
    await prisma.$disconnect();
  }
});

test("staff people routes require authentication", async () => {
  const prisma = createPrismaClient(databaseUrl);
  const app = await buildApp({ config, prisma });
  try {
    const response = await app.inject({ method: "GET", url: "/people" });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.code, "AUTHENTICATION_REQUIRED");
  } finally {
    await app.close();
    await prisma.$disconnect();
  }
});

test("MFA enrollment routes require authentication", async () => {
  const prisma = createPrismaClient(databaseUrl);
  const app = await buildApp({ config, prisma });
  try {
    const response = await app.inject({ method: "POST", url: "/auth/mfa/enrollment", payload: { currentPassword: "password" } });
    assert.equal(response.statusCode, 401);
  } finally {
    await app.close();
    await prisma.$disconnect();
  }
});

test("bootstrap governance completion requires authentication", async () => {
  const prisma = createPrismaClient(databaseUrl);
  const app = await buildApp({ config, prisma });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/access-control/bootstrap-governance/complete",
      payload: {},
    });
    assert.equal(response.statusCode, 401);
  } finally {
    await app.close();
    await prisma.$disconnect();
  }
});
