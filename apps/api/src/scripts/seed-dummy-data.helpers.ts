/**
 * seed-dummy-data.helpers.ts
 *
 * Environment guards, prerequisite checks, and field-level helpers
 * for the development dummy seed script.
 *
 * No database writes happen in this file.
 */

import type { PrismaClient } from "@prisma/client";
import { encryptField } from "../shared/security/field-encryption.js";
import { sha256 } from "../shared/utils/normalization.js";
import { maskContact, normalizeContact } from "../modules/people/contact.service.js";

// ---------------------------------------------------------------------------
// Environment guard
// ---------------------------------------------------------------------------

export interface SeedEnv {
  dummyPassword: string;
  encryptionKey: string;
}

/**
 * Validates all required environment variables.
 * Throws with a clear, operator-friendly message on the first failure.
 * Never prints the password or encryption key.
 */
export function checkEnvironmentGuards(): SeedEnv {
  const nodeEnv = process.env["NODE_ENV"];
  if (nodeEnv === "production") {
    throw new Error(
      "seed:dummy is a development-only script. NODE_ENV must not be 'production'.",
    );
  }

  if (process.env["ALLOW_DUMMY_SEED"] !== "true") {
    throw new Error(
      "Set ALLOW_DUMMY_SEED=true to authorize this development-only seed.",
    );
  }

  const dummyPassword = process.env["DUMMY_ACCOUNT_PASSWORD"];
  if (!dummyPassword) {
    throw new Error(
      "DUMMY_ACCOUNT_PASSWORD must be set. It is used to hash dummy account passwords.",
    );
  }
  if (dummyPassword.length < 12) {
    throw new Error("DUMMY_ACCOUNT_PASSWORD must be at least 12 characters.");
  }

  const encryptionKey = process.env["PEOPLE_DATA_ENCRYPTION_KEY"];
  if (!encryptionKey) {
    throw new Error(
      "PEOPLE_DATA_ENCRYPTION_KEY must be set. It is required to encrypt dummy person contacts.",
    );
  }

  return { dummyPassword, encryptionKey };
}

// ---------------------------------------------------------------------------
// Prerequisite checks (DB reads only — no writes)
// ---------------------------------------------------------------------------

export interface Prerequisites {
  bootstrapAccountId: string;
  classificationIds: {
    SENIOR_CITIZEN: string;
    PWD: string;
    SOLO_PARENT: string;
  };
  permissionIds: Map<string, string>;
}

const REQUIRED_PERMISSIONS = [
  "PEOPLE_RECORD_SEARCH_BASIC",
  "PEOPLE_RECORD_VIEW_SENSITIVE",
  "PEOPLE_RECORD_CREATE",
  "PEOPLE_RECORD_UPDATE",
  "PEOPLE_CONTACT_MANAGE",
  "RESIDENT_UPDATE_REQUEST_CREATE",
  "RESIDENT_UPDATE_REQUEST_REVIEW",
  "RESIDENT_LIFECYCLE_MANAGE",
  "RESIDENT_REGISTRATION_CREATE_FOR_PERSON",
  "RESIDENT_REGISTRATION_REVIEW",
  "RESIDENCY_ASSESSMENT_REVIEW",
  "CLASSIFICATION_ASSIGN",
  "CLASSIFICATION_VERIFY",
  "HOUSEHOLD_MANAGE",
] as const;

const REQUIRED_CLASSIFICATION_CODES = ["SENIOR_CITIZEN", "PWD", "SOLO_PARENT"] as const;

export async function checkPrerequisites(prisma: PrismaClient): Promise<Prerequisites> {
  // 1. Bootstrap administrator account must exist
  const bootstrapAssignment = await prisma.officialAssignment.findFirst({
    where: {
      roles: {
        some: {
          role: { code: "BOOTSTRAP_ADMINISTRATOR" },
        },
      },
      status: { in: ["ACTIVE", "ENDED"] },
    },
    select: { accountId: true },
  });

  const bootstrapAccountId = bootstrapAssignment?.accountId;
  if (!bootstrapAccountId) {
    throw new Error(
      "Bootstrap administrator account not found.\n" +
      "Run: npm run bootstrap:admin",
    );
  }

  // 2. Permissions must be synchronized
  const permissions = await prisma.permission.findMany({
    where: { code: { in: [...REQUIRED_PERMISSIONS] }, active: true },
    select: { id: true, code: true },
  });

  const permissionIds = new Map(permissions.map((p) => [p.code, p.id]));
  const missingPermissions = REQUIRED_PERMISSIONS.filter((code) => !permissionIds.has(code));
  if (missingPermissions.length > 0) {
    throw new Error(
      `Missing permissions: ${missingPermissions.join(", ")}.\n` +
      "Run: npm run permissions:sync",
    );
  }

  // 3. Classification definitions must be synchronized
  const classifications = await prisma.classificationDefinition.findMany({
    where: { code: { in: [...REQUIRED_CLASSIFICATION_CODES] }, active: true },
    select: { id: true, code: true },
  });

  const classificationMap = new Map(classifications.map((c) => [c.code, c.id]));
  const missingClassifications = REQUIRED_CLASSIFICATION_CODES.filter(
    (code) => !classificationMap.has(code),
  );
  if (missingClassifications.length > 0) {
    throw new Error(
      `Missing classification definitions: ${missingClassifications.join(", ")}.\n` +
      "Run: npm run classifications:sync",
    );
  }

  return {
    bootstrapAccountId,
    classificationIds: {
      SENIOR_CITIZEN: classificationMap.get("SENIOR_CITIZEN")!,
      PWD: classificationMap.get("PWD")!,
      SOLO_PARENT: classificationMap.get("SOLO_PARENT")!,
    },
    permissionIds,
  };
}

// ---------------------------------------------------------------------------
// Contact encryption helpers
// ---------------------------------------------------------------------------

export interface EncryptedContact {
  valueCiphertext: string;
  maskedValue: string;
  normalizedValueHash: string;
}

/**
 * Encrypts a contact value using AES-256-GCM with the required per-record
 * authenticated context "person-contact:{contactId}".
 * The plaintext is never stored or logged.
 */
export function buildEncryptedEmailContact(
  contactId: string,
  emailValue: string,
  encryptionKey: string,
): EncryptedContact {
  const context = `person-contact:${contactId}`;
  const normalizedValue = normalizeContact("EMAIL", emailValue);
  return {
    valueCiphertext: encryptField(emailValue.trim(), encryptionKey, context),
    maskedValue: maskContact("EMAIL", emailValue),
    normalizedValueHash: sha256(normalizedValue),
  };
}
