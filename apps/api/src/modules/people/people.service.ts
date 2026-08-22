import type { HouseholdRelationship, Prisma } from "@prisma/client";
import { AuditService } from "../audit/audit.service.js";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { createReferenceNumber } from "../../shared/utils/identifiers.js";
import { normalizeName } from "../../shared/utils/normalization.js";
import { PeopleRepository } from "./people.repository.js";
import type { AddressInput, CreatePersonInput, CreateRegistrationInput, UpdatePersonInput } from "./people.schemas.js";
import { addressCreateData } from "./people.mappers.js";

export class PeopleService {
  constructor(
    private readonly repository: PeopleRepository,
    private readonly audit: AuditService,
  ) {}

  async createPerson(input: CreatePersonInput, actorAccountId: string) {
    const normalizedName = normalizedPersonName(input);
    const possibleDuplicates = await this.repository.findPossibleDuplicates(normalizedName, input.birthDate);
    const person = await this.repository.createPerson({
      ...personData(input),
      normalizedName,
      source: "STAFF_ENTERED",
      createdByAccountId: actorAccountId,
      updatedByAccountId: actorAccountId,
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: person.id,
      action: "PERSON_CREATED",
      targetType: "Person",
      targetId: person.id,
      newValue: { normalizedName, source: "STAFF_ENTERED" },
    });
    return { person, possibleDuplicates };
  }

  search(query: string, page: number, pageSize: number) {
    return this.repository.search(normalizeName([query]), page, pageSize);
  }

  async getPerson(personId: string, includeSensitive: boolean, actorAccountId: string) {
    const person = includeSensitive
      ? await this.repository.findSensitiveById(personId)
      : await this.repository.findBasicById(personId);
    if (!person) throw new NotFoundError("Person");
    if (includeSensitive) {
      await this.audit.record({
        actorAccountId,
        subjectPersonId: personId,
        action: "PERSON_SENSITIVE_VIEWED",
        targetType: "Person",
        targetId: personId,
      });
    }
    return person;
  }

  async updatePerson(personId: string, input: UpdatePersonInput, actorAccountId: string) {
    const existing = await this.repository.findSensitiveById(personId);
    if (!existing) throw new NotFoundError("Person");
    const { reason, ...changes } = input;
    const combined = {
      legalFirstName: changes.legalFirstName ?? existing.legalFirstName ?? undefined,
      legalMiddleName: changes.legalMiddleName ?? existing.legalMiddleName ?? undefined,
      legalLastName: changes.legalLastName ?? existing.legalLastName ?? undefined,
      legalSuffix: changes.legalSuffix ?? existing.legalSuffix ?? undefined,
      unstructuredName: changes.unstructuredName ?? existing.unstructuredName ?? undefined,
    };
    const normalizedName = normalizedPersonName(combined);
    const possibleDuplicates = await this.repository.findPossibleDuplicates(normalizedName, changes.birthDate ?? existing.birthDate ?? undefined, personId);
    const person = await this.repository.updatePerson(personId, {
      ...personData(changes),
      normalizedName,
      updatedByAccountId: actorAccountId,
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: personId,
      action: "PERSON_UPDATED",
      targetType: "Person",
      targetId: personId,
      newValue: jsonSafe(changes),
      reason,
    });
    return { person, possibleDuplicates };
  }

