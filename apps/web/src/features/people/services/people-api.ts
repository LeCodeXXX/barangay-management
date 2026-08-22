import type {
  Address,
  ClassificationDefinition,
  ClassificationSensitivity,
  ContactRecord,
  Household,
  HouseholdRelationship,
  HouseholdStatus,
  IntakeChannel,
  MergeReview,
  PaginatedResponse,
  PersonClassification,
  PersonDetail,
  PersonInput,
  PersonMutationResult,
  PersonMergeRecord,
  PersonSummary,
  RegistrationListItem,
  RegistrationDetail,
  ResidencyAssessment,
  RequestStatus,
  ResidentUpdateDetail,
  ResidentUpdateListItem,
} from "../types";
import {
  backendRequest,
  BrowserApiError as PeopleApiError,
  jsonBody as json,
  parseArrayResponse,
  parseObjectResponse,
  parsePaginatedResponse,
} from "@/lib/api/client";

export { PeopleApiError };

const INVALID_RESPONSE_CODE = "INVALID_BACKEND_RESPONSE";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  return backendRequest(path, { ...init, credentials: "same-origin" }, (value) => (
    parseObjectResponse<T>(value, INVALID_RESPONSE_CODE)
  ));
}

async function requestArray<T>(path: string, init: RequestInit = {}): Promise<T[]> {
  return backendRequest(path, { ...init, credentials: "same-origin" }, (value) => (
    parseArrayResponse<T>(value, INVALID_RESPONSE_CODE)
  ));
}

async function requestPage<T>(path: string): Promise<PaginatedResponse<T>> {
  return backendRequest(path, {}, (value) => parsePaginatedResponse<T>(value, INVALID_RESPONSE_CODE));
}

const encoded = (value: string) => encodeURIComponent(value);

