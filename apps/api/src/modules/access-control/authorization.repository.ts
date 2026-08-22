import type { PrismaClient } from "@prisma/client";

export class AuthorizationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findActiveAssignments(accountId: string, now: Date) {
    return this.prisma.officialAssignment.findMany({
      where: {
        accountId,
        status: "ACTIVE",
        startAt: { lte: now },
        OR: [{ endAt: null }, { endAt: { gt: now } }],
      },
      select: {
        id: true,
        position: { select: { code: true } },
        roles: {
          where: {
            status: "ACTIVE",
            startsAt: { lte: now },
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          },
          select: {
            role: {
              select: {
                code: true,
                active: true,
                requiresMfa: true,
                permissions: {
                  where: { permission: { active: true } },
                  select: {
                    effect: true,
                    permission: { select: { code: true, riskLevel: true } },
                  },
                },
              },
            },
            scopes: {
              select: { scopeType: true, scopeValue: true, startsAt: true, endsAt: true },
            },
          },
        },
        overrides: {
          where: {
            revokedAt: null,
            startsAt: { lte: now },
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
            permission: { active: true },
          },
          select: {
            effect: true,
            scopeType: true,
            scopeValue: true,
            permission: { select: { code: true, riskLevel: true } },
          },
        },
      },
    });
  }
}
