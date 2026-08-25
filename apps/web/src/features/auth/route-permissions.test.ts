import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "./permission-codes";
import { permissionsForStaffPath } from "./route-permissions";

describe("staff route permissions", () => {
  it("keeps first-time MFA enrollment reachable without an MFA-protected permission", () => {
    expect(permissionsForStaffPath("/security/mfa")).toBeUndefined();
  });

  it("still protects privileged staff pages", () => {
    expect(permissionsForStaffPath("/people/duplicates")).toEqual([PERMISSIONS.PEOPLE_MERGE]);
    expect(permissionsForStaffPath("/audit")).toEqual([PERMISSIONS.AUDIT_VIEW]);
  });
});