export const peopleApi = {
  searchPeople(query = "", page = 1, pageSize = 25) {
    const params = new URLSearchParams({ query, page: String(page), pageSize: String(pageSize) });
    return requestPage<PersonSummary>(`/people?${params}`);
  },
  getPerson(personId: string) {
    return request<PersonDetail>(`/people/${encoded(personId)}`);
  },
  createPerson(input: PersonInput) {
    return request<PersonMutationResult>("/people", { method: "POST", body: json(input) });
  },
  updatePerson(personId: string, input: PersonInput & { reason: string }) {
    return request<PersonMutationResult>(`/people/${encoded(personId)}`, { method: "PATCH", body: json(input) });
  },
  endResidency(personId: string, input: { endedAt: string; endReason: string; notes?: string }) {
    return request(`/people/${encoded(personId)}/residency/end`, { method: "POST", body: json(input) });
  },
  reactivateResidency(personId: string, input: {
    startedAt: string;
    address: Address;
    householdId?: string;
    householdRelationship?: HouseholdRelationship;
    notes?: string;
  }) {
    return request(`/people/${encoded(personId)}/residency/reactivate`, { method: "POST", body: json(input) });
  },
  createRegistration(input: {
    applicantPersonId: string;
    accountId?: string;
    proposedAddress: Address;
    proposedHouseholdId?: string;
    proposedHouseholdRelationship?: HouseholdRelationship;
    residentSince: string;
    submissionChannel: IntakeChannel;
  }) {
    return request<{ id: string; status: RequestStatus; submissionChannel: IntakeChannel }>(
      "/resident-registration-requests",
      { method: "POST", body: json(input) },
    );
  },
  uploadRegistrationEvidence(requestId: string, form: FormData) {
    return request(`/resident-registration-requests/${encoded(requestId)}/evidence`, { method: "POST", body: form });
  },
  submitRegistration(requestId: string) {
    return request(`/resident-registration-requests/${encoded(requestId)}/submit`, { method: "POST" });
  },
  listRegistrations(status: RequestStatus | "", page = 1, pageSize = 25) {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (status) params.set("status", status);
    return requestPage<RegistrationListItem>(`/resident-registration-requests?${params}`);
  },
  getRegistration(requestId: string) {
    return request<RegistrationDetail>(`/resident-registration-requests/${encoded(requestId)}`);
  },
  startRegistrationReview(requestId: string) {
    return request(`/resident-registration-requests/${encoded(requestId)}/start-review`, { method: "POST" });
  },
  decideRegistration(requestId: string, decision: "approve" | "reject", input: { reasonCode: string; notes?: string }) {
    return request(`/resident-registration-requests/${encoded(requestId)}/${decision}`, {
      method: "POST",
      body: json(input),
    });
  },
  listResidentUpdates(status: string, personId: string, page = 1, pageSize = 25) {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (status) params.set("status", status);
    if (personId) params.set("personId", personId);
    return requestPage<ResidentUpdateListItem>(`/resident-update-requests?${params}`);
  },
  getResidentUpdate(requestId: string) {
    return request<ResidentUpdateDetail>(`/resident-update-requests/${encoded(requestId)}`);
  },
  createResidentUpdate(input: {
    personId: string;
    requestedChanges: Record<string, unknown>;
    reason: string;
    submissionChannel: IntakeChannel;
  }) {
    return request<{ id: string; personId: string; status: string }>("/resident-update-requests", {
      method: "POST",
      body: json(input),
    });
  },
  startResidentUpdateReview(requestId: string) {
    return request(`/resident-update-requests/${encoded(requestId)}/start-review`, { method: "POST" });
  },
  decideResidentUpdate(requestId: string, decision: "approve" | "reject", input: { reasonCode: string; notes?: string }) {
    return request(`/resident-update-requests/${encoded(requestId)}/${decision}`, { method: "POST", body: json(input) });
  },
  uploadResidentUpdateEvidence(requestId: string, form: FormData) {
    return request(`/resident-update-requests/${encoded(requestId)}/evidence`, { method: "POST", body: form });
  },
  listContacts(personId: string, includeHistory = false) {
    return requestPage<ContactRecord>(
      `/people/${encoded(personId)}/contacts?includeHistory=${includeHistory}&page=1&pageSize=100`,
    );
  },
  createContact(personId: string, input: { type: string; value: string; isPrimary: boolean }) {
    return request(`/people/${encoded(personId)}/contacts`, { method: "POST", body: json(input) });
  },
  contactAction(contactId: string, action: "verify" | "make-primary" | "invalidate" | "replace", input: Record<string, unknown>) {
    return request(`/people/contacts/${encoded(contactId)}/${action}`, { method: "POST", body: json(input) });
  },
  listClassificationDefinitions(includeInactive = false) {
    return requestArray<ClassificationDefinition>(
      `/people/classification-definitions?includeInactive=${includeInactive}`,
    );
  },
  listClassificationCatalog() {
    return requestArray<ClassificationDefinition>("/people/classification-catalog");
  },
  createClassificationDefinition(input: {
    code: string;
    name: string;
    description?: string;
    sensitivity: ClassificationSensitivity;
    requiresEvidence: boolean;
  }) {
    return request<ClassificationDefinition>("/people/classification-definitions", {
      method: "POST",
      body: json(input),
    });
  },
  updateClassificationDefinition(definitionId: string, input: {
    name: string;
    description: string | null;
    sensitivity: ClassificationSensitivity;
    requiresEvidence: boolean;
    reason: string;
  }) {
    return request<ClassificationDefinition>(`/people/classification-definitions/${encoded(definitionId)}`, {
      method: "PATCH",
      body: json(input),
    });
  },
  setClassificationDefinitionActive(definitionId: string, active: boolean, reason: string) {
    const action = active ? "reactivate" : "deactivate";
    return request<ClassificationDefinition>(
      `/people/classification-definitions/${encoded(definitionId)}/${action}`,
      { method: "POST", body: json({ reason }) },
    );
  },
  listClassifications(personId: string, includeHistory = false) {
    return requestArray<PersonClassification>(`/people/${encoded(personId)}/classifications?includeHistory=${includeHistory}`);
  },
  assignClassification(personId: string, input: { classificationId: string; validFrom: string; validUntil?: string }) {
    return request(`/people/${encoded(personId)}/classifications`, { method: "POST", body: json(input) });
  },
  classificationAction(classificationId: string, action: "verify" | "revoke", reason: string) {
    return request(`/people/classifications/${encoded(classificationId)}/${action}`, {
      method: "POST",
      body: json({ reason }),
    });
  },
  uploadClassificationEvidence(classificationId: string, form: FormData) {
    return request(`/people/classifications/${encoded(classificationId)}/evidence`, { method: "POST", body: form });
  },
  listResidencyAssessments(personId: string) {
    return requestArray<ResidencyAssessment>(`/people/${encoded(personId)}/residency-assessments`);
  },
  createNonresidentAssessment(personId: string, input: {
    registrationRequestId?: string;
    result: ResidencyAssessment["result"];
    reasonCode: string;
    notes?: string;
  }) {
    return request<ResidencyAssessment>(`/people/${encoded(personId)}/nonresident-assessments`, {
      method: "POST",
      body: json(input),
    });
  },
  provisionStaffAccount(input: { personId: string; email: string; temporaryPassword: string }) {
    return request<{ id: string; status: string; mustChangePassword: boolean }>("/identity/staff-accounts", {
      method: "POST",
      body: json(input),
    });
  },
  getHousehold(householdId: string) {
    return request<Household>(`/households/${encoded(householdId)}`);
  },
  createHousehold(address: Address) {
    return request<{ id: string; householdNumber: string; status: HouseholdStatus }>("/households", {
      method: "POST",
      body: json({ address }),
    });
  },
  addHouseholdMember(householdId: string, input: { personId: string; relationshipToHead: HouseholdRelationship; joinedAt: string }) {
    return request(`/households/${encoded(householdId)}/members`, { method: "POST", body: json(input) });
  },
  endHouseholdMember(householdId: string, memberId: string, input: { leftAt: string; reason: string }) {
    return request(`/households/${encoded(householdId)}/members/${encoded(memberId)}/end`, { method: "POST", body: json(input) });
  },
  householdAction(householdId: string, action: string, input: Record<string, unknown>) {
    return request(`/households/${encoded(householdId)}/${action}`, { method: "POST", body: json(input) });
  },
  correctHouseholdRelationship(householdId: string, memberId: string, relationshipToHead: HouseholdRelationship, reason: string) {
    return request(`/households/${encoded(householdId)}/members/${encoded(memberId)}/correct-relationship`, {
      method: "POST",
      body: json({ relationshipToHead, reason }),
    });
  },
  getHouseholdAddressHistory(householdId: string) {
    return request<{ id: string; addressId: string; address: Address; addressHistory: Array<{ validFrom: string; validTo: string; relocationReason: string; address: Address }> }>(
      `/households/${encoded(householdId)}/address-history`,
    );
  },
  getMergeReview(sourcePersonId: string, targetPersonId: string) {
    const params = new URLSearchParams({ sourcePersonId, targetPersonId });
    return request<MergeReview>(`/people/merge-review?${params}`);
  },
  mergePeople(review: MergeReview, reason: string) {
    return request<{ id: string; sourcePersonId: string; targetPersonId: string; mergedAt: string }>("/people/merges", {
      method: "POST",
      body: json({
        sourcePersonId: review.source.id,
        targetPersonId: review.target.id,
        reason,
        reviewedSourceUpdatedAt: review.source.updatedAt,
        reviewedTargetUpdatedAt: review.target.updatedAt,
      }),
    });
  },
  listMerges(status: "ACTIVE" | "REVERTED" | "" = "", page = 1, pageSize = 25) {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (status) params.set("status", status);
    return requestPage<PersonMergeRecord>(`/people/merges?${params}`);
  },
  revertMerge(mergeId: string, reason: string) {
    return request(`/people/merges/${encoded(mergeId)}/revert`, { method: "POST", body: json({ reason }) });
  },
};

export function getPeopleError(error: unknown): PeopleApiError {
  return error instanceof PeopleApiError
    ? error
    : new PeopleApiError("An unexpected error occurred. Please try again.", 500, "UNEXPECTED_ERROR");
}
