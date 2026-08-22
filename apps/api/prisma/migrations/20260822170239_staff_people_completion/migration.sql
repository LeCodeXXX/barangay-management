-- Remaining staff-side people, evidence, account administration, and RBAC lifecycle controls.

ALTER TYPE "MfaStatus" ADD VALUE IF NOT EXISTS 'RECOVERY_REQUIRED';
ALTER TYPE "AccessControlChangeType" ADD VALUE IF NOT EXISTS 'ASSIGNMENT_ROLE_SCOPES_REPLACE';
ALTER TYPE "AccessControlChangeType" ADD VALUE IF NOT EXISTS 'ASSIGNMENT_ROLE_RESTORE';

CREATE TYPE "EvidenceStatus" AS ENUM ('ACTIVE', 'REPLACED', 'EXPIRED', 'INVALIDATED');
CREATE TYPE "RoleConflictMode" AS ENUM ('SAME_ASSIGNMENT', 'SAME_ACCOUNT');

ALTER TABLE "PersonContact"
ALTER COLUMN "value" DROP NOT NULL,
ADD COLUMN "valueCiphertext" VARCHAR(1000),
ADD COLUMN "maskedValue" VARCHAR(320),
ADD COLUMN "verifiedByAccountId" UUID,
ADD COLUMN "verificationMethod" VARCHAR(80),
ADD COLUMN "invalidatedAt" TIMESTAMP(3),
ADD COLUMN "invalidatedByAccountId" UUID,
ADD COLUMN "invalidationReason" VARCHAR(500),
ADD COLUMN "createdByAccountId" UUID;

DROP INDEX "PersonContact_personId_validTo_idx";
CREATE INDEX "PersonContact_personId_type_validTo_idx" ON "PersonContact"("personId", "type", "validTo");
CREATE UNIQUE INDEX "PersonContact_one_primary_per_type"
ON "PersonContact"("personId", "type") WHERE "validTo" IS NULL AND "isPrimary" = true;
CREATE UNIQUE INDEX "PersonContact_one_active_value_per_type"
ON "PersonContact"("personId", "type", "normalizedValueHash") WHERE "validTo" IS NULL;
ALTER TABLE "PersonContact" ADD CONSTRAINT "PersonContact_has_protected_or_legacy_value"
CHECK ("valueCiphertext" IS NOT NULL OR "value" IS NOT NULL);

ALTER TABLE "Household"
ADD COLUMN "statusReason" VARCHAR(500),
ADD COLUMN "statusChangedAt" TIMESTAMP(3),
ADD COLUMN "statusChangedByAccountId" UUID;

ALTER TABLE "HouseholdMember"
ADD COLUMN "relationshipChangedAt" TIMESTAMP(3),
ADD COLUMN "relationshipChangedByAccountId" UUID,
ADD COLUMN "relationshipChangeReason" VARCHAR(500);

CREATE TABLE "HouseholdAddressHistory" (
  "id" UUID NOT NULL,
  "householdId" UUID NOT NULL,
  "addressId" UUID NOT NULL,
  "validFrom" DATE NOT NULL,
  "validTo" DATE NOT NULL,
  "relocationReason" VARCHAR(500) NOT NULL,
  "changedByAccountId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HouseholdAddressHistory_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HouseholdAddressHistory_valid_dates" CHECK ("validTo" > "validFrom")
);

CREATE INDEX "HouseholdAddressHistory_householdId_validTo_idx"
ON "HouseholdAddressHistory"("householdId", "validTo");

ALTER TABLE "HouseholdAddressHistory" ADD CONSTRAINT "HouseholdAddressHistory_householdId_fkey"
FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "HouseholdAddressHistory" ADD CONSTRAINT "HouseholdAddressHistory_addressId_fkey"
FOREIGN KEY ("addressId") REFERENCES "Address"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ClassificationDefinition"
ADD COLUMN "createdByAccountId" UUID,
ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "ClassificationDefinition" ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "PersonClassification"
ADD COLUMN "verifiedAt" TIMESTAMP(3),
ADD COLUMN "createdByAccountId" UUID,
ADD COLUMN "revokedByAccountId" UUID,
ADD COLUMN "revokedAt" TIMESTAMP(3),
ADD COLUMN "revocationReason" VARCHAR(500);

DROP INDEX "PersonClassification_personId_status_idx";
CREATE INDEX "PersonClassification_personId_classificationId_status_idx"
ON "PersonClassification"("personId", "classificationId", "status");
CREATE INDEX "PersonClassification_status_validUntil_idx"
ON "PersonClassification"("status", "validUntil");
CREATE UNIQUE INDEX "PersonClassification_one_current_assignment"
ON "PersonClassification"("personId", "classificationId") WHERE "status" IN ('PENDING', 'VERIFIED');

ALTER TABLE "VerificationEvidence"
ADD COLUMN "residentUpdateRequestId" UUID,
ADD COLUMN "personClassificationId" UUID,
ADD COLUMN "status" "EvidenceStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "replacedByEvidenceId" UUID,
ADD COLUMN "statusChangedByAccountId" UUID,
ADD COLUMN "statusChangedAt" TIMESTAMP(3),
ADD COLUMN "statusReason" VARCHAR(500);

