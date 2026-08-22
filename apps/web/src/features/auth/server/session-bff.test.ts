import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { POST as login } from "@/app/api/session/login/route";
import { POST as changePassword } from "@/app/api/session/change-password/route";
import { applySessionCookies } from "./cookies";
import { exchangeLogin, exchangeRefresh, invalidateRefreshToken } from "./session-exchange";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("auth BFF session exchange", () => {
  it("keeps upstream tokens out of the login JSON response", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(authResponse({
      accessToken: "access-token-secret",
      expiresIn: "15m",
      mustChangePassword: true,
      mfaVerified: false,
    }, "refresh-token-secret"));
    vi.stubGlobal("fetch", fetchMock);

    const response = await login(loginRequest({
      identifier: "staff@example.gov.ph",
      password: "temporary-password",
    }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      status: "authenticated",
      mustChangePassword: true,
      mfaVerified: false,
    });
    expect(JSON.stringify(body)).not.toContain("access-token-secret");
    expect(JSON.stringify(body)).not.toContain("refresh-token-secret");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("overwrites a stale password-change flag after the backend confirms the new login", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(authResponse({
      accessToken: "new-access-token",
      expiresIn: "15m",
      mustChangePassword: false,
      mfaVerified: false,
    }, "new-refresh-token")));

    const response = await login(loginRequest({
      identifier: "staff@example.gov.ph",
      password: "new-password-value",
    }, "barangay_web_password_change_required=1"));

    expect(await response.json()).toMatchObject({ mustChangePassword: false });
    expect(response.headers.get("set-cookie")).toContain("barangay_web_password_change_required=0");
  });

  it("rejects invalid login input before calling the API", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    const response = await login(loginRequest({ identifier: "x", password: "short" }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an oversized login body before calling the API", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    const response = await login(loginRequest({
      identifier: "a".repeat(40_000),
      password: "temporary-password",
    }));

    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ error: { code: "PAYLOAD_TOO_LARGE" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("preserves a safe structured login error without setting session cookies", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Invalid credentials.",
      },
    }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await login(loginRequest({
      identifier: "staff@example.gov.ph",
      password: "incorrect-password",
    }));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Invalid credentials.",
      },
    });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("requires both a valid access token body and refresh cookie", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      accessToken: "access-only",
      expiresIn: "15m",
      mustChangePassword: false,
      mfaVerified: false,
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const exchange = await exchangeLogin({
      identifier: "staff@example.gov.ph",
      password: "temporary-password",
    }, loginRequest({}));

    expect(exchange).toEqual({
      ok: false,
      status: 502,
      body: {
        error: {
          code: "INVALID_UPSTREAM_RESPONSE",
          message: "The authentication service returned an invalid response.",
        },
      },
    });
  });

  it("coalesces concurrent rotation attempts for the same refresh token", async () => {
    let resolveFetch: ((response: Response) => void) | undefined;
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    }));
    vi.stubGlobal("fetch", fetchMock);
    const request = loginRequest({});

    const first = exchangeRefresh("same-refresh-token", request);
    const second = exchangeRefresh("same-refresh-token", request);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFetch?.(authResponse({
      accessToken: "rotated-access",
      expiresIn: "10m",
      mfaVerified: true,
    }, "rotated-refresh"));

    const [firstResult, secondResult] = await Promise.all([first, second]);
    expect(firstResult).toEqual(secondResult);
    expect(firstResult).toMatchObject({
      ok: true,
      accessToken: "rotated-access",
      refreshToken: "rotated-refresh",
      accessMaxAgeSeconds: 600,
      mfaVerified: true,
    });
  });

  it("does not return rotated cookies after the source refresh token is invalidated", async () => {
    let resolveFetch: ((response: Response) => void) | undefined;
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(() => new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    })));

    const exchange = exchangeRefresh("logout-race-refresh", loginRequest({}));
    invalidateRefreshToken("logout-race-refresh");
    resolveFetch?.(authResponse({
      accessToken: "late-access",
      expiresIn: "10m",
      mfaVerified: true,
    }, "late-refresh"));

    await expect(exchange).resolves.toMatchObject({ ok: false, status: 401 });
  });

  it("clears every web-session cookie after a successful password change", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 })));

    const response = await changePassword(new NextRequest("http://localhost/api/session/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost",
        "Sec-Fetch-Site": "same-origin",
        Cookie: [
          "barangay_web_access=old-access",
          "barangay_web_refresh=old-refresh",
          "barangay_web_password_change_required=1",
          "barangay_web_mfa_verified=0",
        ].join("; "),
      },
      body: JSON.stringify({
        currentPassword: "temporary-password",
        newPassword: "new-password-value",
      }),
    }));

    expect(response.status).toBe(204);
    expect((response.headers.get("set-cookie") ?? "").match(/Max-Age=0/gi)).toHaveLength(4);
  });
});

describe("auth cookies", () => {
  it("sets every session value as HttpOnly and SameSite Strict", () => {
    const response = NextResponse.json({ ok: true });
    applySessionCookies(response, {
      accessToken: "access-secret",
      refreshToken: "refresh-secret",
      mustChangePassword: true,
      mfaVerified: false,
    });

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie.match(/HttpOnly/gi)).toHaveLength(4);
    expect(setCookie.match(/SameSite=strict/gi)).toHaveLength(4);
    expect(setCookie.match(/Path=\//g)).toHaveLength(4);
  });

  it("adds Secure to all session cookies in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = NextResponse.json({ ok: true });
    applySessionCookies(response, {
      accessToken: "access-secret",
      refreshToken: "refresh-secret",
      mustChangePassword: false,
      mfaVerified: true,
    });

    expect((response.headers.get("set-cookie") ?? "").match(/Secure/gi)).toHaveLength(4);
  });
});

function loginRequest(body: object, cookie?: string): NextRequest {
  return new NextRequest("http://localhost/api/session/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost",
      "Sec-Fetch-Site": "same-origin",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

function authResponse(body: object, refreshToken: string): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `barangay_refresh=${refreshToken}; Path=/auth; HttpOnly; SameSite=Strict`,
    },
  });
}
