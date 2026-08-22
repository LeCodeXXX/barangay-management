import type { IntakeChannel, Prisma, PrismaClient } from "@prisma/client";

type DatabaseClient = PrismaClient | Prisma.TransactionClient;

export interface AuditEventInput {
  actorAccountId?: string | null;
  actorPersonId?: string | null;
  officialAssignmentId?: string | null;
  actingRoleCodes?: string[];
  actingPositionCode?: string | null;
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
    await database.auditEvent.create({
      data: {
        ...(input.actorAccountId !== undefined ? { actorAccountId: input.actorAccountId } : {}),
        ...(input.actorPersonId !== undefined ? { actorPersonId: input.actorPersonId } : {}),
        ...(input.officialAssignmentId !== undefined ? { officialAssignmentId: input.officialAssignmentId } : {}),
        actingRoleCodes: input.actingRoleCodes ?? [],
        ...(input.actingPositionCode !== undefined ? { actingPositionCode: input.actingPositionCode } : {}),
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
        ...(input.ipAddress !== undefined ? { ipAddress: input.ipAddress } : {}),
        ...(input.userAgent !== undefined ? { userAgent: input.userAgent } : {}),
      },
    });
  }
}
