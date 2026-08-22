import { isRecord, type ApiErrorBody } from "./errors";

export type ValidationResult<T> =
  | { valid: true; value: T }
  | { valid: false; body: ApiErrorBody };

export interface LoginInput {
  identifier: string;
  password: string;
  mfaCode?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export function validateLoginInput(value: unknown): ValidationResult<LoginInput> {
  if (!isRecord(value)) return invalid(["A JSON request body is required."]);

  const identifier = typeof value.identifier === "string" ? value.identifier.trim() : "";
  const password = typeof value.password === "string" ? value.password : "";
  const mfaCode = typeof value.mfaCode === "string" && value.mfaCode.trim()
    ? value.mfaCode.trim()
    : undefined;
  const issues: string[] = [];

  if (identifier.length < 3 || identifier.length > 320) {
    issues.push("The identifier must contain between 3 and 320 characters.");
  }
  if (password.length < 8 || password.length > 200) {
    issues.push("The password must contain between 8 and 200 characters.");
  }
  if (mfaCode && (mfaCode.length < 6 || mfaCode.length > 32)) {
    issues.push("The MFA or recovery code must contain between 6 and 32 characters.");
  }

  if (issues.length > 0) return invalid(issues);
  return { valid: true, value: { identifier, password, ...(mfaCode ? { mfaCode } : {}) } };
}

export function validateChangePasswordInput(value: unknown): ValidationResult<ChangePasswordInput> {
  if (!isRecord(value)) return invalid(["A JSON request body is required."]);

  const currentPassword = typeof value.currentPassword === "string" ? value.currentPassword : "";
  const newPassword = typeof value.newPassword === "string" ? value.newPassword : "";
  const issues: string[] = [];

  if (currentPassword.length < 8 || currentPassword.length > 200) {
    issues.push("The current password must contain between 8 and 200 characters.");
  }
  if (newPassword.length < 12 || newPassword.length > 200) {
    issues.push("The new password must contain between 12 and 200 characters.");
  }
  if (issues.length > 0) return invalid(issues);

  return { valid: true, value: { currentPassword, newPassword } };
}

function invalid(issues: string[]): ValidationResult<never> {
  return {
    valid: false,
    body: {
      error: {
        code: "VALIDATION_ERROR",
        message: "The request contains invalid data.",
        details: issues,
      },
    },
  };
}
