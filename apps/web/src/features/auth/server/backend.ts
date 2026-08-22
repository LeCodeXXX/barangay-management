import type { NextRequest } from "next/server";
import { getBackendUrl } from "./config";

export interface BackendRequestOptions {
  method?: string;
  headers?: HeadersInit;
  body?: BodyInit;
  accessToken?: string;
  refreshToken?: string;
  search?: string;
  request?: NextRequest;
}

export async function requestBackend(
  path: string,
  options: BackendRequestOptions = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.accessToken) {
    headers.set("Authorization", `Bearer ${options.accessToken}`);
  }
  if (options.refreshToken) {
    headers.set("Cookie", `barangay_refresh=${options.refreshToken}`);
  }

  const userAgent = options.request?.headers.get("user-agent");
  if (userAgent) headers.set("User-Agent", userAgent);

  return fetch(getBackendUrl(path, options.search), {
    method: options.method ?? "GET",
    headers,
    body: options.body,
    cache: "no-store",
    redirect: "manual",
  });
}

export function extractBackendRefreshToken(response: Response): string | undefined {
  const setCookie = response.headers.get("set-cookie");
  if (!setCookie) return undefined;

  const match = setCookie.match(/(?:^|,\s*|;\s*)barangay_refresh=([^;,]*)/i);
  return match?.[1] || undefined;
}

export function clientMetadataHeaders(request: NextRequest): Headers {
  const headers = new Headers({ Accept: "application/json" });
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  return headers;
}
