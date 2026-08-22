import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import { createPrismaClient } from "../src/infrastructure/database/prisma.js";
import { PERMISSIONS } from "../src/modules/access-control/permissions.js";

const databaseUrl = process.env.DATABASE_URL;

test("applied database exposes staff-critical tables and permissions", { skip: !databaseUrl }, async () => {
  const prisma = createPrismaClient(databaseUrl!);
  try {
    const [mfaCredentials, accessChanges, personMerges, permissionCount] = await Promise.all([
      prisma.mfaCredential.count(),
      prisma.accessControlChangeRequest.count(),
      prisma.personMerge.count(),
      prisma.permission.count({
        where: {
          code: {
            in: [
              PERMISSIONS.PEOPLE_MERGE,
              PERMISSIONS.RESIDENT_LIFECYCLE_MANAGE,
              PERMISSIONS.IDENTITY_MANAGE_ACCOUNT_LINK,
              PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES,
              PERMISSIONS.ACCESS_CONTROL_END_ASSIGNMENT,
              PERMISSIONS.ACCESS_CONTROL_RESUME_ASSIGNMENT,
            ],
          },
        },
      }),
    ]);
    assert.ok(mfaCredentials >= 0);
    assert.ok(accessChanges >= 0);
    assert.ok(personMerges >= 0);
    assert.equal(permissionCount, 6);
  } finally {
    await prisma.$disconnect();
  }
});

test("database prevents two active person links for one account", { skip: !databaseUrl }, async () => {
  const prisma = createPrismaClient(databaseUrl!);
  try {
    await assert.rejects(
      prisma.$transaction(async (transaction) => {
        const firstPerson = await transaction.person.create({
          data: { unstructuredName: "Constraint Test One", normalizedName: "constraint test one", source: "STAFF_ENTERED" },
          select: { id: true },
        });
        const secondPerson = await transaction.person.create({
          data: { unstructuredName: "Constraint Test Two", normalizedName: "constraint test two", source: "STAFF_ENTERED" },
          select: { id: true },
        });
        const account = await transaction.account.create({
          data: { status: "ACTIVE", identityStatus: "VERIFIED", passwordHash: "integration-test-not-a-login-hash" },
          select: { id: true },
        });
        await transaction.accountPersonLink.create({
          data: { accountId: account.id, personId: firstPerson.id, status: "ACTIVE", linkedAt: new Date() },
        });
        await transaction.accountPersonLink.create({
          data: { accountId: account.id, personId: secondPerson.id, status: "ACTIVE", linkedAt: new Date() },
        });
      }),
      (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002",
    );
  } finally {
    await prisma.$disconnect();
  }
});
