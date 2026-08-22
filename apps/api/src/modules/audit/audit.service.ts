import type { IntakeChannel, Prisma, PrismaClient, ScopeType } from "@prisma/client";
import { getRequestContext } from "../../shared/request-context.js";

type DatabaseClient = PrismaClient | Prisma.TransactionClient;

export interface AuditEventInput {
  actorAccountId?: string | null;
  actorPersonId?: string | null;
  officialAssignmentId?: string | null;
  officialAssignmentIds?: string[];
  actingRoleCodes?: string[];
  actingPositionCode?: string | null;
  actingPositionCodes?: string[];
  authorizationPermissionCode?: string | null;
  authorizationScopeType?: ScopeType | null;
  authorizationScopeValue?: string | null;
  subjectPersonId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  intakeChannel?: IntakeChannel | null;
  contextType?: string | null;
  contextId?: string | null;
  oldValue?: Prisma.InputJsonValue;
  newValue?: Prisma.InputJsonValue;
  reason?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export class AuditService {
  constructor(private readonly defaultDatabase: PrismaClient) {}

  async record(input: AuditEventInput, database: DatabaseClient = this.defaultDatabase): Promise<void> {
    const requestContext = getRequestContext();
    const authorization = requestContext?.authorization;
    const assignmentIds = input.officialAssignmentIds ?? authorization?.assignmentIds ?? [];
    const roleCodes = input.actingRoleCodes ?? authorization?.roleCodes ?? [];
    const positionCodes = input.actingPositionCodes ?? authorization?.positionCodes ?? [];
    await database.auditEvent.create({
      data: {
        actorAccountId: input.actorAccountId ?? requestContext?.actorAccountId ?? null,
        actorPersonId: input.actorPersonId ?? requestContext?.actorPersonId ?? null,
        officialAssignmentId: input.officialAssignmentId ?? assignmentIds[0] ?? null,
        officialAssignmentIds: assignmentIds,
        actingRoleCodes: roleCodes,
        actingPositionCode: input.actingPositionCode ?? positionCodes[0] ?? null,
        actingPositionCodes: positionCodes,
        authorizationPermissionCode: input.authorizationPermissionCode ?? authorization?.permissionCode ?? null,
        authorizationScopeType: input.authorizationScopeType ?? authorization?.scopeType ?? null,
        authorizationScopeValue: input.authorizationScopeValue ?? authorization?.scopeValue ?? null,
        ...(input.subjectPersonId !== undefined ? { subjectPersonId: input.subjectPersonId } : {}),
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        ...(input.intakeChannel !== undefined ? { intakeChannel: input.intakeChannel } : {}),
        ...(input.contextType !== undefined ? { contextType: input.contextType } : {}),
        ...(input.contextId !== undefined ? { contextId: input.contextId } : {}),
        ...(input.oldValue !== undefined ? { oldValue: input.oldValue } : {}),
        ...(input.newValue !== undefined ? { newValue: input.newValue } : {}),
        ...(input.reason !== undefined ? { reason: input.reason } : {}),
        ipAddress: input.ipAddress ?? requestContext?.ipAddress ?? null,
        userAgent: input.userAgent ?? requestContext?.userAgent ?? null,
      },
    });
  }
}
