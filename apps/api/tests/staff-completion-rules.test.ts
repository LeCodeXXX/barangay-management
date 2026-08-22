import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import { AccessRefinementService } from "../src/modules/access-control/access-refinement.service.js";
import { validateRoleScopes } from "../src/modules/access-control/access-change.helpers.js";
import { assertNoRoleConflicts } from "../src/modules/access-control/role-conflict.rules.js";
import type { AuditService } from "../src/modules/audit/audit.service.js";
import { AccountAdminService } from "../src/modules/identity/account-admin.service.js";
import { IdentityVerificationService } from "../src/modules/identity/identity-verification.service.js";
import { maskContact, normalizeContact } from "../src/modules/people/contact.service.js";
import { createResidentUpdateSchema } from "../src/modules/people/resident-update.schemas.js";
import { decryptField, encryptField } from "../src/shared/security/field-encryption.js";
import { isDateOnlyExpired } from "../src/shared/utils/date-only.js";

const quietAudit = { record: async () => undefined } as unknown as AuditService;
const personId = "49da755f-17c3-4118-b436-a25574bc0036";

test("staff resident updates reject citizen APP intake and empty corrections", () => {
  const base = {
    personId,
    reason: "Correcting the reviewed civil information",
    requestedChanges: { person: { civilStatus: "Married" } },
  };
  assert.equal(createResidentUpdateSchema.safeParse({ ...base, submissionChannel: "WALK_IN" }).success, true);
  assert.equal(createResidentUpdateSchema.safeParse({ ...base, submissionChannel: "APP" }).success, false);
  assert.equal(createResidentUpdateSchema.safeParse({
    ...base,
    submissionChannel: "STAFF_ASSISTED",
    requestedChanges: {},
  }).success, false);
});

test("contact protection encrypts values and exposes only a useful mask", () => {
  const key = "staff-contact-test-key-that-is-long-enough";
  const context = "person-contact:contact-1";
  const ciphertext = encryptField("resident@example.com", key, context);
  assert.equal(decryptField(ciphertext, key, context), "resident@example.com");
  assert.equal(maskContact("EMAIL", "resident@example.com"), "r***@example.com");
  assert.equal(normalizeContact("MOBILE", "+63 917-123-4567"), "+639171234567");
  assert.throws(() => decryptField(ciphertext, key, "person-contact:contact-2"));
});

test("date-only evidence remains valid through its stated expiry date", () => {
  const today = new Date("2026-08-22T00:00:00.000Z");
  assert.equal(isDateOnlyExpired(today, new Date("2026-08-22T10:00:00.000Z")), false);
  assert.equal(isDateOnlyExpired(new Date("2026-08-21T00:00:00.000Z"), new Date("2026-08-22T10:00:00.000Z")), true);
});

test("a scope may inherit its role end but cannot extend beyond it", () => {
  const roleStart = new Date("2026-01-01T00:00:00.000Z");
  const roleEnd = new Date("2027-01-01T00:00:00.000Z");
  assert.doesNotThrow(() => validateRoleScopes([
    { scopeType: "BARANGAY", scopeValue: "CURRENT" },
  ], roleStart, roleEnd));
  assert.throws(() => validateRoleScopes([
    { scopeType: "BARANGAY", scopeValue: "CURRENT", endsAt: new Date("2027-02-01T00:00:00.000Z") },
  ], roleStart, roleEnd));
});

test("an incompatible role pair is rejected before an assignment is written", async () => {
  const database = {
    roleConflictPolicy: {
      findMany: async () => [{
        firstRoleId: "role-a",
        secondRoleId: "role-b",
        mode: "SAME_ASSIGNMENT",
        description: "Requester and approver must remain separate",
        firstRole: { code: "REQUESTER" },
        secondRole: { code: "APPROVER" },
      }],
    },
    assignmentRole: { findMany: async () => [] },
  } as unknown as PrismaClient;
  await assert.rejects(
    () => assertNoRoleConflicts(database, "account-1", undefined, [
      { roleId: "role-a", startsAt: new Date("2026-01-01") },
      { roleId: "role-b", startsAt: new Date("2026-01-01") },
    ]),
    (error: unknown) => (error as { code?: string }).code === "INCOMPATIBLE_ROLES",
  );
});

test("identity approval requires active non-expired evidence", async () => {
  const transaction = {
    identityVerification: {
      findUnique: async () => ({
        id: "verification-1",
        personId,
        accountId: null,
        status: "UNDER_REVIEW",
        evidence: [],
      }),
    },
  };
  const prisma = {
    $transaction: async (operation: (client: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as PrismaClient;
  const service = new IdentityVerificationService(prisma, quietAudit);
  await assert.rejects(
    () => service.decide("verification-1", { approved: true, reasonCode: "MATCHED" }, "reviewer-1"),
    /evidence is required/i,
  );
});

test("account administrators cannot disable their own account", async () => {
  const service = new AccountAdminService({} as PrismaClient, quietAudit);
  await assert.rejects(
    () => service.changeStatus("account-1", "DISABLED", "Potential compromise under review", "account-1"),
    (error: unknown) => (error as { code?: string }).code === "SELF_ADMINISTRATION_DENIED",
  );
});

test("only the original requester can cancel a pending access change", async () => {
  const prisma = {
    accessControlChangeRequest: {
      findUnique: async () => ({ id: "request-1", status: "PENDING", requestedByAccountId: "requester-1" }),
    },
  } as unknown as PrismaClient;
  const service = new AccessRefinementService(prisma, quietAudit);
  await assert.rejects(
    () => service.cancelRequest("request-1", "No longer required", "different-account"),
    /only the requester/i,
  );
});
