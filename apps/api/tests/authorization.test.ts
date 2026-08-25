import assert from "node:assert/strict";
import test from "node:test";
import type { ScopeType } from "@prisma/client";
import {
  AuthorizationService,
  scopeMatches,
  type ActiveAssignments,
  type AuthorizationAssignmentSource,
} from "../src/modules/access-control/authorization.service.js";

function source(assignments: ActiveAssignments): AuthorizationAssignmentSource {
  return { findActiveAssignments: async () => assignments };
}

function assignment(overrides: ActiveAssignments[number]["overrides"] = []): ActiveAssignments[number] {
  return {
    id: "a1",
    position: { code: "BARANGAY_SECRETARY" },
    roles: [
      {
        role: {
          code: "PEOPLE_MANAGER",
          active: true,
          requiresMfa: false,
          permissions: [
            { effect: "ALLOW", permission: { code: "PEOPLE_RECORD_UPDATE", riskLevel: "HIGH" } },
            { effect: "ALLOW", permission: { code: "PEOPLE_RECORD_SEARCH_BASIC", riskLevel: "MEDIUM" } },
          ],
        },
        scopes: [{ scopeType: "BARANGAY", scopeValue: "CURRENT", startsAt: null, endsAt: null }],
      },
      {
        role: {
          code: "DOCUMENT_PROCESSOR",
          active: true,
          requiresMfa: false,
          permissions: [{ effect: "ALLOW", permission: { code: "DOCUMENT_REQUEST_PROCESS", riskLevel: "MEDIUM" } }],
        },
        scopes: [{ scopeType: "PUROK", scopeValue: "PUROK_4", startsAt: null, endsAt: null }],
      },
    ],
    overrides,
  };
}

test("unions permissions from multiple active assignment roles", async () => {
  const service = new AuthorizationService(source([assignment()]));
  const people = await service.evaluate("account", "PEOPLE_RECORD_UPDATE", { type: "BARANGAY", value: "CURRENT" }, true);
  const documents = await service.evaluate("account", "DOCUMENT_REQUEST_PROCESS", { type: "PUROK", value: "PUROK_4" });
  assert.equal(people.allowed, true);
  assert.equal(documents.allowed, true);
  assert.deepEqual(documents.roleCodes, ["DOCUMENT_PROCESSOR"]);
});

test("high-risk permissions require a fresh MFA-backed session", async () => {
  const service = new AuthorizationService(source([assignment()]));
  const result = await service.evaluate("account", "PEOPLE_RECORD_UPDATE", { type: "BARANGAY", value: "CURRENT" });
  assert.equal(result.allowed, false);
  assert.equal(result.mfaRequired, true);
});

test("lists scoped permissions for UI visibility without treating stale MFA as missing authority", async () => {
  const service = new AuthorizationService(source([assignment()]));
  const codes = await service.listAvailablePermissionCodes("account");
  assert.deepEqual(codes, ["PEOPLE_RECORD_SEARCH_BASIC", "PEOPLE_RECORD_UPDATE"]);
});

test("omits explicitly denied permissions from the UI permission summary", async () => {
  const service = new AuthorizationService(source([assignment([{
    effect: "DENY",
    scopeType: "BARANGAY",
    scopeValue: "CURRENT",
    permission: { code: "PEOPLE_RECORD_UPDATE", riskLevel: "HIGH" },
  }])]));
  const codes = await service.listAvailablePermissionCodes("account");
  assert.deepEqual(codes, ["PEOPLE_RECORD_SEARCH_BASIC"]);
});

test("an explicit deny override wins over role grants", async () => {
  const service = new AuthorizationService(source([assignment([{
    effect: "DENY",
    scopeType: "BARANGAY",
    scopeValue: "CURRENT",
    permission: { code: "PEOPLE_RECORD_UPDATE", riskLevel: "HIGH" },
  }])]));
  const result = await service.evaluate("account", "PEOPLE_RECORD_UPDATE", { type: "BARANGAY", value: "CURRENT" }, true);
  assert.equal(result.allowed, false);
  assert.equal(result.mfaRequired, false);
});

test("role scopes prevent permissions outside the assigned resource", async () => {
  const service = new AuthorizationService(source([assignment()]));
  const result = await service.evaluate("account", "DOCUMENT_REQUEST_PROCESS", { type: "PUROK", value: "PUROK_5" });
  assert.equal(result.allowed, false);
});

test("explicit barangay scope covers resources while missing scope grants nothing", () => {
  assert.equal(scopeMatches("BARANGAY", "CURRENT", { type: "PROGRAM", value: "P1" }), true);
  assert.equal(scopeMatches("BARANGAY", "OTHER", { type: "PROGRAM", value: "P1" }), false);
});

test("scope matcher requires exact type and value outside barangay-wide scope", () => {
  const type: ScopeType = "PUROK";
  assert.equal(scopeMatches(type, "P4", { type: "PUROK", value: "P4" }), true);
  assert.equal(scopeMatches(type, "P4", { type: "PUROK", value: "P5" }), false);
});
