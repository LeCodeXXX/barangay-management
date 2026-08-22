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
  if (!refreshToken) {
    const response = NextResponse.json(
      { error: { code: "AUTHENTICATION_REQUIRED", message: "Authentication is required." } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
    clearSessionCookies(response);
    return response;
  }

  const exchange = await exchangeRefresh(refreshToken, request);
  if (!exchange.ok) {
    const response = NextResponse.json(exchange.body, {
      status: exchange.status,
      headers: { "Cache-Control": "no-store" },
    });
    if (exchange.status === 401) clearSessionCookies(response);
    return response;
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
