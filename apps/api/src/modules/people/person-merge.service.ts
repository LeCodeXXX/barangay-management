import type { Prisma, PrismaClient } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";

export class PersonMergeService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async review(sourcePersonId: string, targetPersonId: string) {
    ensureDifferentPeople(sourcePersonId, targetPersonId);
    const [source, target] = await Promise.all([
      this.personSummary(sourcePersonId),
      this.personSummary(targetPersonId),
    ]);
    if (!source) throw new NotFoundError("Source person");
    if (!target) throw new NotFoundError("Target person");
    return {
      source,
      target,
      blockers: source.activeOfficialAssignments > 0
        ? ["The source person has a current official assignment that must be ended or revoked first."]
        : [],
      downstreamImpact: unavailableDownstreamImpact,
      mergeBehavior: "Historical records retain the source person ID. New workflows must use the canonical target person ID.",
    };
  }

  async list(
    input: { personId?: string | undefined; status?: "ACTIVE" | "REVERTED" | undefined; page: number; pageSize: number },
    actorAccountId: string,
  ) {
    const where: Prisma.PersonMergeWhereInput = {
      ...(input.personId
        ? { OR: [{ sourcePersonId: input.personId }, { targetPersonId: input.personId }] }
        : {}),
      ...(input.status === "ACTIVE" ? { revertedAt: null } : {}),
      ...(input.status === "REVERTED" ? { revertedAt: { not: null } } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.personMerge.findMany({
        where,
        orderBy: { mergedAt: "desc" },
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize,
        select: {
          id: true,
          reason: true,
          mergedByAccountId: true,
          mergedAt: true,
          revertedByAccountId: true,
          revertedAt: true,
          revertReason: true,
          sourcePerson: { select: personNameSelect },
          targetPerson: { select: personNameSelect },
        },
      }),
      this.prisma.personMerge.count({ where }),
    ]);
    await this.audit.record({
      actorAccountId,
      ...(input.personId ? { subjectPersonId: input.personId } : {}),
      action: "PERSON_MERGE_HISTORY_VIEWED",
      targetType: "PersonMergeCollection",
      targetId: input.personId ?? "all",
      newValue: { status: input.status ?? null, page: input.page, resultCount: items.length },
    });
    return { items, page: input.page, pageSize: input.pageSize, total };
  }

  async merge(input: {
    sourcePersonId: string;
    targetPersonId: string;
    reason: string;
    reviewedSourceUpdatedAt: Date;
    reviewedTargetUpdatedAt: Date;
  }, actorAccountId: string) {
    ensureDifferentPeople(input.sourcePersonId, input.targetPersonId);
    return this.prisma.$transaction(async (transaction) => {
      const [source, target, activeAuthority] = await Promise.all([
        transaction.person.findUnique({ where: { id: input.sourcePersonId } }),
        transaction.person.findUnique({ where: { id: input.targetPersonId }, select: { id: true, status: true, updatedAt: true } }),
        transaction.officialAssignment.count({
          where: { personId: input.sourcePersonId, status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] } },
        }),
      ]);
      if (!source) throw new NotFoundError("Source person");
      if (!target) throw new NotFoundError("Target person");
      if (source.status !== "ACTIVE" || target.status !== "ACTIVE") throw new ConflictError("Both people must be active before merging.");
      if (source.mergedIntoPersonId) throw new ConflictError("The source person is already merged.");
      if (activeAuthority > 0) throw new ConflictError("End or revoke the source person's official assignments before merging.");
      if (source.updatedAt.getTime() !== input.reviewedSourceUpdatedAt.getTime()
        || target.updatedAt.getTime() !== input.reviewedTargetUpdatedAt.getTime()) {
        throw new ConflictError("One of the people records changed after merge review. Review them again.", "STALE_MERGE_REVIEW");
      }

      const merge = await transaction.personMerge.create({
        data: {
          sourcePersonId: source.id,
          targetPersonId: target.id,
          reason: input.reason,
          sourceSnapshot: personSnapshot(source),
          mergedByAccountId: actorAccountId,
        },
        select: { id: true, sourcePersonId: true, targetPersonId: true, mergedAt: true },
      });
      await transaction.person.update({
        where: { id: source.id },
        data: { status: "MERGED", mergedIntoPersonId: target.id, updatedByAccountId: actorAccountId },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: source.id,
        action: "PERSON_MERGED",
        targetType: "PersonMerge",
        targetId: merge.id,
        oldValue: personSnapshot(source),
        newValue: { status: "MERGED", mergedIntoPersonId: target.id },
        reason: input.reason,
      }, transaction);
      return merge;
    });
  }

  async revert(mergeId: string, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const merge = await transaction.personMerge.findUnique({
        where: { id: mergeId },
        select: {
          id: true,
          sourcePersonId: true,
          targetPersonId: true,
          revertedAt: true,
          sourcePerson: { select: { status: true, mergedIntoPersonId: true } },
        },
      });
      if (!merge) throw new NotFoundError("Person merge");
      if (merge.revertedAt) throw new ConflictError("This person merge was already reverted.");
      if (merge.sourcePerson.status !== "MERGED" || merge.sourcePerson.mergedIntoPersonId !== merge.targetPersonId) {
        throw new ConflictError("The source person no longer matches this merge and cannot be automatically restored.");
      }
      const now = new Date();
      await transaction.person.update({
        where: { id: merge.sourcePersonId },
        data: { status: "ACTIVE", mergedIntoPersonId: null, updatedByAccountId: actorAccountId },
      });
      const reverted = await transaction.personMerge.update({
        where: { id: mergeId },
        data: { revertedAt: now, revertedByAccountId: actorAccountId, revertReason: reason },
        select: { id: true, revertedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: merge.sourcePersonId,
        action: "PERSON_MERGE_REVERTED",
        targetType: "PersonMerge",
        targetId: mergeId,
        oldValue: { status: "MERGED", mergedIntoPersonId: merge.targetPersonId },
        newValue: { status: "ACTIVE", mergedIntoPersonId: null },
        reason,
      }, transaction);
      return reverted;
    });
  }

  private personSummary(personId: string) {
    return this.prisma.person.findUnique({
      where: { id: personId },
      select: {
        id: true,
        legalFirstName: true,
        legalMiddleName: true,
        legalLastName: true,
        unstructuredName: true,
        birthDate: true,
        status: true,
        updatedAt: true,
        residentProfile: { select: { residentNumber: true, status: true } },
        _count: {
          select: {
            contacts: true,
            addresses: true,
            householdMemberships: true,
            classifications: true,
            registrationRequests: true,
            accountLinks: true,
            officialAssignments: true,
          },
        },
        officialAssignments: {
          where: { status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] } },
          select: { id: true },
        },
      },
    }).then((person) => person ? {
      ...person,
      activeOfficialAssignments: person.officialAssignments.length,
      officialAssignments: undefined,
    } : null);
  }
}

