import type { HouseholdRelationship, Prisma, PrismaClient, RequestStatus } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { normalizeName } from "../../shared/utils/normalization.js";
import { AuditService } from "../audit/audit.service.js";
import { addressCreateData } from "./people.mappers.js";
import {
  residentUpdateChangesSchema,
  type CreateResidentUpdateInput,
  type ResidentUpdateChanges,
} from "./resident-update.schemas.js";

interface ExpectedResidentState {
  personUpdatedAt: string;
  currentAddressId: string | null;
  currentAddressRecordId: string | null;
  householdMembershipId: string | null;
  householdId: string | null;
  householdRelationship: HouseholdRelationship | null;
  activeResidencyPeriodId: string | null;
  activeResidencyStartedAt: string | null;
}

interface EvidenceInput {
  requestId: string;
  evidenceType: string;
  issuingAuthority?: string | undefined;
  maskedDocumentNumber?: string | undefined;
  issuedAt?: Date | undefined;
  expiresAt?: Date | undefined;
  storageObjectKey: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
}

export class ResidentUpdateService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async create(input: CreateResidentUpdateInput, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const state = await loadResidentState(transaction, input.personId);
      if (!state) throw new NotFoundError("Active resident");
      const openRequest = await transaction.residentUpdateRequest.findFirst({
        where: { personId: input.personId, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
        select: { id: true },
      });
      if (openRequest) throw new ConflictError("This resident already has an open update request.");
      const request = await transaction.residentUpdateRequest.create({
        data: {
          personId: input.personId,
          requestedChanges: jsonSafe(input.requestedChanges),
          expectedState: jsonSafe(toExpectedState(state)),
          reason: input.reason,
          submissionChannel: input.submissionChannel,
          submittedByAccountId: actorAccountId,
          receivedByAccountId: actorAccountId,
        },
        select: { id: true, personId: true, status: true, submissionChannel: true, submittedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: input.personId,
        action: "RESIDENT_UPDATE_REQUEST_SUBMITTED",
        targetType: "ResidentUpdateRequest",
        targetId: request.id,
        intakeChannel: input.submissionChannel,
        reason: input.reason,
      }, transaction);
      return request;
    });
  }

  async list(status: string | undefined, personId: string | undefined, page: number, pageSize: number) {
    const where: Prisma.ResidentUpdateRequestWhereInput = {
      ...(status ? { status: status as RequestStatus } : {}),
      ...(personId ? { personId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.residentUpdateRequest.findMany({
        where,
        orderBy: { submittedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          status: true,
          reason: true,
          submissionChannel: true,
          submittedAt: true,
          reviewedAt: true,
          person: { select: { id: true, legalFirstName: true, legalLastName: true, unstructuredName: true } },
        },
      }),
      this.prisma.residentUpdateRequest.count({ where }),
    ]);
    return { items, page, pageSize, total };
  }

  async get(requestId: string) {
    const request = await this.prisma.residentUpdateRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        personId: true,
        requestedChanges: true,
        reason: true,
        submissionChannel: true,
        status: true,
        submittedByAccountId: true,
        submittedAt: true,
        reviewedByAccountId: true,
        reviewedAt: true,
        decisionReasonCode: true,
        reviewNotes: true,
        evidence: { select: evidenceSelect, orderBy: { createdAt: "desc" } },
      },
    });
    if (!request) throw new NotFoundError("Resident update request");
    return request;
  }

  async startReview(requestId: string, actorAccountId: string) {
    const request = await this.requireRequest(requestId);
    ensureSeparateReviewer(request.submittedByAccountId, actorAccountId);
    if (request.status !== "SUBMITTED") throw new ConflictError("Only a submitted request can enter review.");
    const updated = await this.prisma.residentUpdateRequest.update({
      where: { id: requestId },
      data: { status: "UNDER_REVIEW", reviewedByAccountId: actorAccountId },
      select: { id: true, status: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: request.personId,
      action: "RESIDENT_UPDATE_REVIEW_STARTED",
      targetType: "ResidentUpdateRequest",
      targetId: requestId,
    });
    return updated;
  }

  async approve(requestId: string, reasonCode: string, notes: string | undefined, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const request = await transaction.residentUpdateRequest.findUnique({ where: { id: requestId } });
      if (!request) throw new NotFoundError("Resident update request");
      ensureSeparateReviewer(request.submittedByAccountId, actorAccountId);
      if (request.status !== "UNDER_REVIEW" || request.reviewedByAccountId !== actorAccountId) {
        throw new ConflictError("Only the assigned reviewer can approve an under-review request.");
      }
      const currentState = await loadResidentState(transaction, request.personId);
      if (!currentState) throw new NotFoundError("Active resident");
      const expected = request.expectedState as unknown as ExpectedResidentState;
      if (!residentStatesMatch(toExpectedState(currentState), expected)) {
        throw new ConflictError("The resident record changed after this request was submitted. Create a new review.", "STALE_RESIDENT_UPDATE");
      }
      const changes = residentUpdateChangesSchema.parse(request.requestedChanges) as ResidentUpdateChanges;
      await applyResidentChanges(transaction, request.personId, changes, actorAccountId);
      const now = new Date();
      const updated = await transaction.residentUpdateRequest.update({
        where: { id: requestId },
        data: {
          status: "APPROVED",
          reviewedAt: now,
          decisionReasonCode: reasonCode,
          ...(notes ? { reviewNotes: notes } : {}),
        },
        select: { id: true, status: true, reviewedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: request.personId,
        action: "RESIDENT_UPDATE_REQUEST_APPROVED",
        targetType: "ResidentUpdateRequest",
        targetId: requestId,
        intakeChannel: request.submissionChannel,
        newValue: jsonSafe(changes),
        reason: reasonCode,
      }, transaction);
      return updated;
    });
  }

  async reject(requestId: string, reasonCode: string, notes: string | undefined, actorAccountId: string) {
    const request = await this.requireRequest(requestId);
    ensureSeparateReviewer(request.submittedByAccountId, actorAccountId);
    if (request.status !== "UNDER_REVIEW" || request.reviewedByAccountId !== actorAccountId) {
      throw new ConflictError("Only the assigned reviewer can reject an under-review request.");
    }
    const updated = await this.prisma.residentUpdateRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        reviewedAt: new Date(),
        decisionReasonCode: reasonCode,
        ...(notes ? { reviewNotes: notes } : {}),
      },
      select: { id: true, status: true, reviewedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: request.personId,
      action: "RESIDENT_UPDATE_REQUEST_REJECTED",
      targetType: "ResidentUpdateRequest",
      targetId: requestId,
      reason: reasonCode,
    });
    return updated;
  }

  async addEvidence(input: EvidenceInput, actorAccountId: string) {
    const request = await this.requireRequest(input.requestId);
    if (!(request.status === "SUBMITTED" || request.status === "UNDER_REVIEW")) {
      throw new ConflictError("Evidence cannot be added after the update request is decided.");
    }
    const evidence = await this.prisma.verificationEvidence.create({
      data: {
        residentUpdateRequestId: input.requestId,
        evidenceType: input.evidenceType,
        storageObjectKey: input.storageObjectKey,
        originalFileName: input.originalFileName,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        checksum: input.checksum,
        uploadedByAccountId: actorAccountId,
        ...(input.issuingAuthority ? { issuingAuthority: input.issuingAuthority } : {}),
        ...(input.maskedDocumentNumber ? { maskedDocumentNumber: input.maskedDocumentNumber } : {}),
        ...(input.issuedAt ? { issuedAt: input.issuedAt } : {}),
        ...(input.expiresAt ? { expiresAt: input.expiresAt } : {}),
      },
      select: evidenceSelect,
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: request.personId,
      action: "RESIDENT_UPDATE_EVIDENCE_ADDED",
      targetType: "VerificationEvidence",
      targetId: evidence.id,
      contextType: "ResidentUpdateRequest",
      contextId: input.requestId,
    });
    return evidence;
  }

  private async requireRequest(requestId: string) {
    const request = await this.prisma.residentUpdateRequest.findUnique({
      where: { id: requestId },
      select: { id: true, personId: true, status: true, submittedByAccountId: true, reviewedByAccountId: true },
    });
    if (!request) throw new NotFoundError("Resident update request");
    return request;
  }
}

