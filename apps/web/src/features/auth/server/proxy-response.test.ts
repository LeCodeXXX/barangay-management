import { describe, expect, it } from "vitest";
import { createProxyResponse } from "./proxy-response";

describe("proxy response normalization", () => {
  it("preserves structured API errors and their status", async () => {
    const response = await createProxyResponse(new Response(JSON.stringify({
      error: {
        code: "CONFLICT",
        message: "The record changed.",
        details: { currentVersion: 4 },
      },
    }), {
      status: 409,
      headers: { "Content-Type": "application/json" },
    }));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: {
        code: "CONFLICT",
        message: "The record changed.",
        details: { currentVersion: 4 },
      },
    });
  });

  it("normalizes non-JSON failures and strips unsafe upstream headers", async () => {
    const response = await createProxyResponse(new Response("internal stack trace", {
      status: 503,
      headers: {
        "Content-Type": "text/plain",
        "Set-Cookie": "upstream_secret=do-not-forward",
        "X-Internal-Debug": "sensitive",
      },
    }));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: {
        code: "UPSTREAM_ERROR",
        message: "The service is temporarily unavailable. Please try again.",
      },
    });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("x-internal-debug")).toBeNull();
  });

  it("preserves successful binary payloads without forwarding Set-Cookie", async () => {
    const response = await createProxyResponse(new Response(new Uint8Array([1, 2, 3]), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=evidence.pdf",
        "Set-Cookie": "barangay_refresh=raw-refresh-token",
      },
    }));

    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual([1, 2, 3]);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("evidence.pdf");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
