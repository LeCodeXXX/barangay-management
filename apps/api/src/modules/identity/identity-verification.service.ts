import type { PrismaClient, VerificationPurpose, VerificationStatus } from "@prisma/client";
import { AuditService } from "../audit/audit.service.js";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { isDateOnlyExpired } from "../../shared/utils/date-only.js";

export class IdentityVerificationService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async list(
    input: {
      status?: VerificationStatus | undefined;
      personId?: string | undefined;
      accountId?: string | undefined;
      page: number;
      pageSize: number;
    },
    actorAccountId: string,
  ) {
    const where = {
      ...(input.status ? { status: input.status } : {}),
      ...(input.personId ? { personId: input.personId } : {}),
      ...(input.accountId ? { accountId: input.accountId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.identityVerification.findMany({
        where,
        orderBy: { submittedAt: "desc" },
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize,
        select: {
          id: true,
          purpose: true,
          status: true,
          verificationMethod: true,
          submittedAt: true,
          reviewedAt: true,
          expiresAt: true,
          person: {
            select: {
              id: true,
              legalFirstName: true,
              legalMiddleName: true,
              legalLastName: true,
              legalSuffix: true,
              unstructuredName: true,
              status: true,
            },
          },
          account: { select: { id: true, status: true, identityStatus: true, mfaStatus: true } },
          _count: { select: { evidence: true } },
        },
      }),
      this.prisma.identityVerification.count({ where }),
    ]);
    await this.audit.record({
      actorAccountId,
      ...(input.personId ? { subjectPersonId: input.personId } : {}),
      action: "IDENTITY_VERIFICATION_QUEUE_VIEWED",
      targetType: "IdentityVerificationCollection",
      targetId: input.personId ?? input.accountId ?? "all",
      newValue: { status: input.status ?? null, page: input.page, resultCount: items.length },
    });
    return { items, page: input.page, pageSize: input.pageSize, total };
  }

  async get(verificationId: string, actorAccountId: string) {
    const verification = await this.prisma.identityVerification.findUnique({
      where: { id: verificationId },
      select: {
        id: true,
        purpose: true,
        status: true,
        verificationMethod: true,
        submittedAt: true,
        reviewedByAccountId: true,
        reviewedAt: true,
        rejectionReasonCode: true,
        reviewNotes: true,
        expiresAt: true,
        person: {
          select: {
            id: true,
            legalFirstName: true,
            legalMiddleName: true,
            legalLastName: true,
            legalSuffix: true,
            unstructuredName: true,
            birthDate: true,
            status: true,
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
        evidence: {
          orderBy: { createdAt: "desc" },
          select: {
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
            replacedByEvidenceId: true,
            statusChangedAt: true,
            statusReason: true,
            createdAt: true,
          },
        },
      },
    });
    if (!verification) throw new NotFoundError("Identity verification");
    await this.audit.record({
      actorAccountId,
      subjectPersonId: verification.person.id,
      action: "IDENTITY_VERIFICATION_REVIEW_VIEWED",
      targetType: "IdentityVerification",
      targetId: verificationId,
      newValue: { evidenceCount: verification.evidence.length },
    });
    return verification;
  }

  async create(input: { personId: string; accountId?: string | undefined; purpose: VerificationPurpose; verificationMethod: string }, actorAccountId: string) {
    const [person, account] = await Promise.all([
      this.prisma.person.findUnique({ where: { id: input.personId }, select: { id: true, status: true } }),
      input.accountId
        ? this.prisma.account.findUnique({ where: { id: input.accountId }, select: { id: true } })
        : Promise.resolve(null),
    ]);
    if (!person || person.status !== "ACTIVE") throw new NotFoundError("Active person");
    if (input.accountId && !account) throw new NotFoundError("Account");
    const existing = await this.prisma.identityVerification.findFirst({
      where: { personId: input.personId, purpose: input.purpose, status: { in: ["PENDING", "UNDER_REVIEW"] } },
      select: { id: true },
    });
    if (existing) throw new ConflictError("An open identity verification already exists for this purpose.");
    const verification = await this.prisma.identityVerification.create({
      data: {
        personId: input.personId,
        purpose: input.purpose,
        verificationMethod: input.verificationMethod,
        status: "UNDER_REVIEW",
        ...(input.accountId ? { accountId: input.accountId } : {}),
      },
      select: { id: true, personId: true, purpose: true, status: true, submittedAt: true },
    });
    await this.audit.record({ actorAccountId, subjectPersonId: input.personId, action: "IDENTITY_VERIFICATION_CREATED", targetType: "IdentityVerification", targetId: verification.id });
    return verification;
  }

  async decide(verificationId: string, input: { approved: boolean; reasonCode: string; notes?: string | undefined }, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const verification = await transaction.identityVerification.findUnique({
        where: { id: verificationId },
        select: {
          id: true,
          personId: true,
          accountId: true,
          status: true,
          evidence: { where: { status: "ACTIVE" }, select: { id: true, expiresAt: true } },
        },
      });
      if (!verification) throw new NotFoundError("Identity verification");
      if (!(["PENDING", "UNDER_REVIEW"] as const).includes(verification.status as "PENDING" | "UNDER_REVIEW")) {
        throw new ConflictError("This identity verification already has a final decision.");
      }
      if (input.approved) {
        const now = new Date();
        const usableEvidence = verification.evidence.some((item) => !item.expiresAt || !isDateOnlyExpired(item.expiresAt, now));
        if (!usableEvidence) throw new ConflictError("Active, non-expired evidence is required for identity approval.");
      }
      const status = input.approved ? "VERIFIED" : "REJECTED";
      const updated = await transaction.identityVerification.update({
        where: { id: verificationId },
        data: {
          status,
          reviewedByAccountId: actorAccountId,
          reviewedAt: new Date(),
          rejectionReasonCode: input.approved ? null : input.reasonCode,
          ...(input.notes ? { reviewNotes: input.notes } : {}),
        },
        select: { id: true, status: true, reviewedAt: true },
      });
      if (input.approved && verification.accountId) {
        await transaction.account.update({ where: { id: verification.accountId }, data: { identityStatus: "VERIFIED" } });
      }
      await this.audit.record({
        actorAccountId,
        subjectPersonId: verification.personId,
        action: `IDENTITY_VERIFICATION_${status}`,
        targetType: "IdentityVerification",
        targetId: verificationId,
        reason: input.reasonCode,
      }, transaction);
      return updated;
    });
  }
}
