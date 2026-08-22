import { NextRequest, NextResponse } from "next/server";
import {
  applySessionCookies,
  clearSessionCookies,
  readPasswordChangeRequired,
  readRefreshToken,
} from "@/features/auth/server/cookies";
import { exchangeRefresh } from "@/features/auth/server/session-exchange";
import { rejectCrossSiteRequest } from "@/features/auth/server/request-security";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const crossSiteResponse = rejectCrossSiteRequest(request);
  if (crossSiteResponse) return crossSiteResponse;

  const refreshToken = readRefreshToken(request);
  if (!refreshToken) return unauthenticatedResponse();

  const exchange = await exchangeRefresh(refreshToken, request);
  if (!exchange.ok) {
    if (exchange.status === 401) return unauthenticatedResponse();
    return NextResponse.json(exchange.body, {
      status: exchange.status,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const mustChangePassword = readPasswordChangeRequired(request);
  const response = NextResponse.json(
    {
      status: "authenticated",
      mustChangePassword,
      mfaVerified: exchange.mfaVerified,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  applySessionCookies(response, {
    accessToken: exchange.accessToken,
    refreshToken: exchange.refreshToken,
    accessMaxAgeSeconds: exchange.accessMaxAgeSeconds,
    mustChangePassword,
    mfaVerified: exchange.mfaVerified,
  });
  return response;
}

function unauthenticatedResponse(): NextResponse {
  const response = NextResponse.json(
    { status: "unauthenticated", mustChangePassword: false, mfaVerified: false },
    { headers: { "Cache-Control": "no-store" } },
  );
  clearSessionCookies(response);
  return response;
}
