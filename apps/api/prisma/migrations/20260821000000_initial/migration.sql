-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PersonStatus" AS ENUM ('ACTIVE', 'DECEASED', 'ARCHIVED', 'MERGED');

-- CreateEnum
CREATE TYPE "DataSource" AS ENUM ('SELF_DECLARED', 'STAFF_ENTERED', 'IMPORTED', 'DOCUMENT_VERIFIED');

-- CreateEnum
CREATE TYPE "SexAtBirth" AS ENUM ('FEMALE', 'MALE', 'INTERSEX', 'NOT_RECORDED');

-- CreateEnum
CREATE TYPE "ContactType" AS ENUM ('MOBILE', 'EMAIL', 'LANDLINE');

-- CreateEnum
CREATE TYPE "AddressType" AS ENUM ('CURRENT_RESIDENCE', 'PERMANENT', 'MAILING', 'FORMER');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "VerificationPurpose" AS ENUM ('ACCOUNT_LINK', 'OFFICIAL_ASSIGNMENT', 'GENERAL_IDENTITY');

-- CreateEnum
CREATE TYPE "ResidencyAssessmentResult" AS ENUM ('VERIFIED_RESIDENT', 'CONFIRMED_NON_RESIDENT', 'INSUFFICIENT_EVIDENCE');

-- CreateEnum
CREATE TYPE "ResidentProfileStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ResidencyPeriodStatus" AS ENUM ('ACTIVE', 'ENDED', 'VOID');

-- CreateEnum
CREATE TYPE "ResidencyEndReason" AS ENUM ('MOVED_OUT', 'TRANSFERRED', 'DECEASED', 'CORRECTION', 'OTHER');