CREATE UNIQUE INDEX "VerificationEvidence_replacedByEvidenceId_key"
ON "VerificationEvidence"("replacedByEvidenceId");
CREATE INDEX "VerificationEvidence_residentUpdateRequestId_idx"
ON "VerificationEvidence"("residentUpdateRequestId");
CREATE INDEX "VerificationEvidence_personClassificationId_status_idx"
ON "VerificationEvidence"("personClassificationId", "status");
CREATE INDEX "VerificationEvidence_status_expiresAt_idx"
ON "VerificationEvidence"("status", "expiresAt");

ALTER TABLE "VerificationEvidence" DROP CONSTRAINT "VerificationEvidence_one_parent";
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_one_parent"
CHECK (num_nonnulls("identityVerificationId", "registrationRequestId", "residentUpdateRequestId", "personClassificationId") = 1);
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_not_self_replacement"
CHECK ("replacedByEvidenceId" IS NULL OR "replacedByEvidenceId" <> "id");
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_replacedByEvidenceId_fkey"
FOREIGN KEY ("replacedByEvidenceId") REFERENCES "VerificationEvidence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_personClassificationId_fkey"
FOREIGN KEY ("personClassificationId") REFERENCES "PersonClassification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ResidentUpdateRequest" (
  "id" UUID NOT NULL,
  "personId" UUID NOT NULL,
  "requestedChanges" JSONB NOT NULL,
  "expectedState" JSONB NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "submissionChannel" "IntakeChannel" NOT NULL,
  "status" "RequestStatus" NOT NULL DEFAULT 'SUBMITTED',
  "submittedByAccountId" UUID NOT NULL,
  "receivedByAccountId" UUID,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedByAccountId" UUID,
  "reviewedAt" TIMESTAMP(3),
  "decisionReasonCode" VARCHAR(80),
  "reviewNotes" VARCHAR(1000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ResidentUpdateRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ResidentUpdateRequest_status_submittedAt_idx"
ON "ResidentUpdateRequest"("status", "submittedAt");
CREATE INDEX "ResidentUpdateRequest_personId_status_idx"
ON "ResidentUpdateRequest"("personId", "status");
CREATE UNIQUE INDEX "ResidentUpdateRequest_one_open_per_person"
ON "ResidentUpdateRequest"("personId") WHERE "status" IN ('SUBMITTED', 'UNDER_REVIEW');
ALTER TABLE "ResidentUpdateRequest" ADD CONSTRAINT "ResidentUpdateRequest_personId_fkey"
FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_residentUpdateRequestId_fkey"
FOREIGN KEY ("residentUpdateRequestId") REFERENCES "ResidentUpdateRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Account"
ADD COLUMN "statusChangedAt" TIMESTAMP(3),
ADD COLUMN "statusChangedByAccountId" UUID,
ADD COLUMN "statusReason" VARCHAR(500),
ADD COLUMN "closedAt" TIMESTAMP(3),
ADD COLUMN "recoveryRequiredAt" TIMESTAMP(3),
ADD COLUMN "recoveryRequiredByAccountId" UUID,
ADD COLUMN "recoveryReason" VARCHAR(500);

ALTER TABLE "AuthSession" ADD COLUMN "revokedByAccountId" UUID;

ALTER TABLE "Position"
ADD COLUMN "deactivatedAt" TIMESTAMP(3),
ADD COLUMN "deactivatedByAccountId" UUID,
ADD COLUMN "deactivationReason" VARCHAR(500);

ALTER TABLE "Role"
ADD COLUMN "deactivatedAt" TIMESTAMP(3),
ADD COLUMN "deactivatedByAccountId" UUID,
ADD COLUMN "deactivationReason" VARCHAR(500);

ALTER TABLE "AssignmentRole"
ADD COLUMN "suspendedAt" TIMESTAMP(3),
ADD COLUMN "suspendedByAccountId" UUID,
ADD COLUMN "suspensionReason" VARCHAR(500),
ADD COLUMN "restoredAt" TIMESTAMP(3),
ADD COLUMN "restoredByAccountId" UUID;

DROP INDEX "AssignmentRole_one_active_role_grant";
CREATE UNIQUE INDEX "AssignmentRole_one_current_role_grant"
ON "AssignmentRole"("officialAssignmentId", "roleId") WHERE "status" IN ('ACTIVE', 'SUSPENDED');

CREATE TABLE "RoleConflictPolicy" (
  "id" UUID NOT NULL,
  "firstRoleId" UUID NOT NULL,
  "secondRoleId" UUID NOT NULL,
  "mode" "RoleConflictMode" NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdByAccountId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deactivatedByAccountId" UUID,
  "deactivatedAt" TIMESTAMP(3),
  "deactivationReason" VARCHAR(500),
  CONSTRAINT "RoleConflictPolicy_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RoleConflictPolicy_distinct_roles" CHECK ("firstRoleId"::text < "secondRoleId"::text)
);

CREATE UNIQUE INDEX "RoleConflictPolicy_firstRoleId_secondRoleId_mode_key"
ON "RoleConflictPolicy"("firstRoleId", "secondRoleId", "mode");
CREATE INDEX "RoleConflictPolicy_active_mode_idx" ON "RoleConflictPolicy"("active", "mode");
ALTER TABLE "RoleConflictPolicy" ADD CONSTRAINT "RoleConflictPolicy_firstRoleId_fkey"
FOREIGN KEY ("firstRoleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RoleConflictPolicy" ADD CONSTRAINT "RoleConflictPolicy_secondRoleId_fkey"
FOREIGN KEY ("secondRoleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
