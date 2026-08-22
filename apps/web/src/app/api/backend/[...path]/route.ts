import { NextRequest, NextResponse } from "next/server";
import { authenticatedBackendRequest } from "@/features/auth/server/authenticated-request";
import {
  applySessionCookies,
  clearSessionCookies,
  setMfaVerifiedCookie,
} from "@/features/auth/server/cookies";
import { apiError } from "@/features/auth/server/errors";
import { createProxyResponse } from "@/features/auth/server/proxy-response";
import {
  PROXY_REQUEST_LIMIT_BYTES,
  readLimitedRequestBody,
} from "@/features/auth/server/request-body";
import { rejectCrossSiteRequest } from "@/features/auth/server/request-security";

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

const ALLOWED_AUTH_PROXY_METHODS = new Map([
  ["auth/mfa/enrollment", new Set(["POST", "DELETE"])],
  ["auth/mfa/enrollment/confirm", new Set(["POST"])],
]);

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "content-type",
  "if-match",
  "if-none-match",
  "range",
] as const;

async function proxy(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    const crossSiteResponse = rejectCrossSiteRequest(request);
    if (crossSiteResponse) return crossSiteResponse;
  }

  const { path: segments } = await context.params;
  if (!isSafePath(segments)) {
    return apiError(400, "INVALID_PROXY_PATH", "The backend path is invalid.");
  }

  const path = segments.join("/");
  const normalizedPath = path.toLowerCase().replace(/\/+$/, "");
  if (normalizedPath.startsWith("auth/") && !ALLOWED_AUTH_PROXY_METHODS.get(normalizedPath)?.has(request.method)) {
    return apiError(404, "NOT_FOUND", "The requested route was not found.");
  }

  const body = request.method === "GET" || request.method === "HEAD"
    ? { ok: true as const }
    : await readLimitedRequestBody(request, PROXY_REQUEST_LIMIT_BYTES);
  if (!body.ok) return body.response;

  const result = await authenticatedBackendRequest(path, {
    request,
    method: request.method,
    headers: forwardedHeaders(request),
    body: body.value,
    search: request.nextUrl.search,
  });

  if (!result.ok) {
    const response = NextResponse.json(result.body, {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    });
    if (result.clearSession) clearSessionCookies(response);
    return response;
  }

  const response = await createProxyResponse(result.response, request.method === "HEAD");
  if (result.refreshedSession) applySessionCookies(response, result.refreshedSession);
  if (result.clearSession) clearSessionCookies(response);

  if (result.response.ok && normalizedPath === "auth/mfa/enrollment/confirm") {
    setMfaVerifiedCookie(response, true);
  }
  if (result.response.ok && normalizedPath === "auth/mfa/enrollment" && request.method === "DELETE") {
    clearSessionCookies(response);
  }

  return response;
}

function isSafePath(segments: string[] | undefined): segments is string[] {
  return Boolean(
    segments?.length
    && segments.every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
  );
}

function forwardedHeaders(request: NextRequest): Headers {
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
