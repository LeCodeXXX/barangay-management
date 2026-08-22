import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { requestBackend, extractBackendRefreshToken } from "./backend";
import { DEFAULT_ACCESS_MAX_AGE_SECONDS } from "./config";
import { isApiErrorBody, isRecord, unknownBackendError, type ApiErrorBody } from "./errors";

export interface SessionExchangeSuccess {
  ok: true;
  accessToken: string;
  refreshToken: string;
  accessMaxAgeSeconds: number;
  mustChangePassword?: boolean;
  mfaVerified: boolean;
}

export interface SessionExchangeFailure {
  ok: false;
  status: number;
  body: ApiErrorBody;
}

export type SessionExchange = SessionExchangeSuccess | SessionExchangeFailure;

const refreshesInFlight = new Map<string, Promise<SessionExchange>>();
const invalidatedRefreshes = new Map<string, number>();
const INVALIDATION_TTL_MS = 5 * 60_000;

export async function exchangeLogin(
  input: { identifier: string; password: string; mfaCode?: string },
  request: NextRequest,
): Promise<SessionExchange> {
  try {
    const response = await requestBackend("auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(input),
      request,
    });
    return readSessionExchange(response, true);
  } catch {
    return serviceUnavailable();
  }
}

export async function exchangeRefresh(
  refreshToken: string,
  request: NextRequest,
): Promise<SessionExchange> {
  const key = refreshTokenKey(refreshToken);
  if (isRefreshInvalidated(key)) return invalidatedSession();
  const existing = refreshesInFlight.get(key);
  if (existing) return existing;

  const exchange = performRefresh(refreshToken, request).then((result) => (
    isRefreshInvalidated(key) ? invalidatedSession() : result
  ));
  refreshesInFlight.set(key, exchange);
  try {
    return await exchange;
  } finally {
    refreshesInFlight.delete(key);
  }
}

export function invalidateRefreshToken(refreshToken: string): void {
  invalidatedRefreshes.set(refreshTokenKey(refreshToken), Date.now() + INVALIDATION_TTL_MS);
}

async function performRefresh(refreshToken: string, request: NextRequest): Promise<SessionExchange> {
  try {
    const response = await requestBackend("auth/refresh", {
      method: "POST",
      headers: { Accept: "application/json" },
      refreshToken,
      request,
    });
    return readSessionExchange(response, false);
  } catch {
    return serviceUnavailable();
  }
}

async function readSessionExchange(response: Response, isLogin: boolean): Promise<SessionExchange> {
  const value = await readJson(response);
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      body: isApiErrorBody(value) ? value : unknownBackendError(response.status),
    };
  }

  const refreshToken = extractBackendRefreshToken(response);
  if (!isRecord(value) || typeof value.accessToken !== "string" || !refreshToken) {
    return {
      ok: false,
      status: 502,
      body: {
        error: {
          code: "INVALID_UPSTREAM_RESPONSE",
          message: "The authentication service returned an invalid response.",
        },
      },
    };
  }

  return {
    ok: true,
    accessToken: value.accessToken,
    refreshToken,
    accessMaxAgeSeconds: parseAccessMaxAge(value.expiresIn),
    ...(isLogin ? { mustChangePassword: value.mustChangePassword === true } : {}),
    mfaVerified: value.mfaVerified === true,
  };
}

function parseAccessMaxAge(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  if (typeof value !== "string") return DEFAULT_ACCESS_MAX_AGE_SECONDS;

  const match = value.trim().match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return DEFAULT_ACCESS_MAX_AGE_SECONDS;
  const amount = Number(match[1]);
  const units: Record<string, number> = { s: 1, m: 60, h: 3_600, d: 86_400 };
  return amount * units[match[2].toLowerCase()];
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function serviceUnavailable(): SessionExchangeFailure {
  return {
    ok: false,
    status: 502,
    body: {
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "The authentication service is temporarily unavailable. Please try again.",
      },
    },
  };
}

function invalidatedSession(): SessionExchangeFailure {
  return {
    ok: false,
    status: 401,
    body: {
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Authentication is required.",
      },
    },
  };
}

function refreshTokenKey(refreshToken: string): string {
  return createHash("sha256").update(refreshToken).digest("base64url");
}

function isRefreshInvalidated(key: string): boolean {
  const expiresAt = invalidatedRefreshes.get(key);
  if (!expiresAt) return false;
  if (expiresAt > Date.now()) return true;
  invalidatedRefreshes.delete(key);
  return false;
}