-- CreateEnum
CREATE TYPE "HouseholdStatus" AS ENUM ('ACTIVE', 'RELOCATED', 'DISSOLVED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "HouseholdRelationship" AS ENUM ('HEAD', 'SPOUSE', 'CHILD', 'PARENT', 'SIBLING', 'GRANDPARENT', 'GRANDCHILD', 'RELATIVE', 'NON_RELATIVE', 'OTHER');

-- CreateEnum
CREATE TYPE "ClassificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "IntakeChannel" AS ENUM ('APP', 'WALK_IN', 'STAFF_ASSISTED', 'PHONE', 'OTHER');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DISABLED', 'CLOSED');

-- CreateEnum
CREATE TYPE "MfaStatus" AS ENUM ('NOT_ENROLLED', 'ENROLLED', 'RECOVERY_REQUIRED');

-- CreateEnum
CREATE TYPE "AccountIdentifierType" AS ENUM ('EMAIL', 'MOBILE');

-- CreateEnum
CREATE TYPE "AccountPersonLinkStatus" AS ENUM ('PENDING', 'ACTIVE', 'REVOKED');

-- CreateEnum
CREATE TYPE "OfficialAssignmentStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'ENDED', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AssignmentRoleStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'ENDED', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "PermissionEffect" AS ENUM ('ALLOW', 'DENY');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ScopeType" AS ENUM ('BARANGAY', 'PUROK', 'PROGRAM', 'COMMITTEE', 'MODULE', 'RECORD', 'SHIFT');

-- CreateTable
CREATE TABLE "Person" (
    "id" UUID NOT NULL,
    "legalFirstName" VARCHAR(100),
    "legalMiddleName" VARCHAR(100),
    "legalLastName" VARCHAR(100),
    "legalSuffix" VARCHAR(30),
    "unstructuredName" VARCHAR(300),
    "normalizedName" VARCHAR(300) NOT NULL,
    "birthDate" DATE,
    "sexAtBirth" "SexAtBirth",
    "placeOfBirth" VARCHAR(200),
    "civilStatus" VARCHAR(40),
    "citizenship" VARCHAR(80),
    "status" "PersonStatus" NOT NULL DEFAULT 'ACTIVE',
    "mergedIntoPersonId" UUID,
    "source" "DataSource" NOT NULL,
    "createdByAccountId" UUID,
    "updatedByAccountId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonContact" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "type" "ContactType" NOT NULL,
    "value" VARCHAR(320) NOT NULL,
    "normalizedValueHash" VARCHAR(64) NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validTo" TIMESTAMP(3),
    "source" "DataSource" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Address" (
    "id" UUID NOT NULL,
    "unitOrHouseNumber" VARCHAR(80),
    "buildingName" VARCHAR(120),
    "street" VARCHAR(150),
    "sitio" VARCHAR(100),
    "purok" VARCHAR(100),
    "barangayPsgcCode" VARCHAR(10),
    "cityMunicipalityPsgcCode" VARCHAR(10),
    "provincePsgcCode" VARCHAR(10),
    "regionPsgcCode" VARCHAR(10),
    "postalCode" VARCHAR(10),
    "additionalDirections" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonAddress" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "addressId" UUID NOT NULL,
    "type" "AddressType" NOT NULL,
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedByAccountId" UUID,
    "verifiedAt" TIMESTAMP(3),
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validTo" TIMESTAMP(3),

    CONSTRAINT "PersonAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdentityVerification" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "accountId" UUID,
    "purpose" "VerificationPurpose" NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verificationMethod" VARCHAR(80) NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedByAccountId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReasonCode" VARCHAR(80),
    "reviewNotes" VARCHAR(1000),
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "IdentityVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResidencyAssessment" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "registrationRequestId" UUID,
    "result" "ResidencyAssessmentResult" NOT NULL,
    "assessedByAccountId" UUID NOT NULL,
    "assessedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reasonCode" VARCHAR(80) NOT NULL,
    "notes" VARCHAR(1000),

    CONSTRAINT "ResidencyAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResidentProfile" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "residentNumber" VARCHAR(40) NOT NULL,
    "status" "ResidentProfileStatus" NOT NULL DEFAULT 'ACTIVE',
    "firstVerifiedAt" TIMESTAMP(3) NOT NULL,
    "createdByAccountId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResidentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResidencyPeriod" (
    "id" UUID NOT NULL,
    "residentProfileId" UUID NOT NULL,
    "addressId" UUID NOT NULL,
    "startedAt" DATE NOT NULL,
    "endedAt" DATE,
    "status" "ResidencyPeriodStatus" NOT NULL DEFAULT 'ACTIVE',
    "endReason" "ResidencyEndReason",
    "verifiedByAccountId" UUID NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" VARCHAR(1000),

    CONSTRAINT "ResidencyPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Household" (
    "id" UUID NOT NULL,
    "householdNumber" VARCHAR(40) NOT NULL,
    "addressId" UUID NOT NULL,
    "status" "HouseholdStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdByAccountId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Household_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HouseholdMember" (
    "id" UUID NOT NULL,
    "householdId" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "relationshipToHead" "HouseholdRelationship" NOT NULL,
    "joinedAt" DATE NOT NULL,
    "leftAt" DATE,
    "createdByAccountId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HouseholdMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassificationDefinition" (
    "id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500),
    "sensitivity" "RiskLevel" NOT NULL,
    "requiresEvidence" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ClassificationDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonClassification" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "classificationId" UUID NOT NULL,
    "status" "ClassificationStatus" NOT NULL DEFAULT 'PENDING',
    "validFrom" DATE NOT NULL,
    "validUntil" DATE,
    "verifiedByAccountId" UUID,
    "verificationEvidenceId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonClassification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationEvidence" (
    "id" UUID NOT NULL,
    "identityVerificationId" UUID,
    "registrationRequestId" UUID,
    "evidenceType" VARCHAR(80) NOT NULL,
    "issuingAuthority" VARCHAR(120),
    "maskedDocumentNumber" VARCHAR(80),
    "storageObjectKey" VARCHAR(500) NOT NULL,
    "originalFileName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "checksum" VARCHAR(64) NOT NULL,
    "issuedAt" DATE,
    "expiresAt" DATE,
    "uploadedByAccountId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResidentRegistrationRequest" (
    "id" UUID NOT NULL,
    "applicantPersonId" UUID NOT NULL,
    "accountId" UUID,
    "proposedAddressId" UUID NOT NULL,
    "proposedHouseholdId" UUID,
    "proposedHouseholdRelationship" "HouseholdRelationship",
    "submissionChannel" "IntakeChannel" NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedByAccountId" UUID,
    "receivedByAccountId" UUID,
    "submittedAt" TIMESTAMP(3),
    "reviewedByAccountId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "decisionReasonCode" VARCHAR(80),
    "reviewNotes" VARCHAR(1000),
    "resultingResidentProfileId" UUID,
    "residentSince" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResidentRegistrationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" UUID NOT NULL,
    "status" "AccountStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "passwordHash" TEXT NOT NULL,
    "passwordChangedAt" TIMESTAMP(3),
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "securityVersion" INTEGER NOT NULL DEFAULT 1,
    "identityStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "mfaStatus" "MfaStatus" NOT NULL DEFAULT 'NOT_ENROLLED',
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountIdentifier" (
    "id" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "type" "AccountIdentifierType" NOT NULL,
    "value" VARCHAR(320) NOT NULL,
    "normalizedValue" VARCHAR(320) NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountIdentifier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountPersonLink" (
    "id" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "status" "AccountPersonLinkStatus" NOT NULL DEFAULT 'PENDING',
    "linkedByAccountId" UUID,
    "linkedAt" TIMESTAMP(3),
    "unlinkedByAccountId" UUID,
    "unlinkedAt" TIMESTAMP(3),
    "unlinkReason" VARCHAR(500),

    CONSTRAINT "AccountPersonLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthSession" (
    "id" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "tokenFamilyId" UUID NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "rotatedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "revocationReason" VARCHAR(200),
    "ipAddress" VARCHAR(64),
    "userAgent" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Position" (
    "id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Position_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500),
    "requiresMfa" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" UUID NOT NULL,
    "code" VARCHAR(120) NOT NULL,
    "module" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "riskLevel" "RiskLevel" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PositionDefaultRole" (
    "positionId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "createdByAccountId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PositionDefaultRole_pkey" PRIMARY KEY ("positionId","roleId")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "effect" "PermissionEffect" NOT NULL DEFAULT 'ALLOW',

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "OfficialAssignment" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "positionId" UUID NOT NULL,
    "status" "OfficialAssignmentStatus" NOT NULL DEFAULT 'PENDING',
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "sourceOfAuthority" VARCHAR(200),
    "notes" VARCHAR(1000),
    "createdByAccountId" UUID NOT NULL,
    "approvedByAccountId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "revocationReason" VARCHAR(500),

    CONSTRAINT "OfficialAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssignmentRole" (
    "id" UUID NOT NULL,
    "officialAssignmentId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "status" "AssignmentRoleStatus" NOT NULL DEFAULT 'ACTIVE',
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "grantedByAccountId" UUID NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedByAccountId" UUID,
    "revokedAt" TIMESTAMP(3),
    "revocationReason" VARCHAR(500),

    CONSTRAINT "AssignmentRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssignmentRoleScope" (
    "id" UUID NOT NULL,
    "assignmentRoleId" UUID NOT NULL,
    "scopeType" "ScopeType" NOT NULL,
    "scopeValue" VARCHAR(160) NOT NULL,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdByAccountId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssignmentRoleScope_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssignmentPermissionOverride" (
    "id" UUID NOT NULL,
    "officialAssignmentId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "effect" "PermissionEffect" NOT NULL,
    "scopeType" "ScopeType" NOT NULL,
    "scopeValue" VARCHAR(160) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "createdByAccountId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedByAccountId" UUID,
    "revokedAt" TIMESTAMP(3),
    "revocationReason" VARCHAR(500),

    CONSTRAINT "AssignmentPermissionOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" UUID NOT NULL,
    "actorAccountId" UUID,
    "actorPersonId" UUID,
    "officialAssignmentId" UUID,
    "actingRoleCodes" TEXT[],
    "actingPositionCode" VARCHAR(80),
    "subjectPersonId" UUID,
    "action" VARCHAR(160) NOT NULL,
    "targetType" VARCHAR(100) NOT NULL,
    "targetId" VARCHAR(100) NOT NULL,
    "intakeChannel" "IntakeChannel",
    "contextType" VARCHAR(100),
    "contextId" VARCHAR(100),
    "oldValue" JSONB,
    "newValue" JSONB,
    "reason" VARCHAR(1000),
    "ipAddress" VARCHAR(64),
    "userAgent" VARCHAR(500),
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Person_normalizedName_birthDate_idx" ON "Person"("normalizedName", "birthDate");

-- CreateIndex
CREATE INDEX "Person_status_idx" ON "Person"("status");

-- CreateIndex
CREATE INDEX "PersonContact_personId_validTo_idx" ON "PersonContact"("personId", "validTo");

-- CreateIndex
CREATE INDEX "PersonContact_normalizedValueHash_idx" ON "PersonContact"("normalizedValueHash");

-- CreateIndex
CREATE INDEX "PersonAddress_personId_type_validTo_idx" ON "PersonAddress"("personId", "type", "validTo");

-- CreateIndex
CREATE INDEX "IdentityVerification_personId_status_idx" ON "IdentityVerification"("personId", "status");

-- CreateIndex
CREATE INDEX "IdentityVerification_accountId_status_idx" ON "IdentityVerification"("accountId", "status");

-- CreateIndex
CREATE INDEX "ResidencyAssessment_personId_assessedAt_idx" ON "ResidencyAssessment"("personId", "assessedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ResidentProfile_personId_key" ON "ResidentProfile"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "ResidentProfile_residentNumber_key" ON "ResidentProfile"("residentNumber");

-- CreateIndex
CREATE INDEX "ResidentProfile_status_idx" ON "ResidentProfile"("status");

-- CreateIndex
CREATE INDEX "ResidencyPeriod_residentProfileId_status_idx" ON "ResidencyPeriod"("residentProfileId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Household_householdNumber_key" ON "Household"("householdNumber");

-- CreateIndex
CREATE INDEX "Household_status_idx" ON "Household"("status");

-- CreateIndex
CREATE INDEX "HouseholdMember_householdId_leftAt_idx" ON "HouseholdMember"("householdId", "leftAt");

-- CreateIndex
CREATE INDEX "HouseholdMember_personId_leftAt_idx" ON "HouseholdMember"("personId", "leftAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClassificationDefinition_code_key" ON "ClassificationDefinition"("code");

-- CreateIndex
CREATE INDEX "PersonClassification_personId_status_idx" ON "PersonClassification"("personId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationEvidence_storageObjectKey_key" ON "VerificationEvidence"("storageObjectKey");

-- CreateIndex
CREATE INDEX "VerificationEvidence_identityVerificationId_idx" ON "VerificationEvidence"("identityVerificationId");

-- CreateIndex
CREATE INDEX "VerificationEvidence_registrationRequestId_idx" ON "VerificationEvidence"("registrationRequestId");

-- CreateIndex
CREATE INDEX "ResidentRegistrationRequest_status_submittedAt_idx" ON "ResidentRegistrationRequest"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "ResidentRegistrationRequest_applicantPersonId_idx" ON "ResidentRegistrationRequest"("applicantPersonId");

-- CreateIndex
CREATE INDEX "Account_status_idx" ON "Account"("status");

-- CreateIndex
CREATE UNIQUE INDEX "AccountIdentifier_normalizedValue_key" ON "AccountIdentifier"("normalizedValue");

-- CreateIndex
CREATE INDEX "AccountIdentifier_accountId_idx" ON "AccountIdentifier"("accountId");

-- CreateIndex
CREATE INDEX "AccountPersonLink_accountId_status_idx" ON "AccountPersonLink"("accountId", "status");

-- CreateIndex
CREATE INDEX "AccountPersonLink_personId_status_idx" ON "AccountPersonLink"("personId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AuthSession_tokenHash_key" ON "AuthSession"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthSession_accountId_revokedAt_idx" ON "AuthSession"("accountId", "revokedAt");

-- CreateIndex
CREATE INDEX "AuthSession_tokenFamilyId_idx" ON "AuthSession"("tokenFamilyId");

-- CreateIndex
CREATE UNIQUE INDEX "Position_code_key" ON "Position"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Role_code_key" ON "Role"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");

-- CreateIndex
CREATE INDEX "Permission_module_active_idx" ON "Permission"("module", "active");

-- CreateIndex
CREATE INDEX "OfficialAssignment_accountId_status_startAt_endAt_idx" ON "OfficialAssignment"("accountId", "status", "startAt", "endAt");

-- CreateIndex
CREATE INDEX "OfficialAssignment_personId_status_idx" ON "OfficialAssignment"("personId", "status");

-- CreateIndex
CREATE INDEX "OfficialAssignment_positionId_status_idx" ON "OfficialAssignment"("positionId", "status");

-- CreateIndex
CREATE INDEX "AssignmentRole_officialAssignmentId_status_startsAt_endsAt_idx" ON "AssignmentRole"("officialAssignmentId", "status", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "AssignmentRole_roleId_status_idx" ON "AssignmentRole"("roleId", "status");

-- CreateIndex
CREATE INDEX "AssignmentRoleScope_scopeType_scopeValue_idx" ON "AssignmentRoleScope"("scopeType", "scopeValue");

-- CreateIndex
CREATE UNIQUE INDEX "AssignmentRoleScope_assignmentRoleId_scopeType_scopeValue_key" ON "AssignmentRoleScope"("assignmentRoleId", "scopeType", "scopeValue");

-- CreateIndex
CREATE INDEX "AssignmentPermissionOverride_officialAssignmentId_startsAt__idx" ON "AssignmentPermissionOverride"("officialAssignmentId", "startsAt", "endsAt", "revokedAt");

-- CreateIndex
CREATE INDEX "AssignmentPermissionOverride_permissionId_scopeType_scopeVa_idx" ON "AssignmentPermissionOverride"("permissionId", "scopeType", "scopeValue");

-- CreateIndex
CREATE INDEX "AuditEvent_actorAccountId_occurredAt_idx" ON "AuditEvent"("actorAccountId", "occurredAt");

-- CreateIndex
CREATE INDEX "AuditEvent_subjectPersonId_occurredAt_idx" ON "AuditEvent"("subjectPersonId", "occurredAt");

-- CreateIndex
CREATE INDEX "AuditEvent_targetType_targetId_occurredAt_idx" ON "AuditEvent"("targetType", "targetId", "occurredAt");

-- AddForeignKey
ALTER TABLE "PersonContact" ADD CONSTRAINT "PersonContact_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonAddress" ADD CONSTRAINT "PersonAddress_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonAddress" ADD CONSTRAINT "PersonAddress_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "Address"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdentityVerification" ADD CONSTRAINT "IdentityVerification_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdentityVerification" ADD CONSTRAINT "IdentityVerification_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidencyAssessment" ADD CONSTRAINT "ResidencyAssessment_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidencyAssessment" ADD CONSTRAINT "ResidencyAssessment_registrationRequestId_fkey" FOREIGN KEY ("registrationRequestId") REFERENCES "ResidentRegistrationRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidentProfile" ADD CONSTRAINT "ResidentProfile_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidencyPeriod" ADD CONSTRAINT "ResidencyPeriod_residentProfileId_fkey" FOREIGN KEY ("residentProfileId") REFERENCES "ResidentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidencyPeriod" ADD CONSTRAINT "ResidencyPeriod_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "Address"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Household" ADD CONSTRAINT "Household_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "Address"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseholdMember" ADD CONSTRAINT "HouseholdMember_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseholdMember" ADD CONSTRAINT "HouseholdMember_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonClassification" ADD CONSTRAINT "PersonClassification_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonClassification" ADD CONSTRAINT "PersonClassification_classificationId_fkey" FOREIGN KEY ("classificationId") REFERENCES "ClassificationDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_identityVerificationId_fkey" FOREIGN KEY ("identityVerificationId") REFERENCES "IdentityVerification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_registrationRequestId_fkey" FOREIGN KEY ("registrationRequestId") REFERENCES "ResidentRegistrationRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidentRegistrationRequest" ADD CONSTRAINT "ResidentRegistrationRequest_applicantPersonId_fkey" FOREIGN KEY ("applicantPersonId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidentRegistrationRequest" ADD CONSTRAINT "ResidentRegistrationRequest_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidentRegistrationRequest" ADD CONSTRAINT "ResidentRegistrationRequest_proposedAddressId_fkey" FOREIGN KEY ("proposedAddressId") REFERENCES "Address"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResidentRegistrationRequest" ADD CONSTRAINT "ResidentRegistrationRequest_resultingResidentProfileId_fkey" FOREIGN KEY ("resultingResidentProfileId") REFERENCES "ResidentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountIdentifier" ADD CONSTRAINT "AccountIdentifier_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountPersonLink" ADD CONSTRAINT "AccountPersonLink_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountPersonLink" ADD CONSTRAINT "AccountPersonLink_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PositionDefaultRole" ADD CONSTRAINT "PositionDefaultRole_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PositionDefaultRole" ADD CONSTRAINT "PositionDefaultRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficialAssignment" ADD CONSTRAINT "OfficialAssignment_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficialAssignment" ADD CONSTRAINT "OfficialAssignment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficialAssignment" ADD CONSTRAINT "OfficialAssignment_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentRole" ADD CONSTRAINT "AssignmentRole_officialAssignmentId_fkey" FOREIGN KEY ("officialAssignmentId") REFERENCES "OfficialAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentRole" ADD CONSTRAINT "AssignmentRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentRoleScope" ADD CONSTRAINT "AssignmentRoleScope_assignmentRoleId_fkey" FOREIGN KEY ("assignmentRoleId") REFERENCES "AssignmentRole"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentPermissionOverride" ADD CONSTRAINT "AssignmentPermissionOverride_officialAssignmentId_fkey" FOREIGN KEY ("officialAssignmentId") REFERENCES "OfficialAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentPermissionOverride" ADD CONSTRAINT "AssignmentPermissionOverride_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Cross-record lifecycle invariants that Prisma cannot currently express.
CREATE UNIQUE INDEX "AccountPersonLink_one_active_per_account"
ON "AccountPersonLink"("accountId") WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "AccountPersonLink_one_active_per_person"
ON "AccountPersonLink"("personId") WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "ResidencyPeriod_one_active_per_profile"
ON "ResidencyPeriod"("residentProfileId") WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "HouseholdMember_one_active_membership_per_person"
ON "HouseholdMember"("personId") WHERE "leftAt" IS NULL;

CREATE UNIQUE INDEX "HouseholdMember_one_active_head_per_household"
ON "HouseholdMember"("householdId")
WHERE "leftAt" IS NULL AND "relationshipToHead" = 'HEAD';

CREATE UNIQUE INDEX "AssignmentRole_one_active_role_grant"
ON "AssignmentRole"("officialAssignmentId", "roleId") WHERE "status" = 'ACTIVE';

ALTER TABLE "Person" ADD CONSTRAINT "Person_has_usable_name"
CHECK (
  "unstructuredName" IS NOT NULL OR
  ("legalFirstName" IS NOT NULL AND "legalLastName" IS NOT NULL)
);

ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_one_parent"
CHECK (num_nonnulls("identityVerificationId", "registrationRequestId") = 1);

ALTER TABLE "ResidencyPeriod" ADD CONSTRAINT "ResidencyPeriod_valid_dates"
CHECK ("endedAt" IS NULL OR "endedAt" >= "startedAt");

ALTER TABLE "OfficialAssignment" ADD CONSTRAINT "OfficialAssignment_valid_dates"
CHECK ("endAt" IS NULL OR "endAt" > "startAt");

ALTER TABLE "AssignmentRole" ADD CONSTRAINT "AssignmentRole_valid_dates"
CHECK ("endsAt" IS NULL OR "endsAt" > "startsAt");

ALTER TABLE "AssignmentRoleScope" ADD CONSTRAINT "AssignmentRoleScope_valid_dates"
CHECK ("endsAt" IS NULL OR "startsAt" IS NULL OR "endsAt" > "startsAt");

ALTER TABLE "AssignmentPermissionOverride" ADD CONSTRAINT "AssignmentPermissionOverride_valid_dates"
CHECK ("endsAt" IS NULL OR "endsAt" > "startsAt");
