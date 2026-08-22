-- Staff-side critical security, lifecycle, and audit controls.

CREATE TYPE "AccessControlChangeType" AS ENUM (
  'ROLE_PERMISSIONS_REPLACE',
  'ASSIGNMENT_ROLE_GRANT',
  'ASSIGNMENT_ROLE_REVOKE',
  'PERMISSION_OVERRIDE_GRANT',
  'PERMISSION_OVERRIDE_REVOKE'
);

CREATE TYPE "AccessControlChangeStatus" AS ENUM (
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED'
);

ALTER TABLE "Person"
ADD CONSTRAINT "Person_mergedIntoPersonId_fkey"
FOREIGN KEY ("mergedIntoPersonId") REFERENCES "Person"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AuthSession"
ADD COLUMN "mfaVerifiedAt" TIMESTAMP(3);

ALTER TABLE "OfficialAssignment"
ADD COLUMN "suspendedAt" TIMESTAMP(3),
ADD COLUMN "suspendedByAccountId" UUID,
ADD COLUMN "suspensionReason" VARCHAR(500),
ADD COLUMN "lastResumedAt" TIMESTAMP(3),
ADD COLUMN "lastResumedByAccountId" UUID,
ADD COLUMN "endReason" VARCHAR(500);

ALTER TABLE "AuditEvent"
ADD COLUMN "officialAssignmentIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "actingPositionCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "authorizationPermissionCode" VARCHAR(120),
ADD COLUMN "authorizationScopeType" "ScopeType",
ADD COLUMN "authorizationScopeValue" VARCHAR(160);

CREATE TABLE "MfaCredential" (
  "accountId" UUID NOT NULL,
  "secretCiphertext" VARCHAR(500) NOT NULL,
  "recoveryCodeHashes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "confirmedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MfaCredential_pkey" PRIMARY KEY ("accountId")
);

CREATE TABLE "PersonMerge" (
  "id" UUID NOT NULL,
  "sourcePersonId" UUID NOT NULL,
  "targetPersonId" UUID NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "sourceSnapshot" JSONB NOT NULL,
  "mergedByAccountId" UUID NOT NULL,
  "mergedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revertedByAccountId" UUID,
  "revertedAt" TIMESTAMP(3),
  "revertReason" VARCHAR(1000),
  CONSTRAINT "PersonMerge_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PersonMerge_distinct_people" CHECK ("sourcePersonId" <> "targetPersonId")
);

CREATE TABLE "AccessControlChangeRequest" (
  "id" UUID NOT NULL,
  "type" "AccessControlChangeType" NOT NULL,
  "status" "AccessControlChangeStatus" NOT NULL DEFAULT 'PENDING',
  "targetId" UUID NOT NULL,
  "payload" JSONB NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "requestedByAccountId" UUID NOT NULL,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedByAccountId" UUID,
  "reviewedAt" TIMESTAMP(3),
  "reviewReason" VARCHAR(1000),
  "appliedAt" TIMESTAMP(3),
  CONSTRAINT "AccessControlChangeRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PersonMerge_sourcePersonId_revertedAt_idx"
ON "PersonMerge"("sourcePersonId", "revertedAt");

CREATE INDEX "PersonMerge_targetPersonId_revertedAt_idx"
ON "PersonMerge"("targetPersonId", "revertedAt");

CREATE UNIQUE INDEX "PersonMerge_one_active_source"
ON "PersonMerge"("sourcePersonId") WHERE "revertedAt" IS NULL;

CREATE INDEX "AccessControlChangeRequest_status_requestedAt_idx"
ON "AccessControlChangeRequest"("status", "requestedAt");

CREATE INDEX "AccessControlChangeRequest_type_targetId_status_idx"
ON "AccessControlChangeRequest"("type", "targetId", "status");

ALTER TABLE "MfaCredential"
ADD CONSTRAINT "MfaCredential_accountId_fkey"
FOREIGN KEY ("accountId") REFERENCES "Account"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PersonMerge"
ADD CONSTRAINT "PersonMerge_sourcePersonId_fkey"
FOREIGN KEY ("sourcePersonId") REFERENCES "Person"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PersonMerge"
ADD CONSTRAINT "PersonMerge_targetPersonId_fkey"
FOREIGN KEY ("targetPersonId") REFERENCES "Person"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
