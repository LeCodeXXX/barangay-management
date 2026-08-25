import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_EXPIRED_EVENT } from "@/features/auth/session-events";
import {
  backendRequest,
  BrowserApiError,
  buildQueryString,
  jsonBody,
  parseArrayResponse,
  parseObjectResponse,
  parsePaginatedResponse,
} from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("browser API client", () => {
  it("normalizes backend paths and prepares JSON requests", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ id: "person-1" }));
    vi.stubGlobal("fetch", fetchMock);

    await backendRequest("/people", {
      method: "POST",
      body: jsonBody({ firstName: "Ana" }),
    }, parseObjectResponse);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/backend/people");
    expect(init?.credentials).toBe("same-origin");
    expect(init?.cache).toBe("no-store");
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
  });

  it("does not override the browser multipart boundary for FormData", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ id: "evidence-1" }));
    vi.stubGlobal("fetch", fetchMock);
    const form = new FormData();
    form.set("file", new Blob(["evidence"]), "evidence.txt");

    await backendRequest("people/person-1/evidence", {
      method: "POST",
      body: form,
      credentials: "include",
    }, parseObjectResponse);

    const [, init] = fetchMock.mock.calls[0];
    expect(init?.credentials).toBe("include");
    expect(new Headers(init?.headers).get("Content-Type")).toBeNull();
  });

  it("normalizes API errors and notifies the auth provider on 401", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Sign in again.",
        details: { reason: "expired" },
      },
    }, 401));
    vi.stubGlobal("fetch", fetchMock);
    const onSessionExpired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);

    await expect(backendRequest("people")).rejects.toEqual(expect.objectContaining({
      message: "Sign in again.",
      status: 401,
      code: "AUTHENTICATION_REQUIRED",
      details: { reason: "expired" },
    }));

    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  });

  it("requires reauthentication when fresh MFA has expired", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({
      error: {
        code: "MFA_REQUIRED",
        message: "Fresh multi-factor authentication is required for this action.",
      },
    }, 403));
    vi.stubGlobal("fetch", fetchMock);
    const onSessionExpired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);

    await expect(backendRequest("people/person-1")).rejects.toEqual(expect.objectContaining({
      status: 403,
      code: "MFA_REQUIRED",
    }));

    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    expect((onSessionExpired.mock.calls[0][0] as CustomEvent).detail).toEqual({ reason: "mfa-required" });
    window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  });

  it("validates object, array, and paginated response shapes", () => {
    expect(parseObjectResponse<{ id: string }>({ id: "1" })).toEqual({ id: "1" });
    expect(parseArrayResponse<string>(["one"])).toEqual(["one"]);
    expect(parsePaginatedResponse<string>({ items: ["one"], page: 1, pageSize: 25, total: 1 })).toEqual({
      items: ["one"],
      page: 1,
      pageSize: 25,
      total: 1,
    });
    expect(() => parseObjectResponse([], "INVALID_BACKEND_RESPONSE")).toThrow(BrowserApiError);
    expect(() => parseArrayResponse({})).toThrow(BrowserApiError);
    expect(() => parsePaginatedResponse({ items: [] })).toThrow(BrowserApiError);
  });

  it("builds query strings without empty optional values", () => {
    expect(buildQueryString({ status: "", page: 2, includeRevoked: false, filter: undefined }))
      .toBe("?page=2&includeRevoked=false");
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
