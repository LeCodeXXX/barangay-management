import { describe, expect, it } from "vitest";
import { validateChangePasswordInput, validateLoginInput } from "./validation";

describe("auth request validation", () => {
  it("normalizes a valid login without exposing extra input", () => {
    expect(validateLoginInput({
      identifier: "  staff@example.gov.ph ",
      password: "temporary-password",
      mfaCode: " 123456 ",
      ignored: "value",
    })).toEqual({
      valid: true,
      value: {
        identifier: "staff@example.gov.ph",
        password: "temporary-password",
        mfaCode: "123456",
      },
    });
  });

  it("rejects malformed login fields", () => {
    const result = validateLoginInput({ identifier: "x", password: "short" });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.body.error.code).toBe("VALIDATION_ERROR");
      expect(result.body.error.details).toHaveLength(2);
    }
  });

  it("enforces the API password lengths", () => {
    expect(validateChangePasswordInput({
      currentPassword: "old-pass",
      newPassword: "long-new-password",
    }).valid).toBe(true);
    expect(validateChangePasswordInput({
      currentPassword: "short",
      newPassword: "too-short",
    }).valid).toBe(false);
  });
});
