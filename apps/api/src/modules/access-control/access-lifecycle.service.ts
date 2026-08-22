import type { PrismaClient } from "@prisma/client";
import { AuditService } from "../audit/audit.service.js";

export class AccessLifecycleService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  start(intervalSeconds: number, onError: (error: unknown) => void): () => void {
    if (intervalSeconds === 0) return () => undefined;
    const timer = setInterval(() => {
      void this.expireDue().catch(onError);
    }, intervalSeconds * 1000);
    timer.unref();
    return () => clearInterval(timer);
  }

  async expireDue(now = new Date()): Promise<{ assignments: number; roles: number }> {
    return this.prisma.$transaction(async (transaction) => {
      let expiredAssignments = 0;
      let expiredRoles = 0;
      const assignments = await transaction.officialAssignment.findMany({
        where: {
          status: { in: ["PENDING", "ACTIVE", "SUSPENDED"] },
          endAt: { lte: now },
        },
        select: { id: true, personId: true, status: true, endAt: true },
      });
      for (const assignment of assignments) {
        const result = await transaction.officialAssignment.updateMany({
          where: { id: assignment.id, status: assignment.status },
          data: { status: "EXPIRED", endedAt: assignment.endAt ?? now },
        });
        if (result.count === 0) continue;
        expiredAssignments += 1;
        const roles = await transaction.assignmentRole.updateMany({
          where: { officialAssignmentId: assignment.id, status: { in: ["ACTIVE", "SUSPENDED"] } },
          data: { status: "EXPIRED" },
        });
        expiredRoles += roles.count;
        await this.audit.record({
          subjectPersonId: assignment.personId,
          action: "OFFICIAL_ASSIGNMENT_EXPIRED",
          targetType: "OfficialAssignment",
          targetId: assignment.id,
          oldValue: { status: assignment.status },
          newValue: { status: "EXPIRED" },
          reason: "Scheduled assignment end reached",
        }, transaction);
      }

      const roleGrants = await transaction.assignmentRole.findMany({
        where: { status: { in: ["ACTIVE", "SUSPENDED"] }, endsAt: { lte: now } },
        select: { id: true, status: true, officialAssignment: { select: { personId: true } } },
      });
      for (const roleGrant of roleGrants) {
        const result = await transaction.assignmentRole.updateMany({
          where: { id: roleGrant.id, status: roleGrant.status },
          data: { status: "EXPIRED" },
        });
        if (result.count === 0) continue;
        expiredRoles += 1;
        await this.audit.record({
          subjectPersonId: roleGrant.officialAssignment.personId,
          action: "ASSIGNMENT_ROLE_EXPIRED",
          targetType: "AssignmentRole",
          targetId: roleGrant.id,
          oldValue: { status: roleGrant.status },
          newValue: { status: "EXPIRED" },
          reason: "Scheduled role-grant end reached",
        }, transaction);
      }
      return { assignments: expiredAssignments, roles: expiredRoles };
    });
  }
}
