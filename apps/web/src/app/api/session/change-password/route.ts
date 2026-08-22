import { NextRequest, NextResponse } from "next/server";
import { authenticatedBackendRequest } from "@/features/auth/server/authenticated-request";
import { applySessionCookies, clearSessionCookies } from "@/features/auth/server/cookies";
import { createProxyResponse } from "@/features/auth/server/proxy-response";
import { rejectCrossSiteRequest } from "@/features/auth/server/request-security";
import {
  JSON_REQUEST_LIMIT_BYTES,
  parseJsonBody,
  readLimitedRequestBody,
} from "@/features/auth/server/request-body";
import { validateChangePasswordInput } from "@/features/auth/server/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const crossSiteResponse = rejectCrossSiteRequest(request);
  if (crossSiteResponse) return crossSiteResponse;

  const body = await readLimitedRequestBody(request, JSON_REQUEST_LIMIT_BYTES);
  if (!body.ok) return body.response;
  const parsedBody = parseJsonBody(body.value);
  const validation = validateChangePasswordInput(parsedBody);
  if (!validation.valid) {
    return NextResponse.json(validation.body, {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const result = await authenticatedBackendRequest("auth/change-password", {
    request,
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(validation.value),
  });

  if (!result.ok) {
    const response = NextResponse.json(result.body, {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    });
    if (result.clearSession) clearSessionCookies(response);
    return response;
  }

  const response = await createProxyResponse(result.response);
  if (result.response.ok || result.clearSession) {
    clearSessionCookies(response);
  } else if (result.refreshedSession) {
    applySessionCookies(response, result.refreshedSession);
  }
  return response;
}
