import type { NextRequest } from "next/server";
import { apiError } from "./errors";

export function rejectCrossSiteRequest(request: NextRequest) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site" || fetchSite === "same-site") {
    return apiError(403, "CROSS_SITE_REQUEST_REJECTED", "Cross-site requests are not allowed.");
  }

  const origin = request.headers.get("origin");
  if (!origin) return null;

  try {
    const originUrl = new URL(origin);
    if (originUrl.origin === request.nextUrl.origin || matchesRequestHost(originUrl, request)) return null;
  } catch {
    // An invalid Origin header is rejected below.
  }
  return apiError(403, "CROSS_SITE_REQUEST_REJECTED", "Cross-site requests are not allowed.");
}

function matchesRequestHost(origin: URL, request: NextRequest): boolean {
  const requestHost = request.headers.get("host")?.trim().toLowerCase();
  if (!requestHost || origin.host.toLowerCase() !== requestHost) return false;

  const allowedProtocols = new Set([request.nextUrl.protocol]);
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",", 1)[0]?.trim().toLowerCase();
  if (forwardedProtocol === "http" || forwardedProtocol === "https") {
    allowedProtocols.add(`${forwardedProtocol}:`);
  }
  return allowedProtocols.has(origin.protocol);
}
