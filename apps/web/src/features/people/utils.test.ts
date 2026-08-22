import { describe, expect, it } from "vitest";
import { formatAddress, formatDate, humanize, personDisplayName } from "./utils";

describe("people display utilities", () => {
  it("builds legal names while preserving unstructured names", () => {
    expect(personDisplayName({
      id: "1",
      legalFirstName: "Maria",
      legalMiddleName: "L.",
      legalLastName: "Santos",
      legalSuffix: null,
      unstructuredName: null,
    })).toBe("Maria L. Santos");
    expect(personDisplayName({
      id: "2",
      legalFirstName: null,
      legalLastName: null,
      unstructuredName: "Baby of Ana Cruz",
    })).toBe("Baby of Ana Cruz");
  });

  it("formats a compact barangay address", () => {
    expect(formatAddress({
      unitOrHouseNumber: "18",
      street: "Mabini Street",
      purok: "3",
      postalCode: "1000",
    })).toBe("18, Purok 3, Mabini Street, 1000");
  });

  it("uses Manila time and readable status text", () => {
    expect(formatDate("2026-08-21T16:00:00.000Z")).toContain("Aug 22, 2026");
    expect(humanize("UNDER_REVIEW")).toBe("Under Review");
  });
});
