import type { Prisma, PrismaClient, RiskLevel } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { dateOnlyExpiryCutoff, isDateOnlyExpired } from "../../shared/utils/date-only.js";
import { AuditService } from "../audit/audit.service.js";

interface ClassificationDefinitionInput {
  code: string;
  name: string;
  description?: string | undefined;
  sensitivity: RiskLevel;
  requiresEvidence: boolean;
}

interface ClassificationDefinitionUpdateInput {
  name?: string | undefined;
  description?: string | null | undefined;
  sensitivity?: RiskLevel | undefined;
  requiresEvidence?: boolean | undefined;
  reason: string;
}

interface ClassificationEvidenceInput {
  personClassificationId: string;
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

export class ClassificationService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  listDefinitions(includeInactive: boolean) {
    return this.prisma.classificationDefinition.findMany({
      where: includeInactive ? {} : { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        sensitivity: true,
        requiresEvidence: true,
        active: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async createDefinition(input: ClassificationDefinitionInput, actorAccountId: string) {
    const definition = await this.prisma.classificationDefinition.create({
      data: {
        code: input.code,
        name: input.name,
        sensitivity: input.sensitivity,
        requiresEvidence: input.requiresEvidence,
        createdByAccountId: actorAccountId,
        ...(input.description ? { description: input.description } : {}),
      },
      select: { id: true, code: true, name: true, sensitivity: true, requiresEvidence: true, active: true },
    });
    await this.audit.record({
      actorAccountId,
      action: "CLASSIFICATION_DEFINITION_CREATED",
      targetType: "ClassificationDefinition",
      targetId: definition.id,
      newValue: definition,
    });
    return definition;
  }

  async updateDefinition(
    definitionId: string,
    input: ClassificationDefinitionUpdateInput,
    actorAccountId: string,
  ) {
    const existing = await this.prisma.classificationDefinition.findUnique({ where: { id: definitionId } });
    if (!existing) throw new NotFoundError("Classification definition");
    const { reason, ...values } = input;
    const changes = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== undefined),
    ) as Prisma.ClassificationDefinitionUpdateInput;
    const updated = await this.prisma.classificationDefinition.update({
      where: { id: definitionId },
      data: changes,
      select: { id: true, code: true, name: true, description: true, sensitivity: true, requiresEvidence: true, active: true },
    });
    await this.audit.record({
      actorAccountId,
      action: "CLASSIFICATION_DEFINITION_UPDATED",
      targetType: "ClassificationDefinition",
      targetId: definitionId,
      oldValue: definitionSnapshot(existing),
      newValue: definitionSnapshot(updated),
      reason,
    });
    return updated;
  }

  async setDefinitionActive(definitionId: string, active: boolean, reason: string, actorAccountId: string) {
    const existing = await this.prisma.classificationDefinition.findUnique({
      where: { id: definitionId },
      select: { id: true, active: true },
    });
    if (!existing) throw new NotFoundError("Classification definition");
    if (existing.active === active) throw new ConflictError(`This classification definition is already ${active ? "active" : "inactive"}.`);
    const updated = await this.prisma.classificationDefinition.update({
      where: { id: definitionId },
      data: { active },
      select: { id: true, code: true, active: true },
    });
    await this.audit.record({
      actorAccountId,
      action: active ? "CLASSIFICATION_DEFINITION_REACTIVATED" : "CLASSIFICATION_DEFINITION_DEACTIVATED",
      targetType: "ClassificationDefinition",
      targetId: definitionId,
      oldValue: { active: existing.active },
      newValue: { active },
      reason,
    });
    return updated;
  }

  async listPersonClassifications(personId: string, includeHistory: boolean, actorAccountId: string) {
    const person = await this.prisma.person.findUnique({ where: { id: personId }, select: { id: true } });
    if (!person) throw new NotFoundError("Person");
    const classifications = await this.prisma.personClassification.findMany({
      where: { personId, ...(!includeHistory ? { status: { in: ["PENDING", "VERIFIED"] } } : {}) },
      orderBy: { createdAt: "desc" },
      select: classificationSelect,
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: personId,
      action: "PERSON_CLASSIFICATIONS_VIEWED",
      targetType: "Person",
      targetId: personId,
      newValue: { includeHistory, resultCount: classifications.length },
    });
    return classifications;
  }

  async assign(
    personId: string,
    input: { classificationId: string; validFrom: Date; validUntil?: Date | undefined },
    actorAccountId: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const [person, definition, duplicate] = await Promise.all([
        transaction.person.findFirst({
          where: { id: personId, status: "ACTIVE", residentProfile: { is: { status: "ACTIVE" } } },
          select: { id: true },
        }),
        transaction.classificationDefinition.findFirst({
          where: { id: input.classificationId, active: true },
          select: { id: true, code: true, requiresEvidence: true },
        }),
        transaction.personClassification.findFirst({
          where: { personId, classificationId: input.classificationId, status: { in: ["PENDING", "VERIFIED"] } },
          select: { id: true },
        }),
      ]);
      if (!person) throw new NotFoundError("Active resident");
      if (!definition) throw new NotFoundError("Active classification definition");
      if (duplicate) throw new ConflictError("This resident already has a pending or verified assignment for the classification.");
      const assignment = await transaction.personClassification.create({
        data: {
          personId,
          classificationId: input.classificationId,
          validFrom: input.validFrom,
          ...(input.validUntil ? { validUntil: input.validUntil } : {}),
          createdByAccountId: actorAccountId,
        },
        select: { id: true, status: true, validFrom: true, validUntil: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: personId,
        action: "PERSON_CLASSIFICATION_ASSIGNED_PENDING",
        targetType: "PersonClassification",
        targetId: assignment.id,
        newValue: { classificationCode: definition.code, validFrom: input.validFrom.toISOString(), validUntil: input.validUntil?.toISOString() ?? null },
      }, transaction);
      return assignment;
    });
  }

