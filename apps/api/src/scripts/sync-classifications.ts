import "dotenv/config";
import { z } from "zod";
import { createPrismaClient } from "../infrastructure/database/prisma.js";

const initialDefinitions = [
  {
    code: "SENIOR_CITIZEN",
    name: "Senior Citizen",
    description: "Resident with evidence confirming eligibility under the applicable senior-citizen rules.",
    sensitivity: "HIGH",
    requiresEvidence: true,
  },
  {
    code: "PWD",
    name: "Person with Disability",
    description: "Resident with evidence confirming an officially recognized disability classification.",
    sensitivity: "HIGH",
    requiresEvidence: true,
  },
  {
    code: "SOLO_PARENT",
    name: "Solo Parent",
    description: "Resident with evidence confirming eligibility under the applicable solo-parent rules.",
    sensitivity: "HIGH",
    requiresEvidence: true,
  },
] as const;

const { DATABASE_URL } = z.object({ DATABASE_URL: z.string().url() }).parse(process.env);
const prisma = createPrismaClient(DATABASE_URL);

try {
  for (const definition of initialDefinitions) {
    await prisma.classificationDefinition.upsert({
      where: { code: definition.code },
      update: {
        name: definition.name,
        description: definition.description,
        sensitivity: definition.sensitivity,
        requiresEvidence: definition.requiresEvidence,
      },
      create: definition,
    });
  }
  process.stdout.write(`Synchronized ${initialDefinitions.length} resident classification definitions.\n`);
} finally {
  await prisma.$disconnect();
}
