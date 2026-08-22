import { z } from "zod";

export const permissionItemSchema = z.object({ permissionId: z.uuid(), effect: z.enum(["ALLOW", "DENY"]) });

export const rolePermissionsPayloadSchema = z.object({
  permissions: z.array(permissionItemSchema),
  expectedCurrent: z.array(permissionItemSchema),
});

export const scopePayloadSchema = z.object({
  scopeType: z.enum(["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"]),
  scopeValue: z.string(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
});

export const assignmentRolePayloadSchema = z.object({
  roleId: z.uuid(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
  scopes: z.array(scopePayloadSchema).min(1),
});

export const assignmentRoleRevocationPayloadSchema = z.object({ assignmentRoleId: z.uuid() });

export const scopeReplacementPayloadSchema = z.object({
  assignmentRoleId: z.uuid(),
  scopes: z.array(scopePayloadSchema).min(1),
  expectedCurrent: z.array(scopePayloadSchema),
});

export const roleRestorePayloadSchema = z.object({
  assignmentRoleId: z.uuid(),
  expectedSuspendedAt: z.coerce.date(),
});

export const overridePayloadSchema = z.object({
  permissionId: z.uuid(),
  effect: z.enum(["ALLOW", "DENY"]),
  scopeType: z.enum(["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"]),
  scopeValue: z.string(),
  reason: z.string(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
});

export const overrideRevocationPayloadSchema = z.object({ overrideId: z.uuid() });