  async createRegistration(input: CreateRegistrationInput, actorAccountId: string) {
    return this.repository.transaction(async (transaction) => {
      const person = await transaction.person.findUnique({ where: { id: input.applicantPersonId }, select: { id: true, status: true } });
      if (!person || person.status !== "ACTIVE") throw new NotFoundError("Active person");
      const existingRequest = await transaction.residentRegistrationRequest.findFirst({
        where: { applicantPersonId: input.applicantPersonId, status: { in: ["DRAFT", "SUBMITTED", "UNDER_REVIEW"] } },
        select: { id: true },
      });
      if (existingRequest) throw new ConflictError("This person already has an open resident registration request.");
      if (input.proposedHouseholdId) {
        const household = await transaction.household.findFirst({ where: { id: input.proposedHouseholdId, status: "ACTIVE" }, select: { id: true } });
        if (!household) throw new NotFoundError("Active household");
      }
      const address = await transaction.address.create({ data: addressCreateData(input.proposedAddress), select: { id: true } });
      const registration = await transaction.residentRegistrationRequest.create({
        data: {
          applicantPersonId: input.applicantPersonId,
          proposedAddressId: address.id,
          residentSince: input.residentSince,
          submissionChannel: input.submissionChannel,
          receivedByAccountId: actorAccountId,
          ...(input.accountId ? { accountId: input.accountId } : {}),
          ...(input.proposedHouseholdId ? { proposedHouseholdId: input.proposedHouseholdId } : {}),
          ...(input.proposedHouseholdRelationship ? { proposedHouseholdRelationship: input.proposedHouseholdRelationship } : {}),
        },
        select: { id: true, status: true, submissionChannel: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: input.applicantPersonId,
        action: "RESIDENT_REGISTRATION_CREATED",
        targetType: "ResidentRegistrationRequest",
        targetId: registration.id,
        intakeChannel: input.submissionChannel,
      }, transaction);
      return registration;
    });
  }

  async submitRegistration(requestId: string, actorAccountId: string) {
    const request = await this.repository.prisma.residentRegistrationRequest.findUnique({
      where: { id: requestId },
      select: { id: true, applicantPersonId: true, status: true, submissionChannel: true },
    });
    if (!request) throw new NotFoundError("Resident registration request");
    if (request.status !== "DRAFT") throw new ConflictError("Only draft registrations can be submitted.");
    const updated = await this.repository.prisma.residentRegistrationRequest.update({
      where: { id: requestId },
      data: { status: "SUBMITTED", submittedAt: new Date(), submittedByAccountId: actorAccountId },
      select: { id: true, status: true, submittedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: request.applicantPersonId,
      action: "RESIDENT_REGISTRATION_SUBMITTED",
      targetType: "ResidentRegistrationRequest",
      targetId: requestId,
      intakeChannel: request.submissionChannel,
    });
    return updated;
  }

  async getRegistration(requestId: string, actorAccountId: string) {
    const registration = await this.repository.prisma.residentRegistrationRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        status: true,
        submissionChannel: true,
        residentSince: true,
        submittedByAccountId: true,
        receivedByAccountId: true,
        submittedAt: true,
        reviewedByAccountId: true,
        reviewedAt: true,
        decisionReasonCode: true,
        reviewNotes: true,
        resultingResidentProfileId: true,
        createdAt: true,
        updatedAt: true,
        applicantPerson: {
          select: {
            id: true,
            legalFirstName: true,
            legalMiddleName: true,
            legalLastName: true,
            legalSuffix: true,
            unstructuredName: true,
            birthDate: true,
            sexAtBirth: true,
            status: true,
            residentProfile: { select: { residentNumber: true, status: true } },
          },
        },
        account: {
          select: {
            id: true,
            status: true,
            identityStatus: true,
            mfaStatus: true,
            personLinks: { where: { status: "ACTIVE" }, select: { personId: true } },
          },
        },
        proposedAddress: true,
        proposedHouseholdId: true,
        proposedHouseholdRelationship: true,
        evidence: { select: registrationEvidenceSelect, orderBy: { createdAt: "desc" } },
        assessments: {
          orderBy: { assessedAt: "desc" },
          select: {
            id: true,
            result: true,
            reasonCode: true,
            notes: true,
            assessedAt: true,
            assessedByAccountId: true,
          },
        },
      },
    });
    if (!registration) throw new NotFoundError("Resident registration request");
    const proposedHousehold = registration.proposedHouseholdId
      ? await this.repository.prisma.household.findUnique({
          where: { id: registration.proposedHouseholdId },
          select: { id: true, householdNumber: true, status: true },
        })
      : null;
    await this.audit.record({
      actorAccountId,
      subjectPersonId: registration.applicantPerson.id,
      action: "RESIDENT_REGISTRATION_REVIEW_VIEWED",
      targetType: "ResidentRegistrationRequest",
      targetId: requestId,
      intakeChannel: registration.submissionChannel,
    });
    return { ...registration, proposedHousehold };
  }

  async startRegistrationReview(requestId: string, actorAccountId: string) {
    const registration = await this.repository.prisma.residentRegistrationRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        applicantPersonId: true,
        status: true,
        submittedByAccountId: true,
        submissionChannel: true,
      },
    });
    if (!registration) throw new NotFoundError("Resident registration request");
    if (registration.status !== "SUBMITTED") throw new ConflictError("Only a submitted registration can enter review.");
    if (registration.submittedByAccountId === actorAccountId) {
      throw new ConflictError("The registration submitter cannot review the same request.", "SEPARATION_OF_DUTIES");
    }
    const claimed = await this.repository.prisma.residentRegistrationRequest.updateMany({
      where: { id: requestId, status: "SUBMITTED" },
      data: { status: "UNDER_REVIEW", reviewedByAccountId: actorAccountId },
    });
    if (claimed.count !== 1) throw new ConflictError("This registration was already claimed for review.");
    const updated = { id: requestId, status: "UNDER_REVIEW" as const, reviewedByAccountId: actorAccountId };
    await this.audit.record({
      actorAccountId,
      subjectPersonId: registration.applicantPersonId,
      action: "RESIDENT_REGISTRATION_REVIEW_STARTED",
      targetType: "ResidentRegistrationRequest",
      targetId: requestId,
      intakeChannel: registration.submissionChannel,
    });
    return updated;
  }

  async approveRegistration(requestId: string, input: { reasonCode: string; notes?: string | undefined }, actorAccountId: string) {
    return this.repository.transaction(async (transaction) => {
      const request = await transaction.residentRegistrationRequest.findUnique({
        where: { id: requestId },
        include: { applicantPerson: true },
      });
      if (!request) throw new NotFoundError("Resident registration request");
      if (request.status !== "UNDER_REVIEW" || request.reviewedByAccountId !== actorAccountId) {
        throw new ConflictError("Only the assigned reviewer can approve an under-review registration.");
      }
      if (request.submittedByAccountId === actorAccountId) {
        throw new ConflictError("The registration submitter cannot approve the same request.", "SEPARATION_OF_DUTIES");
      }
      if (!request.applicantPerson.legalFirstName || !request.applicantPerson.legalLastName || !request.applicantPerson.birthDate) {
        throw new ConflictError("Verified residency requires a legal first name, legal last name, and birth date.");
      }
      const existingProfile = await transaction.residentProfile.findUnique({ where: { personId: request.applicantPersonId }, select: { id: true } });
      if (existingProfile) throw new ConflictError("This person already has a resident profile.");

      if (request.accountId) {
        const account = await transaction.account.findFirst({
          where: { id: request.accountId, status: "ACTIVE", identityStatus: "VERIFIED" },
          select: { id: true, personLinks: { where: { status: "ACTIVE" }, select: { personId: true } } },
        });
        if (!account) throw new ConflictError("The linked account must be active and identity-verified.");
        if (account.personLinks.some((link) => link.personId !== request.applicantPersonId)) {
          throw new ConflictError("The account is linked to a different person.");
        }
      }

      const profile = await transaction.residentProfile.create({
        data: {
          personId: request.applicantPersonId,
          residentNumber: createReferenceNumber("RES"),
          firstVerifiedAt: new Date(),
          createdByAccountId: actorAccountId,
          periods: {
            create: {
              addressId: request.proposedAddressId,
              startedAt: request.residentSince,
              verifiedByAccountId: actorAccountId,
            },
          },
        },
        select: { id: true, residentNumber: true },
      });

      await transaction.personAddress.create({
        data: {
          personId: request.applicantPersonId,
          addressId: request.proposedAddressId,
          type: "CURRENT_RESIDENCE",
          verificationStatus: "VERIFIED",
          verifiedByAccountId: actorAccountId,
          verifiedAt: new Date(),
          validFrom: request.residentSince,
        },
      });
      if (request.proposedHouseholdId && request.proposedHouseholdRelationship) {
        await transaction.householdMember.create({
          data: {
            householdId: request.proposedHouseholdId,
            personId: request.applicantPersonId,
            relationshipToHead: request.proposedHouseholdRelationship,
            joinedAt: request.residentSince,
            createdByAccountId: actorAccountId,
          },
        });
      }
      if (request.accountId) {
        const activeLink = await transaction.accountPersonLink.findFirst({
          where: { accountId: request.accountId, personId: request.applicantPersonId, status: "ACTIVE" },
          select: { id: true },
        });
        if (!activeLink) {
          await transaction.accountPersonLink.create({
            data: {
              accountId: request.accountId,
              personId: request.applicantPersonId,
              status: "ACTIVE",
              linkedByAccountId: actorAccountId,
              linkedAt: new Date(),
            },
          });
        }
      }
      await transaction.residencyAssessment.create({
        data: {
          personId: request.applicantPersonId,
          registrationRequestId: requestId,
          result: "VERIFIED_RESIDENT",
          assessedByAccountId: actorAccountId,
          reasonCode: input.reasonCode,
          ...(input.notes ? { notes: input.notes } : {}),
        },
      });
      await transaction.residentRegistrationRequest.update({
        where: { id: requestId },
        data: {
          status: "APPROVED",
          reviewedByAccountId: actorAccountId,
          reviewedAt: new Date(),
          decisionReasonCode: input.reasonCode,
          resultingResidentProfileId: profile.id,
          ...(input.notes ? { reviewNotes: input.notes } : {}),
        },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: request.applicantPersonId,
        action: "RESIDENT_REGISTRATION_APPROVED",
        targetType: "ResidentRegistrationRequest",
        targetId: requestId,
        intakeChannel: request.submissionChannel,
        newValue: { residentProfileId: profile.id, residentNumber: profile.residentNumber },
        reason: input.reasonCode,
      }, transaction);
      return profile;
    });
  }

  async rejectRegistration(requestId: string, input: { reasonCode: string; notes?: string | undefined }, actorAccountId: string) {
    const request = await this.repository.prisma.residentRegistrationRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        applicantPersonId: true,
        status: true,
        submissionChannel: true,
        submittedByAccountId: true,
        reviewedByAccountId: true,
      },
    });
    if (!request) throw new NotFoundError("Resident registration request");
    if (request.status !== "UNDER_REVIEW" || request.reviewedByAccountId !== actorAccountId) {
      throw new ConflictError("Only the assigned reviewer can reject an under-review registration.");
    }
    if (request.submittedByAccountId === actorAccountId) {
      throw new ConflictError("The registration submitter cannot reject the same request.", "SEPARATION_OF_DUTIES");
    }
    const updated = await this.repository.prisma.residentRegistrationRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        reviewedByAccountId: actorAccountId,
        reviewedAt: new Date(),
        decisionReasonCode: input.reasonCode,
        ...(input.notes ? { reviewNotes: input.notes } : {}),
      },
      select: { id: true, status: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: request.applicantPersonId,
      action: "RESIDENT_REGISTRATION_REJECTED",
      targetType: "ResidentRegistrationRequest",
      targetId: requestId,
      intakeChannel: request.submissionChannel,
      reason: input.reasonCode,
    });
    return updated;
  }

  async addRegistrationEvidence(input: {
    requestId: string;
    evidenceType: string;
    issuingAuthority?: string | undefined;
    maskedDocumentNumber?: string | undefined;
    storageObjectKey: string;
    originalFileName: string;
    mimeType: string;
    fileSize: number;
    checksum: string;
  }, actorAccountId: string) {
    const request = await this.repository.prisma.residentRegistrationRequest.findUnique({
      where: { id: input.requestId },
      select: { id: true, applicantPersonId: true, status: true, submissionChannel: true },
    });
    if (!request) throw new NotFoundError("Resident registration request");
    if (!(["DRAFT", "SUBMITTED", "UNDER_REVIEW"] as const).includes(request.status as "DRAFT" | "SUBMITTED" | "UNDER_REVIEW")) {
      throw new ConflictError("Evidence cannot be added after a registration decision.");
    }
    const evidence = await this.repository.prisma.verificationEvidence.create({
      data: {
        registrationRequestId: input.requestId,
        evidenceType: input.evidenceType,
        storageObjectKey: input.storageObjectKey,
        originalFileName: input.originalFileName,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        checksum: input.checksum,
        uploadedByAccountId: actorAccountId,
        ...(input.issuingAuthority ? { issuingAuthority: input.issuingAuthority } : {}),
        ...(input.maskedDocumentNumber ? { maskedDocumentNumber: input.maskedDocumentNumber } : {}),
      },
      select: { id: true, evidenceType: true, originalFileName: true, mimeType: true, fileSize: true, createdAt: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: request.applicantPersonId,
      action: "RESIDENT_REGISTRATION_EVIDENCE_ADDED",
      targetType: "VerificationEvidence",
      targetId: evidence.id,
      intakeChannel: request.submissionChannel,
      contextType: "ResidentRegistrationRequest",
      contextId: input.requestId,
    });
    return evidence;
  }

  async listRegistrations(status: string | undefined, page: number, pageSize: number) {
    const where = status ? { status: status as "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "CANCELLED" } : {};
    const [items, total] = await this.repository.prisma.$transaction([
      this.repository.prisma.residentRegistrationRequest.findMany({
        where,
        select: {
          id: true,
          status: true,
          submissionChannel: true,
          submittedAt: true,
          applicantPerson: { select: { id: true, legalFirstName: true, legalLastName: true, unstructuredName: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.repository.prisma.residentRegistrationRequest.count({ where }),
    ]);
    return { items, page, pageSize, total };
  }

  async createHousehold(address: AddressInput, actorAccountId: string) {
    const household = await this.repository.prisma.household.create({
      data: {
        householdNumber: createReferenceNumber("HH"),
        createdByAccountId: actorAccountId,
        address: { create: addressCreateData(address) },
      },
      select: { id: true, householdNumber: true, status: true },
    });
    await this.audit.record({ actorAccountId, action: "HOUSEHOLD_CREATED", targetType: "Household", targetId: household.id });
    return household;
  }

  async getHousehold(householdId: string) {
    const household = await this.repository.prisma.household.findUnique({
      where: { id: householdId },
      select: {
        id: true,
        householdNumber: true,
        status: true,
        address: true,
        members: {
          where: { leftAt: null },
          select: {
            id: true,
            relationshipToHead: true,
            joinedAt: true,
            person: { select: { id: true, legalFirstName: true, legalLastName: true, unstructuredName: true } },
          },
        },
      },
    });
    if (!household) throw new NotFoundError("Household");
    return household;
  }

  async addHouseholdMember(householdId: string, input: { personId: string; relationshipToHead: HouseholdRelationship; joinedAt: Date }, actorAccountId: string) {
    const [household, person, activeMembership] = await Promise.all([
      this.repository.prisma.household.findFirst({ where: { id: householdId, status: "ACTIVE" }, select: { id: true } }),
      this.repository.prisma.person.findFirst({ where: { id: input.personId, status: "ACTIVE" }, select: { id: true } }),
      this.repository.prisma.householdMember.findFirst({ where: { personId: input.personId, leftAt: null }, select: { id: true } }),
    ]);
    if (!household) throw new NotFoundError("Active household");
    if (!person) throw new NotFoundError("Person");
    if (activeMembership) throw new ConflictError("This person already has an active household membership.");
    if (input.relationshipToHead === "HEAD") {
      const head = await this.repository.prisma.householdMember.findFirst({ where: { householdId, relationshipToHead: "HEAD", leftAt: null }, select: { id: true } });
      if (head) throw new ConflictError("This household already has an active head.");
    }
    const member = await this.repository.prisma.householdMember.create({
      data: { householdId, personId: input.personId, relationshipToHead: input.relationshipToHead, joinedAt: input.joinedAt, createdByAccountId: actorAccountId },
      select: { id: true, personId: true, relationshipToHead: true },
    });
    await this.audit.record({ actorAccountId, subjectPersonId: input.personId, action: "HOUSEHOLD_MEMBER_ADDED", targetType: "HouseholdMember", targetId: member.id, contextType: "Household", contextId: householdId });
    return member;
  }

  async endHouseholdMembership(memberId: string, leftAt: Date, reason: string, actorAccountId: string) {
    const existing = await this.repository.prisma.householdMember.findUnique({ where: { id: memberId }, select: { id: true, personId: true, joinedAt: true, leftAt: true, householdId: true } });
    if (!existing) throw new NotFoundError("Household membership");
    if (existing.leftAt) throw new ConflictError("The household membership has already ended.");
    if (leftAt < existing.joinedAt) throw new ConflictError("Membership end cannot be before its start.");
    const updated = await this.repository.prisma.householdMember.update({ where: { id: memberId }, data: { leftAt }, select: { id: true, leftAt: true } });
    await this.audit.record({ actorAccountId, subjectPersonId: existing.personId, action: "HOUSEHOLD_MEMBERSHIP_ENDED", targetType: "HouseholdMember", targetId: memberId, contextType: "Household", contextId: existing.householdId, reason });
    return updated;
  }
}

const registrationEvidenceSelect = {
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

function normalizedPersonName(input: Partial<CreatePersonInput>): string {
  return normalizeName(input.unstructuredName
    ? [input.unstructuredName]
    : [input.legalFirstName, input.legalMiddleName, input.legalLastName, input.legalSuffix]);
}

function personData(input: Partial<CreatePersonInput>): Prisma.PersonUncheckedCreateInput {
  return {
    normalizedName: normalizedPersonName(input),
    source: "STAFF_ENTERED",
    ...(input.legalFirstName ? { legalFirstName: input.legalFirstName } : {}),
    ...(input.legalMiddleName ? { legalMiddleName: input.legalMiddleName } : {}),
    ...(input.legalLastName ? { legalLastName: input.legalLastName } : {}),
    ...(input.legalSuffix ? { legalSuffix: input.legalSuffix } : {}),
    ...(input.unstructuredName ? { unstructuredName: input.unstructuredName } : {}),
    ...(input.birthDate ? { birthDate: input.birthDate } : {}),
    ...(input.sexAtBirth ? { sexAtBirth: input.sexAtBirth } : {}),
    ...(input.placeOfBirth ? { placeOfBirth: input.placeOfBirth } : {}),
    ...(input.civilStatus ? { civilStatus: input.civilStatus } : {}),
    ...(input.citizenship ? { citizenship: input.citizenship } : {}),
  };
}

function jsonSafe(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
