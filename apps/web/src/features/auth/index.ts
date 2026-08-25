"use client";

export { AuthProvider, useAuth } from "./auth-provider";
export { RequireAuth } from "./require-auth";
export { PERMISSIONS, ACCESS_CONTROL_PAGE_PERMISSIONS, ACCESS_CONTROL_PERMISSIONS } from "./permission-codes";
export type { PermissionCode } from "./permission-codes";
export { PermissionGate, PermissionProvider, usePermissions } from "./permission-provider";
export { permissionsForStaffPath } from "./route-permissions";
export { LoginForm } from "./components/login-form";
export { ChangePasswordForm } from "./components/change-password-form";
export { MfaEnrollment } from "./components/mfa-enrollment";
export {
  AuthApiError,
  beginMfaEnrollment,
  confirmMfaEnrollment,
  disableMfaEnrollment,
} from "./auth-api";
export type {
  ApiErrorPayload,
  AuthenticatedState,
  AuthState,
  AuthStatus,
  ChangePasswordInput,
  LoginCredentials,
  MfaEnrollmentSetup,
  MfaRecoveryCodes,
} from "./types";
