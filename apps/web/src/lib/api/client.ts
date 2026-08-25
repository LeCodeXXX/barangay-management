"use client";

import { notifySessionExpired } from "@/features/auth/session-events";

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export interface PaginatedApiResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export type ApiResponseParser<T> = (value: unknown) => T;

export class BrowserApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "BrowserApiError";
  }
}

function backendPath(path: string): string {
  return `/api/backend/${path.replace(/^\/+/u, "")}`;
}

function isFormData(body: BodyInit): boolean {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

async function readJson(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  return response.json().catch(() => undefined);
}

export async function backendRequest<T>(
  path: string,
  init: RequestInit = {},
  parse?: ApiResponseParser<T>,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !isFormData(init.body)) headers.set("Content-Type", "application/json");
  headers.set("Accept", "application/json");

  const response = await fetch(backendPath(path), {
    ...init,
    headers,
    credentials: init.credentials ?? "same-origin",
    cache: "no-store",
  });
  const payload = await readJson(response);
  const failure = payload as ApiErrorPayload | undefined;

  if (response.status === 401) notifySessionExpired("session-expired");
  if (response.status === 403 && failure?.error?.code === "MFA_REQUIRED") {
    notifySessionExpired("mfa-required");
  }
  if (!response.ok) {
    throw new BrowserApiError(
      failure?.error?.message ?? "The request could not be completed.",
      response.status,
      failure?.error?.code ?? "REQUEST_FAILED",
      failure?.error?.details,
    );
  }

  return parse ? parse(payload) : payload as T;
}

export function parseObjectResponse<T>(value: unknown, errorCode = "INVALID_RESPONSE"): T {
  if (!isRecord(value)) {
    throw new BrowserApiError("The server returned an invalid response.", 502, errorCode);
  }
  return value as T;
}

export function parseArrayResponse<T>(value: unknown, errorCode = "INVALID_RESPONSE"): T[] {
  if (!Array.isArray(value)) {
    throw new BrowserApiError("The server returned an invalid list response.", 502, errorCode);
  }
  return value as T[];
}

export function parsePaginatedResponse<T>(
  value: unknown,
  errorCode = "INVALID_RESPONSE",
): PaginatedApiResponse<T> {
  if (!isRecord(value)
    || !Array.isArray(value.items)
    || typeof value.page !== "number"
    || typeof value.pageSize !== "number"
    || typeof value.total !== "number") {
    throw new BrowserApiError("The server returned an invalid paginated response.", 502, errorCode);
  }
  return value as unknown as PaginatedApiResponse<T>;
}

export function buildQueryString(values: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
