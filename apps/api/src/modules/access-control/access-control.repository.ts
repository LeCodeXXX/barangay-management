import type { OfficialAssignmentStatus, Prisma, PrismaClient } from "@prisma/client";

export class AccessControlRepository {
  constructor(readonly prisma: PrismaClient) { }

  transaction<T>(operation: (transaction: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }

  listPositions() {
    return this.prisma.position.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        active: true,
        defaultRoles: { select: { role: { select: { id: true, code: true, name: true } } } },
      },
    });
  }

  createPosition(data: { code: string; name: string; description?: string | undefined }) {
    return this.prisma.position.create({
      data: { code: data.code, name: data.name, ...(data.description ? { description: data.description } : {}) },
      select: { id: true, code: true, name: true, description: true, active: true },
    });
  }

  listRoles() {
    return this.prisma.role.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        requiresMfa: true,
        active: true,
        permissions: {
          select: { effect: true, permission: { select: { id: true, code: true, module: true, riskLevel: true } } },
        },
      },
    });
  }

  listPermissions() {
    return this.prisma.permission.findMany({
      where: { active: true },
      orderBy: [{ module: "asc" }, { code: "asc" }],
      select: { id: true, code: true, module: true, description: true, riskLevel: true },
    });
  }

  listAssignments(page: number, pageSize: number, statuses: OfficialAssignmentStatus[]) {
    return this.prisma.officialAssignment.findMany({
      where: { status: { in: statuses } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        status: true,
        startAt: true,
        endAt: true,
        person: { select: { id: true, legalFirstName: true, legalLastName: true, unstructuredName: true } },
        account: { select: { id: true, status: true } },
        position: { select: { id: true, code: true, name: true } },
        roles: {
          select: {
            id: true,
            status: true,
            startsAt: true,
            endsAt: true,
            role: { select: { id: true, code: true, name: true } },
            scopes: { select: { scopeType: true, scopeValue: true, startsAt: true, endsAt: true } },
          },
        },
      },
    });
  }

  getAssignmentReview(id: string) {
    return this.prisma.officialAssignment.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        startAt: true,
        endAt: true,
        sourceOfAuthority: true,
        notes: true,
        createdByAccountId: true,
        createdAt: true,
        approvedByAccountId: true,
        approvedAt: true,
        suspendedAt: true,
        suspensionReason: true,
        endedAt: true,
        endReason: true,
        revokedAt: true,
        revocationReason: true,
        person: {
          select: {
            id: true,
            legalFirstName: true,
            legalLastName: true,
            unstructuredName: true,
            status: true,
          },
        },
        account: {
          select: {
            id: true,
            status: true,
            identityStatus: true,
            mfaStatus: true,
            mustChangePassword: true,
            personLinks: { where: { status: "ACTIVE" }, select: { personId: true } },
          },
        },
        position: { select: { id: true, code: true, name: true, active: true } },
        roles: {
          orderBy: { grantedAt: "asc" },
          select: {
            id: true,
            status: true,
            startsAt: true,
            endsAt: true,
            role: { select: { id: true, code: true, name: true, active: true, requiresMfa: true } },
            scopes: {
              orderBy: [{ scopeType: "asc" }, { scopeValue: "asc" }],
              select: { id: true, scopeType: true, scopeValue: true, startsAt: true, endsAt: true },
            },
          },
        },
        overrides: {
          where: { revokedAt: null },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            effect: true,
            scopeType: true,
            scopeValue: true,
            reason: true,
            startsAt: true,
            endsAt: true,
            createdAt: true,
            permission: { select: { id: true, code: true, description: true, riskLevel: true } },
          },
        },
      },
    });
  }

  createRole(data: { code: string; name: string; description?: string | undefined; requiresMfa: boolean }) {
    return this.prisma.role.create({
      data: {
        code: data.code,
        name: data.name,
        requiresMfa: data.requiresMfa,
        ...(data.description ? { description: data.description } : {}),
      },
      select: { id: true, code: true, name: true, description: true, requiresMfa: true, active: true },
    });
  }

  findAssignment(id: string) {
    return this.prisma.officialAssignment.findUnique({
      where: { id },
      select: {
        id: true,
        personId: true,
        accountId: true,
        positionId: true,
        status: true,
        startAt: true,
        endAt: true,
        createdByAccountId: true,
        person: { select: { status: true } },
        account: {
          select: {
            status: true,
            identityStatus: true,
            mfaStatus: true,
            personLinks: { where: { status: "ACTIVE" }, select: { personId: true } },
          },
        },
        position: {
          select: {
            active: true,
            defaultRoles: { select: { roleId: true, role: { select: { code: true } } } },
          },
        },
        roles: {
          where: { status: "ACTIVE" },
          select: {
            id: true,
            roleId: true,
            startsAt: true,
            endsAt: true,
            role: { select: { code: true, requiresMfa: true, active: true } },
            scopes: { select: { id: true, scopeType: true, scopeValue: true } },
          },
        },
      },
    });
  }
}