const evidenceSelect = {
  id: true,
  evidenceType: true,
  issuingAuthority: true,
  maskedDocumentNumber: true,
  originalFileName: true,
  mimeType: true,
  fileSize: true,
  issuedAt: true,
  expiresAt: true,
  status: true,
  createdAt: true,
} satisfies Prisma.VerificationEvidenceSelect;

async function loadResidentState(transaction: Prisma.TransactionClient, personId: string) {
  return transaction.person.findFirst({
    where: { id: personId, status: "ACTIVE", residentProfile: { is: { status: "ACTIVE" } } },
    select: {
      id: true,
      updatedAt: true,
      legalFirstName: true,
      legalMiddleName: true,
      legalLastName: true,
      legalSuffix: true,
      unstructuredName: true,
      addresses: {
        where: { type: "CURRENT_RESIDENCE", validTo: null },
        select: { id: true, addressId: true, validFrom: true },
        take: 1,
      },
      householdMemberships: {
        where: { leftAt: null },
        select: { id: true, householdId: true, joinedAt: true, relationshipToHead: true },
        take: 1,
      },
      residentProfile: {
        select: {
          id: true,
          periods: { where: { status: "ACTIVE" }, select: { id: true, startedAt: true, addressId: true }, take: 1 },
        },
      },
    },
  });
}

