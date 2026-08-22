import type { PrismaClient } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../shared/errors/application-error.js";
import { AuditService } from "../audit/audit.service.js";
import { isDateOnlyExpired } from "../../shared/utils/date-only.js";

export class AccountLinkService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async link(
    accountId: string,
    personId: string,
    identityVerificationId: string,
    reason: string,
    actorAccountId: string,
  ) {
    if (accountId === actorAccountId) throw new ConflictError("You cannot change your own person link.", "SELF_LINK_CHANGE_DENIED");
    return this.prisma.$transaction(async (transaction) => {
      const [account, person, verification, accountLink, personLink] = await Promise.all([
        transaction.account.findFirst({ where: { id: accountId, status: "ACTIVE", identityStatus: "VERIFIED" }, select: { id: true } }),
        transaction.person.findFirst({ where: { id: personId, status: "ACTIVE" }, select: { id: true } }),
        transaction.identityVerification.findFirst({
          where: {
            id: identityVerificationId,
            accountId,
            personId,
            status: "VERIFIED",
            purpose: { in: ["ACCOUNT_LINK", "GENERAL_IDENTITY"] },
          },
          select: { id: true, expiresAt: true },
        }),
        transaction.accountPersonLink.findFirst({ where: { accountId, status: "ACTIVE" }, select: { id: true } }),
        transaction.accountPersonLink.findFirst({ where: { personId, status: "ACTIVE" }, select: { id: true } }),
      ]);
      if (!account) throw new NotFoundError("Active verified account");
      if (!person) throw new NotFoundError("Active person");
      if (!verification || (verification.expiresAt && isDateOnlyExpired(verification.expiresAt, new Date()))) {
        throw new ConflictError("An active verified identity case for this exact account and person is required.");
      }
      if (accountLink || personLink) throw new ConflictError("The account or person already has an active link.");
      const link = await transaction.accountPersonLink.create({
        data: { accountId, personId, status: "ACTIVE", linkedByAccountId: actorAccountId, linkedAt: new Date() },
        select: { id: true, accountId: true, personId: true, status: true },
      });
      await transaction.account.update({ where: { id: accountId }, data: { securityVersion: { increment: 1 } } });
      await transaction.authSession.updateMany({
        where: { accountId, revokedAt: null },
        data: { revokedAt: new Date(), revocationReason: "ACCOUNT_PERSON_LINK_CHANGED" },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: personId,
        action: "ACCOUNT_PERSON_LINKED",
        targetType: "AccountPersonLink",
        targetId: link.id,
        contextType: "IdentityVerification",
        contextId: identityVerificationId,
        reason,
      }, transaction);
      return link;
    });
  }

  async unlink(linkId: string, reason: string, actorAccountId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const link = await transaction.accountPersonLink.findUnique({
        where: { id: linkId },
        select: { id: true, accountId: true, personId: true, status: true },
      });
      if (!link) throw new NotFoundError("Account-person link");
      if (link.status !== "ACTIVE") throw new ConflictError("Only an active account-person link can be revoked.");
      if (link.accountId === actorAccountId) throw new ConflictError("You cannot unlink your own account.", "SELF_LINK_CHANGE_DENIED");
      const officialAuthority = await transaction.officialAssignment.findFirst({
        where: { accountId: link.accountId, status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] } },
        select: { id: true },
      });
      if (officialAuthority) {
        throw new ConflictError("End or revoke all current official assignments before unlinking this account.");
      }
      const updated = await transaction.accountPersonLink.update({
        where: { id: linkId },
        data: {
          status: "REVOKED",
          unlinkedByAccountId: actorAccountId,
          unlinkedAt: new Date(),
          unlinkReason: reason,
        },
        select: { id: true, status: true, unlinkedAt: true },
      });
      await transaction.account.update({ where: { id: link.accountId }, data: { securityVersion: { increment: 1 } } });
      await transaction.authSession.updateMany({
        where: { accountId: link.accountId, revokedAt: null },
        data: { revokedAt: new Date(), revocationReason: "ACCOUNT_PERSON_LINK_REVOKED" },
      });
      await this.audit.record({
        actorAccountId,
        subjectPersonId: link.personId,
        action: "ACCOUNT_PERSON_UNLINKED",
        targetType: "AccountPersonLink",
        targetId: linkId,
        oldValue: { status: "ACTIVE", accountId: link.accountId, personId: link.personId },
        newValue: { status: "REVOKED" },
        reason,
      }, transaction);
      return updated;
    });
  }
}
