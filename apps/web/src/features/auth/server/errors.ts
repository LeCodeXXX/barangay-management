import { NextResponse } from "next/server";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
      },
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!isRecord(value) || !isRecord(value.error)) return false;
  return typeof value.error.code === "string" && typeof value.error.message === "string";
}

export function unknownBackendError(status: number): ApiErrorBody {
  if (status >= 500) {
    return {
      error: {
        code: "UPSTREAM_ERROR",
        message: "The service is temporarily unavailable. Please try again.",
      },
    };
  }

  return {
    error: {
      code: "REQUEST_FAILED",
      message: "The request could not be completed.",
    },
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
