import "dotenv/config";
import { z } from "zod";
import { createPrismaClient } from "../infrastructure/database/prisma.js";
import { INITIAL_PERMISSIONS } from "../modules/access-control/permissions.js";
import { GOVERNANCE_ROLE_DEFINITIONS } from "../modules/access-control/bootstrap-governance.service.js";

const { DATABASE_URL } = z.object({ DATABASE_URL: z.string().url() }).parse(process.env);
const prisma = createPrismaClient(DATABASE_URL);

try {
  const permissionIds: string[] = [];
  const permissionIdsByCode = new Map<string, string>();
  for (const [code, module, description, riskLevel] of INITIAL_PERMISSIONS) {
    const permission = await prisma.permission.upsert({
      where: { code },
      update: { module, description, riskLevel, active: true },
      create: { code, module, description, riskLevel },
      select: { id: true },
    });
    permissionIds.push(permission.id);
    permissionIdsByCode.set(code, permission.id);
  }
  const bootstrapRole = await prisma.role.findFirst({
    where: { code: "BOOTSTRAP_ADMINISTRATOR", active: true },
    select: { id: true },
  });
  if (bootstrapRole) {
    await prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId: bootstrapRole.id, permissionId })),
      skipDuplicates: true,
    });
  }
  for (const definition of GOVERNANCE_ROLE_DEFINITIONS) {
    const role = await prisma.role.findUnique({ where: { code: definition.code }, select: { id: true } });
    if (!role) continue;
    const governedPermissionIds = definition.permissions.map((code) => {
      const permissionId = permissionIdsByCode.get(code);
      if (!permissionId) throw new Error(`Permission ${code} was not synchronized.`);
      return permissionId;
    });
    await prisma.$transaction(async (transaction) => {
      await transaction.rolePermission.deleteMany({ where: { roleId: role.id } });
      await transaction.rolePermission.createMany({
        data: governedPermissionIds.map((permissionId) => ({ roleId: role.id, permissionId, effect: "ALLOW" })),
      });
    });
  }
  process.stdout.write(`Synchronized ${permissionIds.length} permissions.\n`);
} finally {
  await prisma.$disconnect();
}