const unavailableDownstreamImpact = [
  "documents",
  "financial-assistance",
  "complaints",
  "blotter",
  "programs",
  "elections",
  "emergencies",
].map((module) => ({
  module,
  available: false,
  affectedRecordCount: null,
  note: "Impact counting will activate when this downstream module is implemented.",
}));

const personNameSelect = {
  id: true,
  legalFirstName: true,
  legalMiddleName: true,
  legalLastName: true,
  legalSuffix: true,
  unstructuredName: true,
  status: true,
} satisfies Prisma.PersonSelect;

function ensureDifferentPeople(sourcePersonId: string, targetPersonId: string): void {
  if (sourcePersonId === targetPersonId) throw new ConflictError("A person cannot be merged into the same record.");
}

function personSnapshot(person: {
  id: string;
  legalFirstName: string | null;
  legalMiddleName: string | null;
  legalLastName: string | null;
  legalSuffix: string | null;
  unstructuredName: string | null;
  normalizedName: string;
  birthDate: Date | null;
  status: string;
  updatedAt: Date;
}): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify({
    id: person.id,
    legalFirstName: person.legalFirstName,
    legalMiddleName: person.legalMiddleName,
    legalLastName: person.legalLastName,
    legalSuffix: person.legalSuffix,
    unstructuredName: person.unstructuredName,
    normalizedName: person.normalizedName,
    birthDate: person.birthDate,
    status: person.status,
    updatedAt: person.updatedAt,
  })) as Prisma.InputJsonValue;
}
