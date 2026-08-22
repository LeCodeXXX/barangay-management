import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import {
  BootstrapGovernanceService,
  GOVERNANCE_ROLE_DEFINITIONS,
  type CompleteBootstrapGovernanceInput,
} from "../src/modules/access-control/bootstrap-governance.service.js";
import { PERMISSIONS } from "../src/modules/access-control/permissions.js";
import type { AuditService } from "../src/modules/audit/audit.service.js";

const input: CompleteBootstrapGovernanceInput = {
  accessAdministrator: {
    accountId: "administrator-account",
    positionId: "administrator-position",
    sourceOfAuthority: "Barangay appointment resolution 2026-01",
  },
  accessApprover: {
    accountId: "approver-account",
    positionId: "approver-position",
    sourceOfAuthority: "Barangay appointment resolution 2026-02",
  },
  reason: "Establish independent access-control governance",
};

test("bootstrap governance roles separate requesting from approval", () => {
  const administrator = GOVERNANCE_ROLE_DEFINITIONS.find((role) => role.code === "RBAC_ADMINISTRATOR")!;
  const approver = GOVERNANCE_ROLE_DEFINITIONS.find((role) => role.code === "ACCESS_CONTROL_APPROVER")!;
  const administratorPermissions: readonly string[] = administrator.permissions;
  const approverPermissions: readonly string[] = approver.permissions;
  assert.ok(administratorPermissions.includes(PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES));
  assert.ok(!administratorPermissions.includes(PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES));
  assert.ok(approverPermissions.includes(PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES));
  assert.ok(!approverPermissions.includes(PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES));
});

test("bootstrap governance requires two different permanent participants", async () => {
  const service = new BootstrapGovernanceService({} as PrismaClient, quietAudit());
  await assert.rejects(
    () => service.complete({
      ...input,
      accessApprover: { ...input.accessApprover, accountId: input.accessAdministrator.accountId },
    }, "bootstrap-account"),
    (error: unknown) => hasErrorCode(error, "SEPARATE_GOVERNANCE_ACTORS_REQUIRED"),
  );
});

