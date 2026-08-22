import { NextRequest, NextResponse } from "next/server";
import { requestBackend } from "@/features/auth/server/backend";
import { clearSessionCookies, readRefreshToken } from "@/features/auth/server/cookies";
import { apiError } from "@/features/auth/server/errors";
import { createProxyResponse } from "@/features/auth/server/proxy-response";
import { rejectCrossSiteRequest } from "@/features/auth/server/request-security";
import { invalidateRefreshToken } from "@/features/auth/server/session-exchange";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const crossSiteResponse = rejectCrossSiteRequest(request);
  if (crossSiteResponse) return crossSiteResponse;

  const refreshToken = readRefreshToken(request);
  let response: NextResponse;

  if (!refreshToken) {
    response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } else {
    invalidateRefreshToken(refreshToken);
    try {
      const upstream = await requestBackend("auth/logout", {
        method: "POST",
        headers: { Accept: "application/json" },
        refreshToken,
        request,
      });
      response = await createProxyResponse(upstream);
    } catch {
      response = apiError(
        502,
        "SERVICE_UNAVAILABLE",
        "The session was cleared locally, but the authentication service could not be reached.",
      );
    }
  }

  clearSessionCookies(response);
  return response;
}
