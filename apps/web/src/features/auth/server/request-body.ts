import type { NextRequest } from "next/server";
import { type NextResponse } from "next/server";
import { apiError } from "./errors";

export const JSON_REQUEST_LIMIT_BYTES = 32 * 1024;
export const PROXY_REQUEST_LIMIT_BYTES = 12 * 1024 * 1024;

type LimitedBodyResult =
  | { ok: true; value?: ArrayBuffer }
  | { ok: false; response: NextResponse };

export async function readLimitedRequestBody(
  request: NextRequest,
  maxBytes: number,
): Promise<LimitedBodyResult> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return payloadTooLarge(maxBytes);
  if (!request.body) return { ok: true };

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  const reader = request.body.getReader();
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      totalBytes += chunk.value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return payloadTooLarge(maxBytes);
      }
      chunks.push(chunk.value);
    }
  } catch {
    return {
      ok: false,
      response: apiError(400, "INVALID_REQUEST_BODY", "The request body could not be read."),
    };
  }

  if (totalBytes === 0) return { ok: true };
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, value: combined.buffer };
}

export function parseJsonBody(value?: ArrayBuffer): unknown {
  if (!value) return null;
  try {
    return JSON.parse(new TextDecoder().decode(value)) as unknown;
  } catch {
    return null;
  }
}

function payloadTooLarge(maxBytes: number): LimitedBodyResult {
  return {
    ok: false,
    response: apiError(
      413,
      "PAYLOAD_TOO_LARGE",
      `The request exceeds the ${Math.ceil(maxBytes / 1024 / 1024)} MB gateway limit.`,
    ),
  };
}
