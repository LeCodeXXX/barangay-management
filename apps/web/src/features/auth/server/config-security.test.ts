import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getBackendUrl } from "./config";
import { rejectCrossSiteRequest } from "./request-security";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("backend URL construction", () => {
  it("keeps paths and query parameters under the configured API origin", () => {
    vi.stubEnv("API_BASE_URL", "https://api.example.gov.ph/v1");

    const url = getBackendUrl("people/person-123", "?page=2&status=ACTIVE");

    expect(url.origin).toBe("https://api.example.gov.ph");
    expect(url.pathname).toBe("/v1/people/person-123");
    expect(url.search).toBe("?page=2&status=ACTIVE");
  });

  it.each([
    "https://attacker.example/collect",
    "../admin",
    "%2e%2e/admin",
    "people/%2Fadmin",
    "people\\admin",
  ])("rejects an unsafe backend path: %s", (path) => {
    vi.stubEnv("API_BASE_URL", "https://api.example.gov.ph/v1/");
    expect(() => getBackendUrl(path)).toThrow();
  });

  it("rejects credentials and URL decorations in API_BASE_URL", () => {
    vi.stubEnv("API_BASE_URL", "https://user:secret@api.example.gov.ph/v1/?debug=1");
    expect(() => getBackendUrl("people")).toThrow();
  });
});

describe("cross-origin mutation protection", () => {
  it("allows a same-origin browser request", () => {
    const request = mutationRequest({
      Origin: "https://staff.example.gov.ph",
      "Sec-Fetch-Site": "same-origin",
    });
    expect(rejectCrossSiteRequest(request)).toBeNull();
  });

  it("uses the HTTP Host when Next normalizes its internal URL host", () => {
    const request = mutationRequest({
      Host: "127.0.0.1:3000",
      Origin: "https://127.0.0.1:3000",
      "X-Forwarded-Proto": "https",
      "Sec-Fetch-Site": "same-origin",
    });
    expect(rejectCrossSiteRequest(request)).toBeNull();
  });

  it.each(["cross-site", "same-site"])("rejects %s browser requests", async (fetchSite) => {
    const request = mutationRequest({ "Sec-Fetch-Site": fetchSite });
    const response = rejectCrossSiteRequest(request);

    expect(response?.status).toBe(403);
    expect(await response?.json()).toMatchObject({
      error: { code: "CROSS_SITE_REQUEST_REJECTED" },
    });
  });

  it("rejects an Origin that does not exactly match the web origin", () => {
    const request = mutationRequest({
      Origin: "https://other.example.gov.ph",
      "Sec-Fetch-Site": "same-origin",
    });
    expect(rejectCrossSiteRequest(request)?.status).toBe(403);
  });
});

function mutationRequest(headers: HeadersInit): NextRequest {
  return new NextRequest("https://staff.example.gov.ph/api/session/login", {
    method: "POST",
    headers,
  });
}
