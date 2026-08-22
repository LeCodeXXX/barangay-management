import "dotenv/config";
import argon2 from "argon2";
import { z } from "zod";
import { loadConfig } from "../config/environment.js";
import { createPrismaClient } from "../infrastructure/database/prisma.js";
import { INITIAL_PERMISSIONS } from "../modules/access-control/permissions.js";
import { normalizeLoginIdentifier, normalizeName } from "../shared/utils/normalization.js";

const bootstrapSchema = z.object({
  BOOTSTRAP_ADMIN_EMAIL: z.email(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12).max(200),
  BOOTSTRAP_ADMIN_FIRST_NAME: z.string().min(1).max(100),
  BOOTSTRAP_ADMIN_LAST_NAME: z.string().min(1).max(100),
});

const config = loadConfig();
const bootstrap = bootstrapSchema.parse(process.env);
const prisma = createPrismaClient(config.DATABASE_URL);

try {
  if ((await prisma.account.count()) > 0) {
    throw new Error("Bootstrap refused: at least one account already exists.");
  }
  const passwordHash = await argon2.hash(bootstrap.BOOTSTRAP_ADMIN_PASSWORD, { type: argon2.argon2id });
  const result = await prisma.$transaction(async (transaction) => {
    const permissionIds: string[] = [];
    for (const [code, module, description, riskLevel] of INITIAL_PERMISSIONS) {
      const permission = await transaction.permission.upsert({
        where: { code },
        update: { module, description, riskLevel, active: true },
        create: { code, module, description, riskLevel },
        select: { id: true },
      });
      permissionIds.push(permission.id);
    }
    const role = await transaction.role.create({
      data: {
        code: "BOOTSTRAP_ADMINISTRATOR",
        name: "Bootstrap Administrator",
        description: "Temporary installation role. Complete the governance transition to replace and deactivate it.",
        requiresMfa: true,
        permissions: { create: permissionIds.map((permissionId) => ({ permissionId })) },
      },
      select: { id: true, code: true },
    });
    const position = await transaction.position.create({
      data: {
        code: "SYSTEM_ADMINISTRATOR",
        name: "System Administrator",
        description: "Technical position; permissions come only from explicitly assigned roles.",
        defaultRoles: { create: { roleId: role.id } },
      },
      select: { id: true, code: true },
    });
    const person = await transaction.person.create({
      data: {
        legalFirstName: bootstrap.BOOTSTRAP_ADMIN_FIRST_NAME,
        legalLastName: bootstrap.BOOTSTRAP_ADMIN_LAST_NAME,
        normalizedName: normalizeName([bootstrap.BOOTSTRAP_ADMIN_FIRST_NAME, bootstrap.BOOTSTRAP_ADMIN_LAST_NAME]),
        source: "DOCUMENT_VERIFIED",
      },
      select: { id: true },
    });
    const account = await transaction.account.create({
      data: {
        status: "ACTIVE",
        identityStatus: "VERIFIED",
        passwordHash,
        mustChangePassword: true,
        identifiers: {
          create: {
            type: "EMAIL",
            value: bootstrap.BOOTSTRAP_ADMIN_EMAIL,
            normalizedValue: normalizeLoginIdentifier(bootstrap.BOOTSTRAP_ADMIN_EMAIL),
            isPrimary: true,
            verifiedAt: new Date(),
          },
        },
        personLinks: { create: { personId: person.id, status: "ACTIVE", linkedAt: new Date() } },
      },
      select: { id: true },
    });
    await transaction.identityVerification.create({
      data: {
        personId: person.id,
        accountId: account.id,
        purpose: "OFFICIAL_ASSIGNMENT",
        status: "VERIFIED",
        verificationMethod: "BOOTSTRAP_ADMINISTRATION",
        reviewedAt: new Date(),
      },
    });
    const assignment = await transaction.officialAssignment.create({
      data: {
        personId: person.id,
        accountId: account.id,
        positionId: position.id,
        status: "ACTIVE",
        startAt: new Date(),
        sourceOfAuthority: "ONE_TIME_BOOTSTRAP",
        createdByAccountId: account.id,
        approvedByAccountId: account.id,
        approvedAt: new Date(),
        roles: {
          create: {
            roleId: role.id,
            startsAt: new Date(),
            grantedByAccountId: account.id,
            scopes: { create: { scopeType: "BARANGAY", scopeValue: "CURRENT", createdByAccountId: account.id } },
          },
        },
      },
      select: { id: true },
    });
    await transaction.auditEvent.create({
      data: {
        actorAccountId: account.id,
        actorPersonId: person.id,
        officialAssignmentId: assignment.id,
        actingRoleCodes: [role.code],
        actingPositionCode: position.code,
        subjectPersonId: person.id,
        action: "INITIAL_ADMIN_BOOTSTRAPPED",
        targetType: "Account",
        targetId: account.id,
        reason: "One-time system initialization",
      },
    });
    return { accountId: account.id, personId: person.id, assignmentId: assignment.id };
  });
  process.stdout.write(`Initial administrator created: ${JSON.stringify(result)}\n`);
  process.stdout.write("Change the temporary password, enroll MFA, prepare two governance accounts, then complete the one-time governance transition.\n");
} finally {
  await prisma.$disconnect();
}
