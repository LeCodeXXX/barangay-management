import type {
  ApiErrorPayload,
  AuthState,
  AuthenticatedState,
  ChangePasswordInput,
  LoginCredentials,
  MfaEnrollmentSetup,
  MfaRecoveryCodes,
} from "./types";

export class AuthApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AuthApiError";
  }
}

let statusRequest: Promise<AuthState> | null = null;
let refreshRequest: Promise<AuthenticatedState> | null = null;

export function getSessionStatus(): Promise<AuthState> {
  if (statusRequest) return statusRequest;
  statusRequest = requestAuthState("/api/session/status", { method: "POST" })
    .finally(() => {
      statusRequest = null;
    });
  return statusRequest;
}

export async function loginSession(credentials: LoginCredentials): Promise<AuthenticatedState> {
  if (statusRequest) await statusRequest.catch(() => undefined);
  return requestAuthenticatedState("/api/session/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export function refreshSession(): Promise<AuthenticatedState> {
  if (refreshRequest) return refreshRequest;
  refreshRequest = requestAuthenticatedState("/api/session/refresh", { method: "POST" })
    .finally(() => {
      refreshRequest = null;
    });
  return refreshRequest;
}

export async function logoutSession(): Promise<void> {
  await request<void>("/api/session/logout", { method: "POST" });
}

export async function changePassword(input: ChangePasswordInput): Promise<void> {
  await request<void>("/api/session/change-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function beginMfaEnrollment(currentPassword: string): Promise<MfaEnrollmentSetup> {
  return request<MfaEnrollmentSetup>("/api/backend/auth/mfa/enrollment", {
    method: "POST",
    body: JSON.stringify({ currentPassword }),
  }, isMfaEnrollmentSetup);
}

export function confirmMfaEnrollment(code: string): Promise<MfaRecoveryCodes> {
  return request<MfaRecoveryCodes>("/api/backend/auth/mfa/enrollment/confirm", {
    method: "POST",
    body: JSON.stringify({ code }),
  }, isMfaRecoveryCodes);
}

export async function disableMfaEnrollment(currentPassword: string, code: string): Promise<void> {
  await request<void>("/api/backend/auth/mfa/enrollment", {
    method: "DELETE",
    body: JSON.stringify({ currentPassword, code }),
  });
}

async function requestAuthenticatedState(url: string, init: RequestInit): Promise<AuthenticatedState> {
  const state = await request<AuthState>(url, init, isAuthState);
  if (state.status !== "authenticated") {
    throw new AuthApiError(502, "INVALID_SESSION_RESPONSE", "The session response was invalid.");
  }
  return state as AuthenticatedState;
}

async function requestAuthState(url: string, init: RequestInit): Promise<AuthState> {
  return request<AuthState>(url, init, isAuthState);
}

async function request<T>(
  url: string,
  init: RequestInit,
  validate?: (value: unknown) => value is T,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new AuthApiError(
      0,
      "NETWORK_ERROR",
      "The service could not be reached. Check your connection and try again.",
    );
  }

  if (!response.ok) throw await toAuthApiError(response);
  if (response.status === 204) return undefined as T;

  const value: unknown = await response.json().catch(() => null);
  if (validate && !validate(value)) {
    throw new AuthApiError(502, "INVALID_RESPONSE", "The service returned an invalid response.");
  }
  return value as T;
}

async function toAuthApiError(response: Response): Promise<AuthApiError> {
  const value: unknown = await response.json().catch(() => null);
  if (isApiErrorPayload(value)) {
    return new AuthApiError(
      response.status,
      value.error.code,
      value.error.message,
      value.error.details,
    );
  }
  return new AuthApiError(response.status, "REQUEST_FAILED", "The request could not be completed.");
}

function isAuthState(value: unknown): value is AuthState {
  if (!isRecord(value)) return false;
  return (value.status === "authenticated" || value.status === "unauthenticated")
    && typeof value.mustChangePassword === "boolean"
    && typeof value.mfaVerified === "boolean";
}

function isMfaEnrollmentSetup(value: unknown): value is MfaEnrollmentSetup {
  return isRecord(value) && typeof value.secret === "string" && typeof value.otpauthUri === "string";
}

function isMfaRecoveryCodes(value: unknown): value is MfaRecoveryCodes {
  return isRecord(value)
    && Array.isArray(value.recoveryCodes)
    && value.recoveryCodes.every((code) => typeof code === "string");
}

function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  return isRecord(value)
    && isRecord(value.error)
    && typeof value.error.code === "string"
    && typeof value.error.message === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
