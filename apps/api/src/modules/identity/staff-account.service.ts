import argon2 from "argon2";
import type { PrismaClient } from "@prisma/client";
import { AuditService } from "../audit/audit.service.js";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { normalizeLoginIdentifier } from "../../shared/utils/normalization.js";

export class StaffAccountService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async provision(input: { personId: string; email: string; temporaryPassword: string }, actorAccountId: string) {
    const passwordHash = await argon2.hash(input.temporaryPassword, { type: argon2.argon2id });
    return this.prisma.$transaction(async (transaction) => {
      const person = await transaction.person.findUnique({
        where: { id: input.personId },
        select: {
          id: true,
          status: true,
          accountLinks: { where: { status: "ACTIVE" }, select: { accountId: true } },
          identityChecks: { where: { status: "VERIFIED" }, select: { id: true }, take: 1 },
        },
      });
      if (!person) throw new NotFoundError("Person");
      if (person.status !== "ACTIVE" || person.identityChecks.length === 0) {
        throw new ConflictError("A staff account requires an active, identity-verified person.");
      }
      if (person.accountLinks.length > 0) throw new ConflictError("This person already has an active account link.");
      const normalizedEmail = normalizeLoginIdentifier(input.email);
      const existingIdentifier = await transaction.accountIdentifier.findUnique({
        where: { normalizedValue: normalizedEmail },
        select: { id: true },
      });
      if (existingIdentifier) throw new ConflictError("This email is already in use.");

      const account = await transaction.account.create({
        data: {
          status: "ACTIVE",
          identityStatus: "VERIFIED",
          passwordHash,
          mustChangePassword: true,
          identifiers: {
            create: {
              type: "EMAIL",
              value: input.email,
              normalizedValue: normalizedEmail,
              isPrimary: true,
              verifiedAt: new Date(),
            },
          },
          personLinks: {
            create: {
              personId: input.personId,
              status: "ACTIVE",
              linkedByAccountId: actorAccountId,
              linkedAt: new Date(),
            },
          },
        },
        select: { id: true, status: true, mustChangePassword: true },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: input.personId,
        action: "STAFF_ACCOUNT_PROVISIONED",
        targetType: "Account",
        targetId: account.id,
      }, transaction);
      return account;
    });
  }
}
