import type { HouseholdRelationship, PrismaClient } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";
import { addressCreateData } from "./people.mappers.js";
import type { AddressInput } from "./people.schemas.js";

export class HouseholdLifecycleService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async transferHead(
    householdId: string,
    input: { newHeadMemberId: string; formerHeadRelationship: Exclude<HouseholdRelationship, "HEAD">; reason: string },
    actorAccountId: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const household = await transaction.household.findFirst({
        where: { id: householdId, status: "ACTIVE" },
        select: {
          id: true,
          members: {
            where: { leftAt: null },
            select: { id: true, personId: true, relationshipToHead: true },
          },
        },
      });
      if (!household) throw new NotFoundError("Active household");
      const currentHead = household.members.find((member) => member.relationshipToHead === "HEAD");
      const newHead = household.members.find((member) => member.id === input.newHeadMemberId);
      if (!currentHead) throw new ConflictError("The household has no current head to transfer.");
      if (!newHead) throw new NotFoundError("Active household member");
      if (newHead.id === currentHead.id) throw new ConflictError("The selected member is already the household head.");
      const now = new Date();
      await transaction.householdMember.update({
        where: { id: currentHead.id },
        data: {
          relationshipToHead: input.formerHeadRelationship,
          relationshipChangedAt: now,
          relationshipChangedByAccountId: actorAccountId,
          relationshipChangeReason: input.reason,
        },
      });
      const updated = await transaction.householdMember.update({
        where: { id: newHead.id },
        data: {
          relationshipToHead: "HEAD",
          relationshipChangedAt: now,
          relationshipChangedByAccountId: actorAccountId,
          relationshipChangeReason: input.reason,
        },
        select: { id: true, personId: true, relationshipToHead: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: newHead.personId,
        action: "HOUSEHOLD_HEAD_TRANSFERRED",
        targetType: "Household",
        targetId: householdId,
        oldValue: { headMemberId: currentHead.id, headPersonId: currentHead.personId },
        newValue: { headMemberId: newHead.id, headPersonId: newHead.personId },
        reason: input.reason,
      }, transaction);
      return updated;
    });
  }

  async correctRelationship(
    householdId: string,
    memberId: string,
    relationshipToHead: Exclude<HouseholdRelationship, "HEAD">,
    reason: string,
    actorAccountId: string,
  ) {
    const member = await this.prisma.householdMember.findFirst({
      where: { id: memberId, householdId, leftAt: null, household: { status: "ACTIVE" } },
      select: { id: true, personId: true, relationshipToHead: true },
    });
    if (!member) throw new NotFoundError("Active household member");
    if (member.relationshipToHead === "HEAD") {
      throw new ConflictError("Use the head-transfer workflow to change the current household head.");
    }
    if (member.relationshipToHead === relationshipToHead) throw new ConflictError("The member already has this relationship.");
    const updated = await this.prisma.householdMember.update({
      where: { id: memberId },
      data: {
        relationshipToHead,
        relationshipChangedAt: new Date(),
        relationshipChangedByAccountId: actorAccountId,
        relationshipChangeReason: reason,
      },
      select: { id: true, personId: true, relationshipToHead: true, relationshipChangedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: member.personId,
      action: "HOUSEHOLD_RELATIONSHIP_CORRECTED",
      targetType: "HouseholdMember",
      targetId: memberId,
      contextType: "Household",
      contextId: householdId,
      oldValue: { relationshipToHead: member.relationshipToHead },
      newValue: { relationshipToHead },
      reason,
    });
    return updated;
  }

  async relocate(
    householdId: string,
    input: { address: AddressInput; effectiveAt: Date; remainsInBarangay: boolean; reason: string },
    actorAccountId: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const household = await transaction.household.findFirst({
        where: { id: householdId, status: "ACTIVE" },
        select: {
          id: true,
          addressId: true,
          createdAt: true,
          addressHistory: { orderBy: { validTo: "desc" }, select: { validTo: true }, take: 1 },
          members: { where: { leftAt: null }, select: { joinedAt: true } },
        },
      });
      if (!household) throw new NotFoundError("Active household");
      const priorStart = household.addressHistory[0]?.validTo ?? household.createdAt;
      if (input.effectiveAt <= priorStart) throw new ConflictError("Relocation must be after the current address began.");
      if (!input.remainsInBarangay && household.members.some((member) => member.joinedAt > input.effectiveAt)) {
        throw new ConflictError("Relocation cannot end a membership before it began.");
      }
      const newAddress = await transaction.address.create({ data: addressCreateData(input.address), select: { id: true } });
      await transaction.householdAddressHistory.create({
        data: {
          householdId,
          addressId: household.addressId,
          validFrom: priorStart,
          validTo: input.effectiveAt,
          relocationReason: input.reason,
          changedByAccountId: actorAccountId,
        },
      });
      const status = input.remainsInBarangay ? "ACTIVE" : "RELOCATED";
      const updated = await transaction.household.update({
        where: { id: householdId },
        data: {
          addressId: newAddress.id,
          status,
          statusReason: input.reason,
          statusChangedAt: new Date(),
          statusChangedByAccountId: actorAccountId,
        },
        select: { id: true, householdNumber: true, addressId: true, status: true },
      });
      if (!input.remainsInBarangay) {
        await transaction.householdMember.updateMany({
          where: { householdId, leftAt: null },
          data: { leftAt: input.effectiveAt },
        });
      }
      await this.audit.record({
        actorAccountId,
        action: "HOUSEHOLD_RELOCATED",
        targetType: "Household",
        targetId: householdId,
        oldValue: { addressId: household.addressId, status: "ACTIVE" },
        newValue: { addressId: newAddress.id, status },
        reason: input.reason,
      }, transaction);
      return updated;
    });
  }

  async dissolve(householdId: string, effectiveAt: Date, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const household = await transaction.household.findFirst({
        where: { id: householdId, status: { in: ["ACTIVE", "RELOCATED"] } },
        select: { id: true, status: true, members: { where: { leftAt: null }, select: { joinedAt: true } } },
      });
      if (!household) throw new NotFoundError("Current household");
      if (household.members.some((member) => member.joinedAt > effectiveAt)) {
        throw new ConflictError("Dissolution cannot end a membership before it began.");
      }
      await transaction.householdMember.updateMany({ where: { householdId, leftAt: null }, data: { leftAt: effectiveAt } });
      const updated = await transaction.household.update({
        where: { id: householdId },
        data: {
          status: "DISSOLVED",
          statusReason: reason,
          statusChangedAt: new Date(),
          statusChangedByAccountId: actorAccountId,
        },
        select: { id: true, status: true, statusChangedAt: true },
      });
      await this.audit.record({
        actorAccountId,
        action: "HOUSEHOLD_DISSOLVED",
        targetType: "Household",
        targetId: householdId,
        oldValue: { status: household.status },
        newValue: { status: "DISSOLVED", effectiveAt: effectiveAt.toISOString() },
        reason,
      }, transaction);
      return updated;
    });
  }

  async archive(householdId: string, reason: string, actorAccountId: string) {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: { id: true, status: true, members: { where: { leftAt: null }, select: { id: true }, take: 1 } },
    });
    if (!household) throw new NotFoundError("Household");
    if (!(household.status === "DISSOLVED" || household.status === "RELOCATED")) {
      throw new ConflictError("Only a dissolved or relocated household can be archived.");
    }
    if (household.members.length > 0) throw new ConflictError("End all active memberships before archiving the household.");
    return this.changeStatus(householdId, household.status, "ARCHIVED", reason, actorAccountId);
  }

  async restore(householdId: string, reason: string, actorAccountId: string) {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: { id: true, status: true, members: { where: { leftAt: null }, select: { id: true }, take: 1 } },
    });
    if (!household) throw new NotFoundError("Household");
    if (!(household.status === "DISSOLVED" || household.status === "RELOCATED" || household.status === "ARCHIVED")) {
      throw new ConflictError("Only a non-active household can be restored.");
    }
    if (household.members.length > 0) throw new ConflictError("A restored household must begin without active memberships.");
    return this.changeStatus(householdId, household.status, "ACTIVE", reason, actorAccountId);
  }

  async addressHistory(householdId: string) {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: {
        id: true,
        addressId: true,
        address: true,
        addressHistory: { orderBy: { validTo: "desc" }, include: { address: true } },
      },
    });
    if (!household) throw new NotFoundError("Household");
    return household;
  }

  private async changeStatus(
    householdId: string,
    oldStatus: "ACTIVE" | "RELOCATED" | "DISSOLVED" | "ARCHIVED",
    status: "ACTIVE" | "ARCHIVED",
    reason: string,
    actorAccountId: string,
  ) {
    const updated = await this.prisma.household.update({
      where: { id: householdId },
      data: {
        status,
        statusReason: reason,
        statusChangedAt: new Date(),
        statusChangedByAccountId: actorAccountId,
      },
      select: { id: true, status: true, statusChangedAt: true },
    });
    await this.audit.record({
      actorAccountId,
      action: status === "ACTIVE" ? "HOUSEHOLD_RESTORED" : "HOUSEHOLD_ARCHIVED",
      targetType: "Household",
      targetId: householdId,
      oldValue: { status: oldStatus },
      newValue: { status },
      reason,
    });
    return updated;
  }
}
