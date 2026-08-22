import { NextResponse } from "next/server";
import { isApiErrorBody, unknownBackendError } from "./errors";

const SAFE_RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "etag",
  "last-modified",
  "accept-ranges",
  "content-range",
] as const;

export async function createProxyResponse(
  upstream: Response,
  omitBody = false,
): Promise<NextResponse> {
  const headers = new Headers({ "Cache-Control": "no-store" });
  for (const name of SAFE_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  if (upstream.status === 204 || upstream.status === 205 || omitBody) {
    return new NextResponse(null, { status: upstream.status, headers });
  }

  const body = await upstream.arrayBuffer();
  if (upstream.status >= 400) {
    const parsedError = parseJson(body);
    const normalizedError = isApiErrorBody(parsedError)
      ? parsedError
      : unknownBackendError(upstream.status);
    headers.set("Content-Type", "application/json");
    return NextResponse.json(normalizedError, { status: upstream.status, headers });
  }

  return new NextResponse(body, { status: upstream.status, headers });
}

function parseJson(body: ArrayBuffer): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(body));
  } catch {
    return null;
  }
}
