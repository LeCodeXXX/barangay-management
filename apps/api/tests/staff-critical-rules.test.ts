import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import { AccessChangeService } from "../src/modules/access-control/access-change.service.js";
import { AccessControlService } from "../src/modules/access-control/access-control.service.js";
import type { AccessControlRepository } from "../src/modules/access-control/access-control.repository.js";
import { AccessLifecycleService } from "../src/modules/access-control/access-lifecycle.service.js";
import type { AuditService } from "../src/modules/audit/audit.service.js";
import { ResidentLifecycleService } from "../src/modules/people/resident-lifecycle.service.js";

const quietAudit = { record: async () => undefined } as unknown as AuditService;

test("an access-change requester cannot approve the same change", async () => {
  const transaction = {
    accessControlChangeRequest: {
      findUnique: async () => ({
        id: "change-1",
        type: "ROLE_PERMISSIONS_REPLACE",
        status: "PENDING",
        targetId: "49da755f-17c3-4118-b436-a25574bc0036",
        payload: {},
        reason: "Required permission update",
        requestedByAccountId: "account-1",
      }),
    },
  };
  const prisma = {
    $transaction: async (operation: (client: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as PrismaClient;
  const service = new AccessChangeService(prisma, quietAudit);
  await assert.rejects(
    () => service.approve("change-1", "account-1"),
    (error: unknown) => error instanceof Error && error.message.includes("cannot approve"),
  );
});

test("an actor cannot create an official assignment for their own account", async () => {
  const service = new AccessControlService({} as AccessControlRepository, quietAudit);
  const startsAt = new Date("2026-08-22T00:00:00Z");
  await assert.rejects(() => service.createAssignment({
    personId: "49da755f-17c3-4118-b436-a25574bc0036",
    accountId: "account-1",
    positionId: "5802ecb9-7cf3-4efd-aafc-f21d4123f221",
    startAt: startsAt,
    roles: [{
      roleId: "d80ce2ab-2763-4e9f-b66f-dd5898020f11",
      startsAt,
      scopes: [{ scopeType: "BARANGAY", scopeValue: "CURRENT" }],
    }],
  }, "account-1"), /own account/i);
});

test("an official assignment cannot be approved after the person becomes inactive", async () => {
  const repository = {
    findAssignment: async () => ({
      id: "assignment-1",
      status: "PENDING",
      createdByAccountId: "creator-1",
      accountId: "recipient-1",
      person: { status: "INACTIVE" },
    }),
  } as unknown as AccessControlRepository;
  const service = new AccessControlService(repository, quietAudit);

  await assert.rejects(
    () => service.approveAssignment("assignment-1", "reviewer-1"),
    /person record must remain active/i,
  );
});

test("the lifecycle sweep expires assignments and their active roles", async () => {
  const auditActions: string[] = [];
  const audit = { record: async (input: { action: string }) => { auditActions.push(input.action); } } as unknown as AuditService;
  const transaction = {
    officialAssignment: {
      findMany: async () => [{
        id: "assignment-1",
        personId: "person-1",
        status: "ACTIVE",
        endAt: new Date("2026-08-21T00:00:00Z"),
      }],
      updateMany: async () => ({ count: 1 }),
    },
    assignmentRole: {
      updateMany: async () => ({ count: 2 }),
      findMany: async () => [],
    },
  };
  const prisma = {
    $transaction: async (operation: (client: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as PrismaClient;
  const result = await new AccessLifecycleService(prisma, audit).expireDue(new Date("2026-08-22T00:00:00Z"));
  assert.deepEqual(result, { assignments: 1, roles: 2 });
  assert.deepEqual(auditActions, ["OFFICIAL_ASSIGNMENT_EXPIRED"]);
});

test("ending residency closes the period, address, household membership, and profile", async () => {
  const updates: string[] = [];
  const transaction = {
    residentProfile: {
      findUnique: async () => ({
        id: "profile-1",
        status: "ACTIVE",
        periods: [{ id: "period-1", startedAt: new Date("2020-01-01"), addressId: "address-1" }],
      }),
      update: async () => { updates.push("profile"); },
    },
    residencyPeriod: { update: async () => { updates.push("period"); } },
    personAddress: { updateMany: async () => { updates.push("address"); } },
    householdMember: { updateMany: async () => { updates.push("household"); } },
    person: { update: async () => { updates.push("person"); } },
  };
  const prisma = {
    $transaction: async (operation: (client: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as PrismaClient;
  const service = new ResidentLifecycleService(prisma, quietAudit);
  const result = await service.endResidency(
    "person-1",
    new Date("2026-08-01"),
    "MOVED_OUT",
    "Resident transferred residence",
    "staff-1",
  );
  assert.deepEqual(updates, ["period", "profile", "address", "household"]);
  assert.equal(result.status, "INACTIVE");
});