function toExpectedState(state: NonNullable<Awaited<ReturnType<typeof loadResidentState>>>): ExpectedResidentState {
  const address = state.addresses[0];
  const membership = state.householdMemberships[0];
  const period = state.residentProfile?.periods[0];
  return {
    personUpdatedAt: state.updatedAt.toISOString(),
    currentAddressId: address?.addressId ?? null,
    currentAddressRecordId: address?.id ?? null,
    householdMembershipId: membership?.id ?? null,
    householdId: membership?.householdId ?? null,
    householdRelationship: membership?.relationshipToHead ?? null,
    activeResidencyPeriodId: period?.id ?? null,
    activeResidencyStartedAt: period?.startedAt.toISOString() ?? null,
  };
}

function residentStatesMatch(current: ExpectedResidentState, expected: ExpectedResidentState): boolean {
  return current.personUpdatedAt === expected.personUpdatedAt
    && current.currentAddressId === expected.currentAddressId
    && current.currentAddressRecordId === expected.currentAddressRecordId
    && current.householdMembershipId === expected.householdMembershipId
    && current.householdId === expected.householdId
    && current.householdRelationship === expected.householdRelationship
    && current.activeResidencyPeriodId === expected.activeResidencyPeriodId
    && current.activeResidencyStartedAt === expected.activeResidencyStartedAt;
}

async function applyResidentChanges(
  transaction: Prisma.TransactionClient,
  personId: string,
  changes: ResidentUpdateChanges,
  actorAccountId: string,
) {
  if (changes.person) {
    const current = await transaction.person.findUnique({ where: { id: personId } });
    if (!current) throw new NotFoundError("Person");
    const nextName = {
      legalFirstName: changes.person.legalFirstName !== undefined ? changes.person.legalFirstName : current.legalFirstName,
      legalMiddleName: changes.person.legalMiddleName !== undefined ? changes.person.legalMiddleName : current.legalMiddleName,
      legalLastName: changes.person.legalLastName !== undefined ? changes.person.legalLastName : current.legalLastName,
      legalSuffix: changes.person.legalSuffix !== undefined ? changes.person.legalSuffix : current.legalSuffix,
      unstructuredName: changes.person.unstructuredName !== undefined ? changes.person.unstructuredName : current.unstructuredName,
    };
    if (!nextName.unstructuredName && !(nextName.legalFirstName && nextName.legalLastName)) {
      throw new ConflictError("The correction must retain either an unstructured name or legal first and last names.");
    }
    const nextBirthDate = changes.person.birthDate !== undefined ? changes.person.birthDate : current.birthDate;
    if (!nextBirthDate) throw new ConflictError("An active resident must retain a birth date.");
    const personChanges = Object.fromEntries(
      Object.entries(changes.person).filter(([, value]) => value !== undefined),
    ) as Prisma.PersonUncheckedUpdateInput;
    await transaction.person.update({
      where: { id: personId },
      data: {
        ...personChanges,
        normalizedName: normalizeName(nextName.unstructuredName
          ? [nextName.unstructuredName]
          : [nextName.legalFirstName, nextName.legalMiddleName, nextName.legalLastName, nextName.legalSuffix]),
        updatedByAccountId: actorAccountId,
      },
    });
  }

  if (changes.officialAddress) {
    const currentAddress = await transaction.personAddress.findFirst({
      where: { personId, type: "CURRENT_RESIDENCE", validTo: null },
      select: { id: true, validFrom: true },
    });
    if (!currentAddress) throw new ConflictError("The resident has no current official address to replace.");
    if (changes.officialAddress.effectiveAt < currentAddress.validFrom) {
      throw new ConflictError("The replacement address cannot start before the current address record.");
    }
    const address = await transaction.address.create({
      data: addressCreateData(changes.officialAddress.address),
      select: { id: true },
    });
    await transaction.personAddress.update({
      where: { id: currentAddress.id },
      data: { type: "FORMER", validTo: changes.officialAddress.effectiveAt },
    });
    await transaction.personAddress.create({
      data: {
        personId,
        addressId: address.id,
        type: "CURRENT_RESIDENCE",
        verificationStatus: "VERIFIED",
        verifiedByAccountId: actorAccountId,
        verifiedAt: new Date(),
        validFrom: changes.officialAddress.effectiveAt,
      },
    });
    await transaction.residencyPeriod.updateMany({
      where: { residentProfile: { personId }, status: "ACTIVE" },
      data: { addressId: address.id },
    });
  }

  if (changes.household) {
    await applyHouseholdCorrection(transaction, personId, changes.household, actorAccountId);
  }

  if (changes.residency) {
    const activePeriod = await transaction.residencyPeriod.findFirst({
      where: { residentProfile: { personId }, status: "ACTIVE" },
      select: { id: true },
    });
    if (!activePeriod) throw new ConflictError("The resident has no active residency period to correct.");
    await transaction.residencyPeriod.update({
      where: { id: activePeriod.id },
      data: { startedAt: changes.residency.activePeriodStartedAt },
    });
  }

  for (const correction of changes.classifications ?? []) {
    if (correction.action === "ASSIGN") {
      const definition = await transaction.classificationDefinition.findFirst({
        where: { id: correction.classificationId, active: true },
        select: { id: true },
      });
      if (!definition) throw new NotFoundError("Active classification definition");
      const duplicate = await transaction.personClassification.findFirst({
        where: { personId, classificationId: correction.classificationId, status: { in: ["PENDING", "VERIFIED"] } },
        select: { id: true },
      });
      if (duplicate) throw new ConflictError("This classification is already pending or active for the resident.");
      await transaction.personClassification.create({
        data: {
          personId,
          classificationId: correction.classificationId,
          validFrom: correction.validFrom,
          ...(correction.validUntil ? { validUntil: correction.validUntil } : {}),
          createdByAccountId: actorAccountId,
        },
      });
    } else {
      const existing = await transaction.personClassification.findFirst({
        where: { id: correction.personClassificationId, personId, status: { in: ["PENDING", "VERIFIED"] } },
        select: { id: true },
      });
      if (!existing) throw new NotFoundError("Active person classification");
      await transaction.personClassification.update({
        where: { id: existing.id },
        data: {
          status: "REVOKED",
          revokedAt: new Date(),
          revokedByAccountId: actorAccountId,
          revocationReason: "Approved resident update request",
        },
      });
    }
  }
}

