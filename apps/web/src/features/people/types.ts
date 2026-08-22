export type PersonStatus = "ACTIVE" | "INACTIVE" | "DECEASED" | "MERGED";
export type RequestStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";
export type HouseholdStatus = "ACTIVE" | "RELOCATED" | "DISSOLVED" | "ARCHIVED";
export type HouseholdRelationship =
  | "HEAD"
  | "SPOUSE"
  | "CHILD"
  | "PARENT"
  | "SIBLING"
  | "GRANDPARENT"
  | "GRANDCHILD"
  | "RELATIVE"
  | "NON_RELATIVE"
  | "OTHER";
export type IntakeChannel = "WALK_IN" | "STAFF_ASSISTED";

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ResidentProfileSummary {
  residentNumber: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface PersonName {
  id: string;
  legalFirstName: string | null;
  legalMiddleName?: string | null;
  legalLastName: string | null;
  legalSuffix?: string | null;
  unstructuredName: string | null;
}

export interface PersonSummary extends PersonName {
  status: PersonStatus;
  mergedIntoPersonId: string | null;
  mergedInto?: PersonName | null;
  residentProfile: ResidentProfileSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface Address {
  id?: string;
  unitOrHouseNumber?: string | null;
  buildingName?: string | null;
  street?: string | null;
  sitio?: string | null;
  purok?: string | null;
  barangayPsgcCode?: string | null;
  cityMunicipalityPsgcCode?: string | null;
  provincePsgcCode?: string | null;
  regionPsgcCode?: string | null;
  postalCode?: string | null;
  additionalDirections?: string | null;
}

export interface ContactSummary {
  id: string;
  type: "MOBILE" | "EMAIL" | "LANDLINE";
  maskedValue: string;
  isPrimary: boolean;
  verifiedAt: string | null;
}

export interface PersonAddress {
  id: string;
  type: string;
  verificationStatus: string;
  address: Address;
}

export interface HouseholdMembershipSummary {
  id: string;
  relationshipToHead: HouseholdRelationship;
  household: { id: string; householdNumber: string };
}

export interface PersonDetail extends PersonSummary {
  birthDate?: string | null;
  sexAtBirth?: "FEMALE" | "MALE" | "INTERSEX" | "NOT_RECORDED" | null;
  placeOfBirth?: string | null;
  civilStatus?: string | null;
  citizenship?: string | null;
  contacts?: ContactSummary[];
  addresses?: PersonAddress[];
  householdMemberships?: HouseholdMembershipSummary[];
}

export interface PersonMutationResult {
  person: PersonSummary;
  possibleDuplicates: Array<PersonName & { birthDate: string | null; status: PersonStatus }>;
}

export interface PersonInput {
  legalFirstName?: string;
  legalMiddleName?: string;
  legalLastName?: string;
  legalSuffix?: string;
  unstructuredName?: string;
  birthDate?: string;
  sexAtBirth?: "FEMALE" | "MALE" | "INTERSEX" | "NOT_RECORDED";
  placeOfBirth?: string;
  civilStatus?: string;
  citizenship?: string;
}

export interface ContactRecord extends ContactSummary {
  verificationMethod: string | null;
  invalidatedAt: string | null;
  invalidationReason: string | null;
  validFrom: string;
  validTo: string | null;
  source: string;
  createdAt: string;
}

export interface HouseholdMember {
  id: string;
  relationshipToHead: HouseholdRelationship;
  joinedAt: string;
  person: PersonName;
}

export interface Household {
  id: string;
  householdNumber: string;
  status: HouseholdStatus;
  address: Address;
  members: HouseholdMember[];
}

export interface EvidenceRecord {
  id: string;
  evidenceType: string;
  issuingAuthority: string | null;
  maskedDocumentNumber: string | null;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  issuedAt: string | null;
  expiresAt: string | null;
  status: string;
  createdAt: string;
}

export interface ClassificationDefinition {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  sensitivity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  requiresEvidence: boolean;
  active: boolean;
}

export type ClassificationSensitivity = ClassificationDefinition["sensitivity"];

export interface ResidencyAssessment {
  id: string;
  result: "CONFIRMED_NON_RESIDENT" | "INSUFFICIENT_EVIDENCE";
  reasonCode: string;
  notes: string | null;
  assessedAt: string;
  assessedByAccountId: string;
  registrationRequestId: string | null;
}

export interface PersonClassification {
  id: string;
  status: "PENDING" | "VERIFIED" | "REVOKED" | "EXPIRED";
  validFrom: string;
  validUntil: string | null;
  verifiedAt: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
  classification: ClassificationDefinition;
  evidence: EvidenceRecord[];
  createdAt: string;
}

export interface RegistrationListItem {
  id: string;
  status: RequestStatus;
  submissionChannel: IntakeChannel;
  submittedAt: string | null;
  applicantPerson: PersonName;
}

export interface RegistrationDetail {
  id: string;
  status: RequestStatus;
  submissionChannel: IntakeChannel;
  residentSince: string;
  submittedByAccountId: string | null;
  receivedByAccountId: string | null;
  submittedAt: string | null;
  reviewedByAccountId: string | null;
  reviewedAt: string | null;
  decisionReasonCode: string | null;
  reviewNotes: string | null;
  resultingResidentProfileId: string | null;
  createdAt: string;
  updatedAt: string;
  applicantPerson: PersonName & {
    birthDate: string | null;
    sexAtBirth: string | null;
    status: PersonStatus;
    residentProfile: ResidentProfileSummary | null;
  };
  account: {
    id: string;
    status: string;
    identityStatus: string;
    mfaStatus: string;
    personLinks: Array<{ personId: string }>;
  } | null;
  proposedAddress: Address;
  proposedHouseholdId: string | null;
  proposedHousehold: { id: string; householdNumber: string; status: HouseholdStatus } | null;
  proposedHouseholdRelationship: HouseholdRelationship | null;
  evidence: EvidenceRecord[];
  assessments: Array<{
    id: string;
    result: "VERIFIED_RESIDENT" | "CONFIRMED_NON_RESIDENT" | "INSUFFICIENT_EVIDENCE";
    reasonCode: string;
    notes: string | null;
    assessedAt: string;
    assessedByAccountId: string;
  }>;
}

export interface ResidentUpdateListItem {
  id: string;
  status: Exclude<RequestStatus, "DRAFT">;
  reason: string;
  submissionChannel: IntakeChannel;
  submittedAt: string;
  reviewedAt: string | null;
  person: PersonName;
}

export interface ResidentUpdateDetail {
  id: string;
  personId: string;
  requestedChanges: Record<string, unknown>;
  reason: string;
  submissionChannel: IntakeChannel;
  status: Exclude<RequestStatus, "DRAFT">;
  submittedByAccountId: string;
  submittedAt: string;
  reviewedByAccountId: string | null;
  reviewedAt: string | null;
  decisionReasonCode: string | null;
  reviewNotes: string | null;
  evidence: EvidenceRecord[];
}

export interface MergePersonSummary extends PersonName {
  birthDate: string | null;
  status: PersonStatus;
  updatedAt: string;
  residentProfile: ResidentProfileSummary | null;
  _count: Record<string, number>;
  activeOfficialAssignments: number;
}

export interface MergeReview {
  source: MergePersonSummary;
  target: MergePersonSummary;
  blockers: string[];
  downstreamImpact: Array<{
    module: string;
    available: boolean;
    affectedRecordCount: number | null;
    note: string;
  }>;
  mergeBehavior: string;
}

export interface PersonMergeRecord {
  id: string;
  reason: string;
  mergedByAccountId: string;
  mergedAt: string;
  revertedByAccountId: string | null;
  revertedAt: string | null;
  revertReason: string | null;
  sourcePerson: PersonName & { status: PersonStatus };
  targetPerson: PersonName & { status: PersonStatus };
}
