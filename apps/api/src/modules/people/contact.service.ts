import { randomUUID } from "node:crypto";
import type { ContactType, Prisma, PrismaClient } from "@prisma/client";
import { ApplicationError, ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { encryptField } from "../../shared/security/field-encryption.js";
import { sha256 } from "../../shared/utils/normalization.js";
import { AuditService } from "../audit/audit.service.js";

interface CreateContactInput {
  type: ContactType;
  value: string;
  isPrimary: boolean;
}

export class ContactService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
    private readonly encryptionKey: string,
  ) {}

  async list(personId: string, includeHistory: boolean, page: number, pageSize: number, actorAccountId: string) {
    const person = await this.prisma.person.findUnique({ where: { id: personId }, select: { id: true } });
    if (!person) throw new NotFoundError("Person");
    const where: Prisma.PersonContactWhereInput = { personId, ...(!includeHistory ? { validTo: null } : {}) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.personContact.findMany({
        where,
        orderBy: [{ validTo: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          type: true,
          value: true,
          maskedValue: true,
          isPrimary: true,
          verifiedAt: true,
          verificationMethod: true,
          invalidatedAt: true,
          invalidationReason: true,
          validFrom: true,
          validTo: true,
          source: true,
          createdAt: true,
        },
      }),
      this.prisma.personContact.count({ where }),
    ]);
    const response = {
      items: items.map(({ value, ...item }) => ({ ...item, maskedValue: item.maskedValue ?? maskContact(item.type, value ?? "") })),
      page,
      pageSize,
      total,
    };
    await this.audit.record({
      actorAccountId,
      subjectPersonId: personId,
      action: "PERSON_CONTACT_HISTORY_VIEWED",
      targetType: "Person",
      targetId: personId,
      newValue: { includeHistory, page, pageSize, resultCount: items.length },
    });
    return response;
  }

  async create(personId: string, input: CreateContactInput, actorAccountId: string) {
    validateContactValue(input.type, input.value);
    const normalizedValue = normalizeContact(input.type, input.value);
    const contactId = randomUUID();
    return this.prisma.$transaction(async (transaction) => {
      const [person, duplicate] = await Promise.all([
        transaction.person.findFirst({ where: { id: personId, status: "ACTIVE" }, select: { id: true } }),
        transaction.personContact.findFirst({
          where: { personId, type: input.type, normalizedValueHash: sha256(normalizedValue), validTo: null },
          select: { id: true },
        }),
      ]);
      if (!person) throw new NotFoundError("Active person");
      if (duplicate) throw new ConflictError("This active contact already exists for the person.");
      if (input.isPrimary) {
        await transaction.personContact.updateMany({
          where: { personId, type: input.type, validTo: null, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      const contact = await transaction.personContact.create({
        data: {
          id: contactId,
          personId,
          type: input.type,
          valueCiphertext: encryptField(input.value.trim(), this.encryptionKey, contactContext(contactId)),
          maskedValue: maskContact(input.type, input.value),
          normalizedValueHash: sha256(normalizedValue),
          isPrimary: input.isPrimary,
          source: "STAFF_ENTERED",
          createdByAccountId: actorAccountId,
        },
        select: { id: true, type: true, maskedValue: true, isPrimary: true, verifiedAt: true, validFrom: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: personId,
        action: "PERSON_CONTACT_CREATED",
        targetType: "PersonContact",
        targetId: contact.id,
        newValue: { type: contact.type, maskedValue: contact.maskedValue, isPrimary: contact.isPrimary },
      }, transaction);
      return contact;
    });
  }

  async verify(contactId: string, verificationMethod: string, reason: string, actorAccountId: string) {
    const contact = await this.requireActive(contactId);
    const now = new Date();
    const updated = await this.prisma.personContact.update({
      where: { id: contactId },
      data: { verifiedAt: now, verifiedByAccountId: actorAccountId, verificationMethod },
      select: { id: true, type: true, maskedValue: true, verifiedAt: true, verificationMethod: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: contact.personId,
      action: "PERSON_CONTACT_VERIFIED",
      targetType: "PersonContact",
      targetId: contactId,
      reason,
      newValue: { verifiedAt: now.toISOString(), verificationMethod },
    });
    return updated;
  }

  async makePrimary(contactId: string, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const contact = await transaction.personContact.findUnique({
        where: { id: contactId },
        select: { id: true, personId: true, type: true, validTo: true, isPrimary: true },
      });
      if (!contact) throw new NotFoundError("Person contact");
      if (contact.validTo) throw new ConflictError("Only an active contact can become primary.");
      await transaction.personContact.updateMany({
        where: { personId: contact.personId, type: contact.type, validTo: null, isPrimary: true, id: { not: contactId } },
        data: { isPrimary: false },
      });
      const updated = await transaction.personContact.update({
        where: { id: contactId },
        data: { isPrimary: true },
        select: { id: true, type: true, maskedValue: true, isPrimary: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: contact.personId,
        action: "PERSON_CONTACT_PRIMARY_CHANGED",
        targetType: "PersonContact",
        targetId: contactId,
        oldValue: { isPrimary: contact.isPrimary },
        newValue: { isPrimary: true },
        reason,
      }, transaction);
      return updated;
    });
  }

  async invalidate(contactId: string, reason: string, actorAccountId: string) {
    const contact = await this.requireActive(contactId);
    const now = new Date();
    const updated = await this.prisma.personContact.update({
      where: { id: contactId },
      data: {
        isPrimary: false,
        validTo: now,
        invalidatedAt: now,
        invalidatedByAccountId: actorAccountId,
        invalidationReason: reason,
      },
      select: { id: true, type: true, maskedValue: true, isPrimary: true, validTo: true },
    });
    await this.audit.record({
      actorAccountId,
      subjectPersonId: contact.personId,
      action: "PERSON_CONTACT_INVALIDATED",
      targetType: "PersonContact",
      targetId: contactId,
      reason,
    });
    return updated;
  }

  async replace(contactId: string, value: string, reason: string, actorAccountId: string) {
    const now = new Date();
    const replacementId = randomUUID();
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.personContact.findUnique({
        where: { id: contactId },
        select: { id: true, personId: true, type: true, isPrimary: true, validTo: true, maskedValue: true },
      });
      if (!existing) throw new NotFoundError("Person contact");
      if (existing.validTo) throw new ConflictError("Only an active contact can be replaced.");
      validateContactValue(existing.type, value);
      const normalizedValue = normalizeContact(existing.type, value);
      const duplicate = await transaction.personContact.findFirst({
        where: {
          personId: existing.personId,
          type: existing.type,
          normalizedValueHash: sha256(normalizedValue),
          validTo: null,
          id: { not: contactId },
        },
        select: { id: true },
      });
      if (duplicate) throw new ConflictError("The replacement contact is already active for this person.");
      await transaction.personContact.update({
        where: { id: contactId },
        data: {
          isPrimary: false,
          validTo: now,
          invalidatedAt: now,
          invalidatedByAccountId: actorAccountId,
          invalidationReason: reason,
        },
      });
      const replacement = await transaction.personContact.create({
        data: {
          id: replacementId,
          personId: existing.personId,
          type: existing.type,
          valueCiphertext: encryptField(value.trim(), this.encryptionKey, contactContext(replacementId)),
          maskedValue: maskContact(existing.type, value),
          normalizedValueHash: sha256(normalizedValue),
          isPrimary: existing.isPrimary,
          source: "STAFF_ENTERED",
          createdByAccountId: actorAccountId,
        },
        select: { id: true, type: true, maskedValue: true, isPrimary: true, validFrom: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: existing.personId,
        action: "PERSON_CONTACT_REPLACED",
        targetType: "PersonContact",
        targetId: replacement.id,
        contextType: "PersonContact",
        contextId: contactId,
        oldValue: { maskedValue: existing.maskedValue },
        newValue: { maskedValue: replacement.maskedValue },
        reason,
      }, transaction);
      return replacement;
    });
  }

  private async requireActive(contactId: string) {
    const contact = await this.prisma.personContact.findUnique({
      where: { id: contactId },
      select: { id: true, personId: true, validTo: true },
    });
    if (!contact) throw new NotFoundError("Person contact");
    if (contact.validTo) throw new ConflictError("Only an active contact can be changed.");
    return contact;
  }
}

export function normalizeContact(type: ContactType, value: string): string {
  const trimmed = value.trim();
  return type === "EMAIL" ? trimmed.toLowerCase() : trimmed.replace(/[^0-9+]/gu, "");
}

export function maskContact(type: ContactType, value: string): string {
  const trimmed = value.trim();
  if (type === "EMAIL") {
    const [local = "", domain = ""] = trimmed.split("@");
    return domain ? `${local.slice(0, 1) || "*"}***@${domain}` : "***";
  }
  const normalized = trimmed.replace(/\D/gu, "");
  return normalized.length > 4 ? `${"*".repeat(Math.min(8, normalized.length - 4))}${normalized.slice(-4)}` : "****";
}

function contactContext(contactId: string): string {
  return `person-contact:${contactId}`;
}

function validateContactValue(type: ContactType, value: string): void {
  if (type === "EMAIL" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value.trim())) {
    throw new ApplicationError("A valid email address is required.", 400, "INVALID_CONTACT_VALUE");
  }
  if (type !== "EMAIL" && value.replace(/\D/gu, "").length < 7) {
    throw new ApplicationError("A valid phone number is required.", 400, "INVALID_CONTACT_VALUE");
  }
}
