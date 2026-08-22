export type IdentityVerificationStatus = "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED" | "EXPIRED";
export type IdentityVerificationPurpose = "ACCOUNT_LINK" | "OFFICIAL_ASSIGNMENT" | "GENERAL_IDENTITY";

export interface IdentityPersonSummary {
  id: string;
  legalFirstName: string | null;
  legalMiddleName?: string | null;
  legalLastName: string | null;
  legalSuffix?: string | null;
  unstructuredName: string | null;
  status: string;
}

export interface IdentityVerificationSummary {
  id: string;
  purpose: IdentityVerificationPurpose;
  status: IdentityVerificationStatus;
  verificationMethod: string;
  submittedAt: string;
  reviewedAt: string | null;
  expiresAt: string | null;
  person: IdentityPersonSummary;
  account: { id: string; status: string; identityStatus: string; mfaStatus: string } | null;
  _count: { evidence: number };
}

export interface IdentityEvidence {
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
  replacedByEvidenceId: string | null;
  statusChangedAt: string | null;
  statusReason: string | null;
  createdAt: string;
}

export interface IdentityVerificationDetail extends Omit<IdentityVerificationSummary, "person" | "account" | "_count"> {
  reviewedByAccountId: string | null;
  rejectionReasonCode: string | null;
  reviewNotes: string | null;
  person: IdentityPersonSummary & { birthDate: string | null };
  account: (NonNullable<IdentityVerificationSummary["account"]> & {
    personLinks: Array<{ personId: string }>;
  }) | null;
  evidence: IdentityEvidence[];
}

export interface IdentityPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}
