"use client";

export const SESSION_EXPIRED_EVENT = "barangay:session-expired";

export type ReauthenticationReason = "session-expired" | "mfa-required";

export function notifySessionExpired(reason: ReauthenticationReason = "session-expired"): void {
  window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { reason } }));
}
