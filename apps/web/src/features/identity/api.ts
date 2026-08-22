import {
  backendRequest,
  BrowserApiError as IdentityApiError,
  jsonBody,
  parseObjectResponse,
  parsePaginatedResponse,
} from "@/lib/api/client";
import type {
  IdentityPage,
  IdentityVerificationDetail,
  IdentityVerificationPurpose,
  IdentityVerificationStatus,
  IdentityVerificationSummary,
} from "./types";

export { IdentityApiError };

const INVALID_RESPONSE_CODE = "INVALID_IDENTITY_RESPONSE";
const encoded = (value: string) => encodeURIComponent(value);

function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  return backendRequest(path, { ...init, credentials: "same-origin" }, (value) => (
    parseObjectResponse<T>(value, INVALID_RESPONSE_CODE)
  ));
}

export const identityApi = {
  list(input: {
    status?: IdentityVerificationStatus | undefined;
    personId?: string | undefined;
    accountId?: string | undefined;
    page?: number | undefined;
    pageSize?: number | undefined;
  } = {}) {
    const params = new URLSearchParams({
      page: String(input.page ?? 1),
      pageSize: String(input.pageSize ?? 25),
    });
    if (input.status) params.set("status", input.status);
    if (input.personId) params.set("personId", input.personId);
    if (input.accountId) params.set("accountId", input.accountId);
    return backendRequest(`identity/verifications?${params}`, {}, (value) => (
      parsePaginatedResponse<IdentityVerificationSummary>(value, INVALID_RESPONSE_CODE)
    )) as Promise<IdentityPage<IdentityVerificationSummary>>;
  },
  get(verificationId: string) {
    return request<IdentityVerificationDetail>(`identity/verifications/${encoded(verificationId)}`);
  },
  create(input: {
    personId: string;
    accountId?: string | undefined;
    purpose: IdentityVerificationPurpose;
    verificationMethod: string;
  }) {
    return request<{ id: string; personId: string; purpose: IdentityVerificationPurpose; status: IdentityVerificationStatus }>(
      "identity/verifications",
      { method: "POST", body: jsonBody(input) },
    );
  },
  decide(verificationId: string, decision: "approve" | "reject", input: { reasonCode: string; notes?: string }) {
    return request(`identity/verifications/${encoded(verificationId)}/${decision}`, {
      method: "POST",
      body: jsonBody(input),
    });
  },
  uploadEvidence(verificationId: string, form: FormData) {
    return request(`identity/verifications/${encoded(verificationId)}/evidence`, { method: "POST", body: form });
  },
  replaceEvidence(verificationId: string, evidenceId: string, form: FormData) {
    return request(`identity/verifications/${encoded(verificationId)}/evidence/${encoded(evidenceId)}/replace`, {
      method: "POST",
      body: form,
    });
  },
  invalidateEvidence(evidenceId: string, reason: string) {
    return request(`identity/evidence/${encoded(evidenceId)}/invalidate`, {
      method: "POST",
      body: jsonBody({ reason }),
    });
  },
};

export function getIdentityError(error: unknown): IdentityApiError {
  return error instanceof IdentityApiError
    ? error
    : new IdentityApiError("An unexpected error occurred. Please try again.", 500, "UNEXPECTED_ERROR");
}