  async addEvidence(input: ClassificationEvidenceInput, actorAccountId: string) {
    const assignment = await this.prisma.personClassification.findUnique({
      where: { id: input.personClassificationId },
      select: { id: true, personId: true, status: true },
    });
    if (!assignment) throw new NotFoundError("Person classification");
    if (assignment.status !== "PENDING") throw new ConflictError("Evidence can only be added while classification verification is pending.");
    const evidence = await this.prisma.verificationEvidence.create({
      data: {
        personClassificationId: input.personClassificationId,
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
      subjectPersonId: assignment.personId,
      action: "PERSON_CLASSIFICATION_EVIDENCE_ADDED",
      targetType: "VerificationEvidence",
      targetId: evidence.id,
      contextType: "PersonClassification",
      contextId: assignment.id,
    });
    return evidence;
  }

  async verify(personClassificationId: string, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const assignment = await transaction.personClassification.findUnique({
        where: { id: personClassificationId },
        select: {
          id: true,
          personId: true,
          status: true,
          validUntil: true,
          createdByAccountId: true,
          classification: { select: { requiresEvidence: true } },
          evidence: { where: { status: "ACTIVE" }, select: { id: true, expiresAt: true } },
        },
      });
      if (!assignment) throw new NotFoundError("Person classification");
      if (assignment.status !== "PENDING") throw new ConflictError("Only a pending classification can be verified.");
      if (assignment.createdByAccountId === actorAccountId) {
        throw new ConflictError("The assignment creator cannot verify the same classification.", "SEPARATION_OF_DUTIES");
      }
      const now = new Date();
      if (assignment.validUntil && isDateOnlyExpired(assignment.validUntil, now)) {
        throw new ConflictError("An expired classification cannot be verified.");
      }
      const usableEvidence = assignment.evidence.some((item) => !item.expiresAt || !isDateOnlyExpired(item.expiresAt, now));
      if (assignment.classification.requiresEvidence && !usableEvidence) {
        throw new ConflictError("Active, non-expired evidence is required before this classification can be verified.");
      }
      const updated = await transaction.personClassification.update({
        where: { id: personClassificationId },
        data: { status: "VERIFIED", verifiedAt: now, verifiedByAccountId: actorAccountId },
        select: { id: true, status: true, verifiedAt: true, validUntil: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: assignment.personId,
        action: "PERSON_CLASSIFICATION_VERIFIED",
        targetType: "PersonClassification",
        targetId: personClassificationId,
        reason,
      }, transaction);
      return updated;
    });
  }

  async revoke(personClassificationId: string, reason: string, actorAccountId: string) {
    const assignment = await this.prisma.personClassification.findUnique({
      where: { id: personClassificationId },
      select: { id: true, personId: true, status: true },
    });
    if (!assignment) throw new NotFoundError("Person classification");
    if (!(assignment.status === "PENDING" || assignment.status === "VERIFIED")) {
      throw new ConflictError("Only a pending or verified classification can be revoked.");
    }
    const updated = await this.prisma.personClassification.update({
      where: { id: personClassificationId },
      data: { status: "REVOKED", revokedAt: new Date(), revokedByAccountId: actorAccountId, revocationReason: reason },
      select: { id: true, status: true, revokedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: assignment.personId,
      action: "PERSON_CLASSIFICATION_REVOKED",
      targetType: "PersonClassification",
      targetId: personClassificationId,
      reason,
    });
    return updated;
  }

  async expireDue(actorAccountId?: string) {
    const now = new Date();
    const cutoff = dateOnlyExpiryCutoff(now);
    const due = await this.prisma.personClassification.findMany({
      where: { status: { in: ["PENDING", "VERIFIED"] }, validUntil: { lt: cutoff } },
      select: { id: true, personId: true, status: true },
      take: 500,
    });
    if (due.length === 0) return { expired: 0 };
    let expiredCount = 0;
    await this.prisma.$transaction(async (transaction) => {
      for (const assignment of due) {
        const result = await transaction.personClassification.updateMany({
          where: { id: assignment.id, status: { in: ["PENDING", "VERIFIED"] } },
          data: { status: "EXPIRED" },
        });
        if (result.count === 0) continue;
        expiredCount += 1;
        await this.audit.record({
          ...(actorAccountId ? { actorAccountId } : {}),
          subjectPersonId: assignment.personId,
          action: "PERSON_CLASSIFICATION_EXPIRED",
          targetType: "PersonClassification",
          targetId: assignment.id,
          oldValue: { status: assignment.status },
          newValue: { status: "EXPIRED" },
        }, transaction);
      }
    });
    return { expired: expiredCount };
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

const classificationSelect = {
  id: true,
  status: true,
  validFrom: true,
  validUntil: true,
  verifiedAt: true,
  revokedAt: true,
  revocationReason: true,
  classification: {
    select: { id: true, code: true, name: true, sensitivity: true, requiresEvidence: true, active: true },
  },
  evidence: { select: evidenceSelect, orderBy: { createdAt: "desc" } },
  createdAt: true,
} satisfies Prisma.PersonClassificationSelect;

function definitionSnapshot(value: {
  code: string;
  name: string;
  description: string | null;
  sensitivity: RiskLevel;
  requiresEvidence: boolean;
  active: boolean;
}): Prisma.InputJsonValue {
  return {
    code: value.code,
    name: value.name,
    description: value.description,
    sensitivity: value.sensitivity,
    requiresEvidence: value.requiresEvidence,
    active: value.active,
  };
}
