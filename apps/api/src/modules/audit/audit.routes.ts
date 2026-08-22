import type { FastifyInstance } from "fastify";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { IdentityService } from "../identity/identity.service.js";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";

const querySchema = z.object({
  targetType: z.string().max(100).optional(),
  targetId: z.string().max(100).optional(),
  subjectPersonId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export async function registerAuditRoutes(
  app: FastifyInstance,
  prisma: PrismaClient,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  app.get("/audit-events", {
    preHandler: [requireAuthentication(identityService), requirePermission(authorizationService, PERMISSIONS.AUDIT_VIEW)],
  }, async (request) => {
    const query = querySchema.parse(request.query);
    const where = {
      ...(query.targetType ? { targetType: query.targetType } : {}),
      ...(query.targetId ? { targetId: query.targetId } : {}),
      ...(query.subjectPersonId ? { subjectPersonId: query.subjectPersonId } : {}),
    };
    const [items, total] = await prisma.$transaction([
      prisma.auditEvent.findMany({
        where,
        orderBy: { occurredAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          actorAccountId: true,
          actorPersonId: true,
          officialAssignmentId: true,
          officialAssignmentIds: true,
          actingRoleCodes: true,
          actingPositionCode: true,
          actingPositionCodes: true,
          authorizationPermissionCode: true,
          authorizationScopeType: true,
          authorizationScopeValue: true,
          subjectPersonId: true,
          action: true,
          targetType: true,
          targetId: true,
          intakeChannel: true,
          contextType: true,
          contextId: true,
          reason: true,
          occurredAt: true,
        },
      }),
      prisma.auditEvent.count({ where }),
    ]);
    return { items, page: query.page, pageSize: query.pageSize, total };
  });
}
