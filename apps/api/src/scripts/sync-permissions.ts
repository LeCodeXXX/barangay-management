import "dotenv/config";
import { z } from "zod";
import { createPrismaClient } from "../infrastructure/database/prisma.js";
import { INITIAL_PERMISSIONS } from "../modules/access-control/permissions.js";

const { DATABASE_URL } = z.object({ DATABASE_URL: z.string().url() }).parse(process.env);
const prisma = createPrismaClient(DATABASE_URL);

try {
  const permissionIds: string[] = [];
  for (const [code, module, description, riskLevel] of INITIAL_PERMISSIONS) {
    const permission = await prisma.permission.upsert({
      where: { code },
      update: { module, description, riskLevel, active: true },
      create: { code, module, description, riskLevel },
      select: { id: true },
    });
    permissionIds.push(permission.id);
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
  process.stdout.write(`Synchronized ${permissionIds.length} permissions.\n`);
} finally {
  await prisma.$disconnect();
}
