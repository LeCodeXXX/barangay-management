import type { NextRequest } from "next/server";
import { requestBackend, type BackendRequestOptions } from "./backend";
import {
  readAccessToken,
  readPasswordChangeRequired,
  readRefreshToken,
  type SessionCookies,
} from "./cookies";
import type { ApiErrorBody } from "./errors";
import { isApiErrorBody } from "./errors";
import { exchangeRefresh } from "./session-exchange";

export interface AuthenticatedRequestSuccess {
  ok: true;
  response: Response;
  clearSession: boolean;
  refreshedSession?: SessionCookies;
}

export interface AuthenticatedRequestFailure {
  ok: false;
  status: number;
  body: ApiErrorBody;
  clearSession: boolean;
}

export type AuthenticatedRequestResult = AuthenticatedRequestSuccess | AuthenticatedRequestFailure;

interface AuthenticatedRequestOptions extends Omit<BackendRequestOptions, "accessToken" | "refreshToken" | "request"> {
  request: NextRequest;
}

export async function authenticatedBackendRequest(
  path: string,
  options: AuthenticatedRequestOptions,
): Promise<AuthenticatedRequestResult> {
  let accessToken = readAccessToken(options.request);
  const refreshToken = readRefreshToken(options.request);
  let refreshedSession: SessionCookies | undefined;
  let hasRefreshed = false;

  if (!accessToken) {
    const refreshed = await refreshForRequest(options.request, refreshToken);
    if (!refreshed.ok) return refreshed;
    accessToken = refreshed.session.accessToken;
    refreshedSession = refreshed.session;
    hasRefreshed = true;
  }

  let response = await safelyRequest(path, options, accessToken);
  if (!response) return serviceUnavailable();

  if (await isSessionAuthenticationFailure(response) && !hasRefreshed && refreshToken) {
    await response.body?.cancel();
    const refreshed = await refreshForRequest(options.request, refreshToken);
    if (!refreshed.ok) return refreshed;
    accessToken = refreshed.session.accessToken;
    refreshedSession = refreshed.session;
    response = await safelyRequest(path, options, accessToken);
    if (!response) return serviceUnavailable();
  }

  return {
    ok: true,
    response,
    clearSession: await isSessionAuthenticationFailure(response),
    ...(refreshedSession ? { refreshedSession } : {}),
  };
}

async function safelyRequest(
  path: string,
  options: AuthenticatedRequestOptions,
  accessToken: string,
): Promise<Response | null> {
  try {
    return await requestBackend(path, {
      method: options.method,
      headers: options.headers,
      body: options.body,
      search: options.search,
      accessToken,
      request: options.request,
    });
  } catch {
    return null;
  }
}

async function refreshForRequest(
  request: NextRequest,
  refreshToken: string | undefined,
): Promise<{ ok: true; session: SessionCookies } | AuthenticatedRequestFailure> {
  if (!refreshToken) return authenticationRequired();

  const exchange = await exchangeRefresh(refreshToken, request);
  if (!exchange.ok) {
    return {
      ok: false,
      status: exchange.status,
      body: exchange.body,
      clearSession: exchange.status === 401,
    };
  }

  return {
    ok: true,
    session: {
      accessToken: exchange.accessToken,
      refreshToken: exchange.refreshToken,
      accessMaxAgeSeconds: exchange.accessMaxAgeSeconds,
      mustChangePassword: readPasswordChangeRequired(request),
      mfaVerified: exchange.mfaVerified,
    },
  };
}

function authenticationRequired(): AuthenticatedRequestFailure {
  return {
    ok: false,
    status: 401,
    body: {
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Authentication is required.",
      },
    },
    clearSession: true,
  };
}

function serviceUnavailable(): AuthenticatedRequestFailure {
  return {
    ok: false,
    status: 502,
    body: {
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "The service is temporarily unavailable. Please try again.",
      },
    },
    clearSession: false,
  };
}

async function isSessionAuthenticationFailure(response: Response): Promise<boolean> {
  if (response.status !== 401) return false;
  try {
    const body: unknown = await response.clone().json();
    if (!isApiErrorBody(body)) return true;
    return body.error.message === "Authentication is required."
      || body.error.message === "The access session is no longer valid."
      || body.error.message === "The access token is no longer valid.";
  } catch {
    return true;
  }
}
