import assert from "node:assert/strict";
import test from "node:test";
import { normalizeLoginIdentifier, normalizeName, sha256 } from "../src/shared/utils/normalization.js";

test("normalizes names for duplicate matching", () => {
  assert.equal(normalizeName(["  María ", "Dela", "Cruz-Santos"]), "maria dela cruz santos");
});

test("normalizes login identifiers without changing the stored display value", () => {
  assert.equal(normalizeLoginIdentifier(" Staff@Barangay.GOV.PH "), "staff@barangay.gov.ph");
});

test("creates a stable SHA-256 lookup hash", () => {
  assert.equal(sha256("example"), sha256("example"));
  assert.notEqual(sha256("example"), sha256("different"));
});