async function applyHouseholdCorrection(
  transaction: Prisma.TransactionClient,
  personId: string,
  input: { householdId: string | null; relationshipToHead?: HouseholdRelationship | undefined; effectiveAt: Date },
  actorAccountId: string,
) {
  const current = await transaction.householdMember.findFirst({
    where: { personId, leftAt: null },
    select: { id: true, householdId: true, joinedAt: true, relationshipToHead: true },
  });
  if (current && input.effectiveAt < current.joinedAt) {
    throw new ConflictError("The household correction cannot predate the current membership.");
  }
  if (current?.householdId === input.householdId && input.relationshipToHead) {
    await ensureHeadAvailable(transaction, input.householdId, input.relationshipToHead, current.id);
    await transaction.householdMember.update({
      where: { id: current.id },
      data: {
        relationshipToHead: input.relationshipToHead,
        relationshipChangedAt: new Date(),
        relationshipChangedByAccountId: actorAccountId,
        relationshipChangeReason: "Approved resident update request",
      },
    });
    return;
  }
  if (current) await transaction.householdMember.update({ where: { id: current.id }, data: { leftAt: input.effectiveAt } });
  if (!input.householdId || !input.relationshipToHead) return;
  const household = await transaction.household.findFirst({
    where: { id: input.householdId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!household) throw new NotFoundError("Active household");
  await ensureHeadAvailable(transaction, input.householdId, input.relationshipToHead);
  await transaction.householdMember.create({
    data: {
      householdId: input.householdId,
      personId,
      relationshipToHead: input.relationshipToHead,
      joinedAt: input.effectiveAt,
      createdByAccountId: actorAccountId,
    },
  });
}

async function ensureHeadAvailable(
  transaction: Prisma.TransactionClient,
  householdId: string,
  relationship: HouseholdRelationship,
  excludeMemberId?: string,
) {
  if (relationship !== "HEAD") return;
  const head = await transaction.householdMember.findFirst({
    where: { householdId, relationshipToHead: "HEAD", leftAt: null, ...(excludeMemberId ? { id: { not: excludeMemberId } } : {}) },
    select: { id: true },
  });
  if (head) throw new ConflictError("The selected household already has an active head.");
}

function ensureSeparateReviewer(submitterId: string, reviewerId: string) {
  if (submitterId === reviewerId) throw new ConflictError("The request submitter cannot review the same correction.", "SEPARATION_OF_DUTIES");
}

function jsonSafe(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
