import { NextRequest, NextResponse } from "next/server";
import { applySessionCookies } from "@/features/auth/server/cookies";
import { exchangeLogin } from "@/features/auth/server/session-exchange";
import { rejectCrossSiteRequest } from "@/features/auth/server/request-security";
import {
  JSON_REQUEST_LIMIT_BYTES,
  parseJsonBody,
  readLimitedRequestBody,
} from "@/features/auth/server/request-body";
import { validateLoginInput } from "@/features/auth/server/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const crossSiteResponse = rejectCrossSiteRequest(request);
  if (crossSiteResponse) return crossSiteResponse;

  const body = await readLimitedRequestBody(request, JSON_REQUEST_LIMIT_BYTES);
  if (!body.ok) return body.response;
  const parsedBody = parseJsonBody(body.value);
  const validation = validateLoginInput(parsedBody);
  if (!validation.valid) {
    return NextResponse.json(validation.body, {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const exchange = await exchangeLogin(validation.value, request);
  if (!exchange.ok) {
    return NextResponse.json(exchange.body, {
      status: exchange.status,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const mustChangePassword = exchange.mustChangePassword === true;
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
