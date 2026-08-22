export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "unavailable";

export interface AuthState {
  status: AuthStatus;
  mustChangePassword: boolean;
  mfaVerified: boolean;
  error?: string;
}

export interface AuthenticatedState extends AuthState {
  status: "authenticated";
}

export interface LoginCredentials {
  identifier: string;
  password: string;
  mfaCode?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface MfaEnrollmentSetup {
  secret: string;
  otpauthUri: string;
}

export interface MfaRecoveryCodes {
  recoveryCodes: string[];
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
