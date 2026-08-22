import type { PrismaClient, ResidencyAssessmentResult } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";

type NonresidentResult = Exclude<ResidencyAssessmentResult, "VERIFIED_RESIDENT">;

export class NonresidentAssessmentService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async assess(
    personId: string,
    input: { registrationRequestId?: string | undefined; result: NonresidentResult; reasonCode: string; notes?: string | undefined },
    actorAccountId: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const [person, activeResident, registration] = await Promise.all([
        transaction.person.findFirst({ where: { id: personId, status: "ACTIVE" }, select: { id: true } }),
        transaction.residentProfile.findFirst({
          where: { personId, status: "ACTIVE", periods: { some: { status: "ACTIVE" } } },
          select: { id: true },
        }),
        input.registrationRequestId
          ? transaction.residentRegistrationRequest.findUnique({
              where: { id: input.registrationRequestId },
              select: {
                id: true,
                applicantPersonId: true,
                status: true,
                submittedByAccountId: true,
                reviewedByAccountId: true,
                submissionChannel: true,
              },
            })
          : Promise.resolve(null),
      ]);
      if (!person) throw new NotFoundError("Active person");
      if (activeResident) throw new ConflictError("An active resident cannot be recorded as a non-resident.");
      if (input.registrationRequestId) {
        if (!registration || registration.applicantPersonId !== personId) throw new NotFoundError("Matching registration request");
        if (registration.status !== "UNDER_REVIEW" || registration.reviewedByAccountId !== actorAccountId) {
          throw new ConflictError("Only the assigned reviewer can assess an under-review registration.");
        }
        if (registration.submittedByAccountId === actorAccountId) {
          throw new ConflictError("The registration submitter cannot perform its residency assessment.", "SEPARATION_OF_DUTIES");
        }
      }
      const assessment = await transaction.residencyAssessment.create({
        data: {
          personId,
          result: input.result,
          assessedByAccountId: actorAccountId,
          reasonCode: input.reasonCode,
          ...(input.registrationRequestId ? { registrationRequestId: input.registrationRequestId } : {}),
          ...(input.notes ? { notes: input.notes } : {}),
        },
        select: { id: true, personId: true, result: true, reasonCode: true, assessedAt: true },
      });
      if (registration) {
        await transaction.residentRegistrationRequest.update({
          where: { id: registration.id },
          data: {
            status: input.result === "CONFIRMED_NON_RESIDENT" ? "REJECTED" : "UNDER_REVIEW",
            reviewedByAccountId: actorAccountId,
            reviewedAt: input.result === "CONFIRMED_NON_RESIDENT" ? new Date() : null,
            decisionReasonCode: input.result === "CONFIRMED_NON_RESIDENT" ? input.reasonCode : null,
            ...(input.notes ? { reviewNotes: input.notes } : {}),
          },
        });
      }
      await this.audit.record({
        actorAccountId,
        subjectPersonId: personId,
        action: `RESIDENCY_ASSESSMENT_${input.result}`,
        targetType: "ResidencyAssessment",
        targetId: assessment.id,
        ...(registration ? { intakeChannel: registration.submissionChannel } : {}),
        ...(input.registrationRequestId ? { contextType: "ResidentRegistrationRequest", contextId: input.registrationRequestId } : {}),
        reason: input.reasonCode,
      }, transaction);
      return assessment;
    });
  }

  async list(personId: string, actorAccountId: string) {
    const person = await this.prisma.person.findUnique({ where: { id: personId }, select: { id: true } });
    if (!person) throw new NotFoundError("Person");
    const assessments = await this.prisma.residencyAssessment.findMany({
      where: { personId },
      orderBy: { assessedAt: "desc" },
      select: {
        id: true,
        result: true,
        reasonCode: true,
        notes: true,
        assessedAt: true,
        assessedByAccountId: true,
        registrationRequestId: true,
      },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: personId,
      action: "RESIDENCY_ASSESSMENTS_VIEWED",
      targetType: "Person",
      targetId: personId,
      newValue: { resultCount: assessments.length },
    });
    return assessments;
  }
}
