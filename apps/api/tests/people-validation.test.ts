import assert from "node:assert/strict";
import test from "node:test";
import {
  createPersonSchema,
  createRegistrationSchema,
  endResidencySchema,
  mergePeopleSchema,
  reactivateResidencySchema,
} from "../src/modules/people/people.schemas.js";

const address = {
  purok: "Purok 4",
  barangayPsgcCode: "0123456789",
  cityMunicipalityPsgcCode: "0123456000",
  provincePsgcCode: "0123400000",
  regionPsgcCode: "0100000000",
};

test("allows a minimal external person with an unstructured name", () => {
  assert.equal(createPersonSchema.safeParse({ unstructuredName: "Unknown visitor" }).success, true);
});

test("requires a usable person name", () => {
  assert.equal(createPersonSchema.safeParse({ legalFirstName: "Maria" }).success, false);
});

test("staff registration rejects an APP channel to prevent impersonation", () => {
  const result = createRegistrationSchema.safeParse({
    applicantPersonId: "49da755f-17c3-4118-b436-a25574bc0036",
    proposedAddress: address,
    residentSince: "2025-01-01",
    submissionChannel: "APP",
  });
  assert.equal(result.success, false);
});

test("walk-in registration requires household and relationship together", () => {
  const result = createRegistrationSchema.safeParse({
    applicantPersonId: "49da755f-17c3-4118-b436-a25574bc0036",
    proposedAddress: address,
    proposedHouseholdId: "5802ecb9-7cf3-4efd-aafc-f21d4123f221",
    residentSince: "2025-01-01",
    submissionChannel: "WALK_IN",
  });
  assert.equal(result.success, false);
});

test("residency lifecycle input requires a valid end reason and verified return address", () => {
  assert.equal(endResidencySchema.safeParse({ endedAt: "2026-01-01", endReason: "MOVED_OUT" }).success, true);
  assert.equal(reactivateResidencySchema.safeParse({ startedAt: "2026-01-01", address }).success, true);
  assert.equal(reactivateResidencySchema.safeParse({ startedAt: "2026-01-01", address: { purok: "P4" } }).success, false);
});

test("merge execution requires proof that both reviewed records are unchanged", () => {
  const result = mergePeopleSchema.safeParse({
    sourcePersonId: "49da755f-17c3-4118-b436-a25574bc0036",
    targetPersonId: "5802ecb9-7cf3-4efd-aafc-f21d4123f221",
    reason: "Confirmed duplicate after reviewing identity evidence",
  });
  assert.equal(result.success, false);
});
