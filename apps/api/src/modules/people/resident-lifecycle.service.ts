import type { HouseholdRelationship, PrismaClient, ResidencyEndReason } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";
import { addressCreateData } from "./people.mappers.js";
import type { AddressInput } from "./people.schemas.js";

interface ReactivateResidencyInput {
  startedAt: Date;
  address: AddressInput;
  householdId?: string | undefined;
  householdRelationship?: HouseholdRelationship | undefined;
  notes?: string | undefined;
}

export class ResidentLifecycleService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async endResidency(
    personId: string,
    endedAt: Date,
    endReason: ResidencyEndReason,
    notes: string | undefined,
    actorAccountId: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const profile = await transaction.residentProfile.findUnique({
        where: { personId },
        select: {
          id: true,
          status: true,
          periods: { where: { status: "ACTIVE" }, select: { id: true, startedAt: true, addressId: true }, take: 1 },
        },
      });
      const period = profile?.periods[0];
      if (!profile || profile.status !== "ACTIVE" || !period) throw new ConflictError("This person has no active residency period.");
      if (endedAt < period.startedAt) throw new ConflictError("Residency cannot end before the active period started.");

      await transaction.residencyPeriod.update({
        where: { id: period.id },
        data: { status: "ENDED", endedAt, endReason, ...(notes ? { notes } : {}) },
      });
      await transaction.residentProfile.update({ where: { id: profile.id }, data: { status: "INACTIVE" } });
      await transaction.personAddress.updateMany({
        where: { personId, type: "CURRENT_RESIDENCE", validTo: null },
        data: { type: "FORMER", validTo: endedAt },
      });
      await transaction.householdMember.updateMany({ where: { personId, leftAt: null }, data: { leftAt: endedAt } });
      if (endReason === "DECEASED") {
        await transaction.person.update({ where: { id: personId }, data: { status: "DECEASED", updatedByAccountId: actorAccountId } });
      }
      await this.audit.record({
        actorAccountId,
        subjectPersonId: personId,
        action: "RESIDENCY_ENDED",
        targetType: "ResidencyPeriod",
        targetId: period.id,
        oldValue: { status: "ACTIVE", residentProfileStatus: profile.status },
        newValue: { status: "ENDED", residentProfileStatus: "INACTIVE", endedAt: endedAt.toISOString(), endReason },
        reason: notes ?? endReason,
      }, transaction);
      return { residentProfileId: profile.id, residencyPeriodId: period.id, status: "INACTIVE", endedAt, endReason };
    });
  }

  async reactivate(personId: string, input: ReactivateResidencyInput, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const profile = await transaction.residentProfile.findUnique({
        where: { personId },
        select: {
          id: true,
          status: true,
          person: { select: { status: true } },
          periods: { where: { status: "ACTIVE" }, select: { id: true }, take: 1 },
        },
      });
      if (!profile) throw new NotFoundError("Resident profile");
      if (profile.person.status !== "ACTIVE") throw new ConflictError("Only an active person can have residency restored.");
      if (profile.status !== "INACTIVE" || profile.periods.length > 0) throw new ConflictError("This resident already has an active residency period.");
      if (input.householdId) {
        const household = await transaction.household.findFirst({ where: { id: input.householdId, status: "ACTIVE" }, select: { id: true } });
        if (!household) throw new NotFoundError("Active household");
        const existingMembership = await transaction.householdMember.findFirst({ where: { personId, leftAt: null }, select: { id: true } });
        if (existingMembership) throw new ConflictError("This person already has an active household membership.");
        if (input.householdRelationship === "HEAD") {
          const head = await transaction.householdMember.findFirst({
            where: { householdId: input.householdId, relationshipToHead: "HEAD", leftAt: null }, select: { id: true },
          });
          if (head) throw new ConflictError("The selected household already has an active head.");
        }
      }

      const address = await transaction.address.create({ data: addressCreateData(input.address), select: { id: true } });
      const period = await transaction.residencyPeriod.create({
        data: {
          residentProfileId: profile.id,
          addressId: address.id,
          startedAt: input.startedAt,
          verifiedByAccountId: actorAccountId,
          ...(input.notes ? { notes: input.notes } : {}),
        },
        select: { id: true, status: true, startedAt: true },
      });
      await transaction.residentProfile.update({ where: { id: profile.id }, data: { status: "ACTIVE" } });
      await transaction.personAddress.create({
        data: {
          personId,
          addressId: address.id,
          type: "CURRENT_RESIDENCE",
          verificationStatus: "VERIFIED",
          verifiedByAccountId: actorAccountId,
          verifiedAt: new Date(),
          validFrom: input.startedAt,
        },
      });
      if (input.householdId && input.householdRelationship) {
        await transaction.householdMember.create({
          data: {
            householdId: input.householdId,
            personId,
            relationshipToHead: input.householdRelationship,
            joinedAt: input.startedAt,
            createdByAccountId: actorAccountId,
          },
        });
      }
      await this.audit.record({
        actorAccountId,
        subjectPersonId: personId,
        action: "RESIDENCY_REACTIVATED",
        targetType: "ResidencyPeriod",
        targetId: period.id,
        oldValue: { residentProfileStatus: profile.status },
        newValue: { residentProfileStatus: "ACTIVE", startedAt: input.startedAt.toISOString(), addressId: address.id },
        reason: input.notes ?? "Resident returned and residency was reverified",
      }, transaction);
      return { residentProfileId: profile.id, residencyPeriodId: period.id, status: "ACTIVE", startedAt: period.startedAt };
    });
  }
}
