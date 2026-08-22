import type { Prisma, PrismaClient } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { dateOnlyExpiryCutoff } from "../../shared/utils/date-only.js";
import { AuditService } from "../audit/audit.service.js";

export interface IdentityEvidenceInput {
  identityVerificationId: string;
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

export class IdentityEvidenceService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async list(identityVerificationId: string, actorAccountId: string) {
    const verification = await this.requireVerification(identityVerificationId);
    const evidence = await this.prisma.verificationEvidence.findMany({
      where: { identityVerificationId },
      orderBy: { createdAt: "desc" },
      select: evidenceSelect,
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: verification.personId,
      action: "IDENTITY_VERIFICATION_EVIDENCE_VIEWED",
      targetType: "IdentityVerification",
      targetId: identityVerificationId,
      newValue: { evidenceCount: evidence.length },
    });
    return evidence;
  }

  async add(input: IdentityEvidenceInput, actorAccountId: string) {
    const verification = await this.requireVerification(input.identityVerificationId);
    ensureOpenVerification(verification.status);
    const evidence = await this.prisma.verificationEvidence.create({
      data: evidenceCreateData(input, actorAccountId),
      select: evidenceSelect,
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: verification.personId,
      action: "IDENTITY_VERIFICATION_EVIDENCE_ADDED",
      targetType: "VerificationEvidence",
      targetId: evidence.id,
      contextType: "IdentityVerification",
      contextId: input.identityVerificationId,
    });
    return evidence;
  }

  async replace(evidenceId: string, input: IdentityEvidenceInput, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.verificationEvidence.findUnique({
        where: { id: evidenceId },
        select: {
          id: true,
          identityVerificationId: true,
          status: true,
          identityVerification: { select: { personId: true, status: true } },
        },
      });
      if (!existing || !existing.identityVerificationId || !existing.identityVerification) {
        throw new NotFoundError("Identity-verification evidence");
      }
      if (existing.identityVerificationId !== input.identityVerificationId) {
        throw new ConflictError("Replacement evidence must remain on the same verification case.");
      }
      if (existing.status !== "ACTIVE") throw new ConflictError("Only active evidence can be replaced.");
      ensureOpenVerification(existing.identityVerification.status);
      const replacement = await transaction.verificationEvidence.create({
        data: evidenceCreateData(input, actorAccountId),
        select: evidenceSelect,
      });
      await transaction.verificationEvidence.update({
        where: { id: evidenceId },
        data: {
          status: "REPLACED",
          replacedByEvidenceId: replacement.id,
          statusChangedAt: new Date(),
          statusChangedByAccountId: actorAccountId,
          statusReason: reason,
        },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: existing.identityVerification.personId,
        action: "IDENTITY_VERIFICATION_EVIDENCE_REPLACED",
        targetType: "VerificationEvidence",
        targetId: evidenceId,
        contextType: "VerificationEvidence",
        contextId: replacement.id,
        newValue: { replacementEvidenceId: replacement.id },
        reason,
      }, transaction);
      return replacement;
    });
  }

  async invalidate(evidenceId: string, reason: string, actorAccountId: string) {
    const evidence = await this.prisma.verificationEvidence.findUnique({
      where: { id: evidenceId },
      select: {
        id: true,
        identityVerificationId: true,
        status: true,
        identityVerification: { select: { personId: true } },
      },
    });
    if (!evidence || !evidence.identityVerificationId || !evidence.identityVerification) {
      throw new NotFoundError("Identity-verification evidence");
    }
    if (evidence.status !== "ACTIVE") throw new ConflictError("Only active evidence can be invalidated.");
    const updated = await this.prisma.verificationEvidence.update({
      where: { id: evidenceId },
      data: {
        status: "INVALIDATED",
        statusChangedAt: new Date(),
        statusChangedByAccountId: actorAccountId,
        statusReason: reason,
      },
      select: evidenceSelect,
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: evidence.identityVerification.personId,
      action: "IDENTITY_VERIFICATION_EVIDENCE_INVALIDATED",
      targetType: "VerificationEvidence",
      targetId: evidenceId,
      reason,
    });
    return updated;
  }

  async expireDue(actorAccountId?: string) {
    const now = new Date();
    const cutoff = dateOnlyExpiryCutoff(now);
    const due = await this.prisma.verificationEvidence.findMany({
      where: { status: "ACTIVE", expiresAt: { lt: cutoff } },
      select: {
        id: true,
        identityVerification: { select: { personId: true } },
        personClassification: { select: { personId: true } },
        registrationRequest: { select: { applicantPersonId: true } },
        residentUpdateRequest: { select: { personId: true } },
      },
      take: 500,
    });
    if (due.length === 0) return { expired: 0 };
    let expiredCount = 0;
    await this.prisma.$transaction(async (transaction) => {
      for (const evidence of due) {
        const result = await transaction.verificationEvidence.updateMany({
          where: { id: evidence.id, status: "ACTIVE" },
          data: {
            status: "EXPIRED",
            statusChangedAt: now,
            ...(actorAccountId ? { statusChangedByAccountId: actorAccountId } : {}),
            statusReason: "Evidence validity date elapsed",
          },
        });
        if (result.count === 0) continue;
        expiredCount += 1;
        await this.audit.record({
          ...(actorAccountId ? { actorAccountId } : {}),
          subjectPersonId: evidence.identityVerification?.personId
            ?? evidence.personClassification?.personId
            ?? evidence.registrationRequest?.applicantPersonId
            ?? evidence.residentUpdateRequest?.personId
            ?? null,
          action: "VERIFICATION_EVIDENCE_EXPIRED",
          targetType: "VerificationEvidence",
          targetId: evidence.id,
        }, transaction);
      }
    });
    return { expired: expiredCount };
  }

  private async requireVerification(identityVerificationId: string) {
    const verification = await this.prisma.identityVerification.findUnique({
      where: { id: identityVerificationId },
      select: { id: true, personId: true, status: true },
    });
    if (!verification) throw new NotFoundError("Identity verification");
    return verification;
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
  checksum: true,
  issuedAt: true,
  expiresAt: true,
  status: true,
  replacedByEvidenceId: true,
  statusChangedAt: true,
  statusReason: true,
  createdAt: true,
} satisfies Prisma.VerificationEvidenceSelect;

function evidenceCreateData(input: IdentityEvidenceInput, actorAccountId: string): Prisma.VerificationEvidenceUncheckedCreateInput {
  return {
    identityVerificationId: input.identityVerificationId,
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
  };
}

function ensureOpenVerification(status: string) {
  if (!(status === "PENDING" || status === "UNDER_REVIEW")) {
    throw new ConflictError("Evidence can only be changed while identity verification is open.");
  }
}