test("only the original active bootstrap administrator can complete governance", async () => {
  const transaction = { officialAssignment: { findFirst: async () => null } };
  const prisma = {
    $transaction: async (operation: (client: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as PrismaClient;
  const service = new BootstrapGovernanceService(prisma, quietAudit());
  await assert.rejects(
    () => service.complete(input, "not-bootstrap-account"),
    (error: unknown) => hasErrorCode(error, "PERMISSION_DENIED"),
  );
});

test("successful governance completion atomically creates replacements and retires bootstrap authority", async () => {
  const transitionInput = {
    ...input,
    accessAdministrator: { ...input.accessAdministrator, accountId: "bootstrap-account" },
  };
  const fixture = governanceTransaction(1, "bootstrap-account");
  const prisma = {
    $transaction: async (operation: (client: typeof fixture.transaction) => Promise<unknown>) => operation(fixture.transaction),
  } as unknown as PrismaClient;
  const auditActions: string[] = [];
  const service = new BootstrapGovernanceService(prisma, quietAudit(auditActions));

  const result = await service.complete(transitionInput, "bootstrap-account");

  assert.deepEqual(fixture.createdAssignments.map((assignment) => assignment.accountId), [
    "bootstrap-account",
    "approver-account",
  ]);
  assert.deepEqual(fixture.createdAssignments[0]?.roleIds, [
    "role-RBAC_ADMINISTRATOR",
    "role-STAFF_IDENTITY_ADMINISTRATOR",
  ]);
  assert.deepEqual(fixture.createdAssignments[1]?.roleIds, ["role-ACCESS_CONTROL_APPROVER"]);
  assert.deepEqual(fixture.upsertedRoleCodes, [
    "RBAC_ADMINISTRATOR",
    "STAFF_IDENTITY_ADMINISTRATOR",
    "ACCESS_CONTROL_APPROVER",
  ]);
  assert.equal(fixture.bootstrapAccountSecured, true);
  assert.equal(fixture.bootstrapAccountStatusChanged, false);
  assert.equal(fixture.bootstrapRoleDisabled, true);
  assert.equal(fixture.bootstrapSessionsRevoked, true);
  assert.equal(result.bootstrap.accountStatus, "ACTIVE");
  assert.equal(result.bootstrap.assignmentStatus, "ENDED");
  assert.equal(result.bootstrap.authorityRetired, true);
  assert.deepEqual(auditActions, ["BOOTSTRAP_GOVERNANCE_COMPLETED"]);
});

test("a lost retirement claim prevents replacement creation and bootstrap session cutoff", async () => {
  const fixture = governanceTransaction(0);
  const prisma = {
    $transaction: async (operation: (client: typeof fixture.transaction) => Promise<unknown>) => operation(fixture.transaction),
  } as unknown as PrismaClient;
  const service = new BootstrapGovernanceService(prisma, quietAudit());

  await assert.rejects(
    () => service.complete(input, "bootstrap-account"),
    (error: unknown) => hasErrorCode(error, "BOOTSTRAP_GOVERNANCE_ALREADY_COMPLETED"),
  );
  assert.equal(fixture.createdAssignments.length, 0);
  assert.equal(fixture.bootstrapAccountSecured, false);
});

function governanceTransaction(retirementCount: number, administratorAccountId = "administrator-account") {
  const createdAssignments: Array<{ accountId: string; roleIds: string[] }> = [];
  const upsertedRoleCodes: string[] = [];
  let bootstrapAccountSecured = false;
  let bootstrapAccountStatusChanged = false;
  let bootstrapRoleDisabled = false;
  let bootstrapSessionsRevoked = false;
  const permissionCodes = [...new Set(GOVERNANCE_ROLE_DEFINITIONS.flatMap((role) => role.permissions))];

  const transaction = {
    officialAssignment: {
      findFirst: async () => ({
        id: "bootstrap-assignment",
        personId: "bootstrap-person",
        roles: [{ roleId: "bootstrap-role" }],
      }),
      findMany: async () => [],
      updateMany: async () => ({ count: retirementCount }),
      create: async (args: {
        data: { accountId: string; roles: { create: Array<{ roleId: string }> } };
      }) => {
        createdAssignments.push({
          accountId: args.data.accountId,
          roleIds: args.data.roles.create.map((role) => role.roleId),
        });
        return { id: `assignment-${createdAssignments.length}` };
      },
    },
    account: {
      findMany: async () => [
        readyAccount(administratorAccountId, "administrator-person"),
        readyAccount("approver-account", "approver-person"),
      ],
      update: async (args: { data: { status?: string } }) => {
        bootstrapAccountSecured = true;
        bootstrapAccountStatusChanged = args.data.status !== undefined;
        return { id: "bootstrap-account" };
      },
    },
    position: {
      findMany: async () => [{ id: "administrator-position" }, { id: "approver-position" }],
    },
    permission: {
      findMany: async () => permissionCodes.map((code) => ({ id: `permission-${code}`, code })),
    },
    role: {
      findMany: async () => [],
      upsert: async (args: { where: { code: string } }) => {
        upsertedRoleCodes.push(args.where.code);
        return { id: `role-${args.where.code}` };
      },
      update: async () => {
        bootstrapRoleDisabled = true;
        return { id: "bootstrap-role" };
      },
    },
    rolePermission: {
      deleteMany: async () => ({ count: 0 }),
      createMany: async () => ({ count: 1 }),
    },
    assignmentRole: { updateMany: async () => ({ count: 1 }) },
    positionDefaultRole: { deleteMany: async () => ({ count: 1 }) },
    authSession: {
      updateMany: async () => {
        bootstrapSessionsRevoked = true;
        return { count: 1 };
      },
    },
  };
  return {
    transaction,
    createdAssignments,
    upsertedRoleCodes,
    get bootstrapAccountSecured() { return bootstrapAccountSecured; },
    get bootstrapAccountStatusChanged() { return bootstrapAccountStatusChanged; },
    get bootstrapRoleDisabled() { return bootstrapRoleDisabled; },
    get bootstrapSessionsRevoked() { return bootstrapSessionsRevoked; },
  };
}

function readyAccount(id: string, personId: string) {
  return {
    id,
    status: "ACTIVE",
    identityStatus: "VERIFIED",
    mustChangePassword: false,
    mfaStatus: "ENROLLED",
    personLinks: [{
      personId,
      person: { status: "ACTIVE", mergedIntoPersonId: null },
    }],
  };
}

function quietAudit(actions: string[] = []): AuditService {
  return {
    record: async (event: { action: string }) => { actions.push(event.action); },
  } as unknown as AuditService;
}

function hasErrorCode(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}
