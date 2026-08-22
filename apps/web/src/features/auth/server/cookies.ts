import type { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAMES,
  DEFAULT_ACCESS_MAX_AGE_SECONDS,
  REFRESH_MAX_AGE_SECONDS,
  secureCookies,
} from "./config";

export interface SessionCookies {
  accessToken: string;
  refreshToken: string;
  accessMaxAgeSeconds?: number;
  mustChangePassword: boolean;
  mfaVerified: boolean;
}

const commonCookieOptions = () => ({
  httpOnly: true,
  sameSite: "strict" as const,
  secure: secureCookies(),
  path: "/",
});

export function applySessionCookies(response: NextResponse, session: SessionCookies): void {
  response.cookies.set(AUTH_COOKIE_NAMES.access, session.accessToken, {
    ...commonCookieOptions(),
    maxAge: session.accessMaxAgeSeconds ?? DEFAULT_ACCESS_MAX_AGE_SECONDS,
  });
  response.cookies.set(AUTH_COOKIE_NAMES.refresh, session.refreshToken, {
    ...commonCookieOptions(),
    maxAge: REFRESH_MAX_AGE_SECONDS,
  });
  response.cookies.set(
    AUTH_COOKIE_NAMES.passwordChangeRequired,
    session.mustChangePassword ? "1" : "0",
    { ...commonCookieOptions(), maxAge: REFRESH_MAX_AGE_SECONDS },
  );
  response.cookies.set(AUTH_COOKIE_NAMES.mfaVerified, session.mfaVerified ? "1" : "0", {
    ...commonCookieOptions(),
    maxAge: REFRESH_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookies(response: NextResponse): void {
  for (const name of Object.values(AUTH_COOKIE_NAMES)) {
    response.cookies.set(name, "", {
      ...commonCookieOptions(),
      expires: new Date(0),
      maxAge: 0,
    });
  }
}

export function setMfaVerifiedCookie(response: NextResponse, verified: boolean): void {
  response.cookies.set(AUTH_COOKIE_NAMES.mfaVerified, verified ? "1" : "0", {
    ...commonCookieOptions(),
    maxAge: REFRESH_MAX_AGE_SECONDS,
  });
}

export function readAccessToken(request: NextRequest): string | undefined {
  return request.cookies.get(AUTH_COOKIE_NAMES.access)?.value;
}

export function readRefreshToken(request: NextRequest): string | undefined {
  return request.cookies.get(AUTH_COOKIE_NAMES.refresh)?.value;
}

export function readPasswordChangeRequired(request: NextRequest): boolean {
  return request.cookies.get(AUTH_COOKIE_NAMES.passwordChangeRequired)?.value === "1";
}

export function readMfaVerified(request: NextRequest): boolean {
  return request.cookies.get(AUTH_COOKIE_NAMES.mfaVerified)?.value === "1";
}
