/**
 * Development-only duplicate-person merge demo seed.
 *
 * Creates two active, intentionally similar person records without merging them.
 * Use the staff Duplicate-person merge screen to review, merge, and optionally
 * revert this pair through the normal application workflow.
 */

import "dotenv/config";
import { z } from "zod";
import { createPrismaClient } from "../infrastructure/database/prisma.js";
import { normalizeName } from "../shared/utils/normalization.js";

const duplicateMergeDemoPeople = [
  {
    id: "c1000001-0000-4000-8000-000000000001",
    legalFirstName: "Liza",
    legalMiddleName: "Mae",
    legalLastName: "Reyes",
    birthDate: new Date("1989-06-18"),
    sexAtBirth: "FEMALE" as const,
    source: "STAFF_ENTERED" as const,
  },
  {
    id: "c1000001-0000-4000-8000-000000000002",
    legalFirstName: "Liza",
    legalMiddleName: "May",
    legalLastName: "Reyes",
    birthDate: new Date("1989-06-18"),
    sexAtBirth: "FEMALE" as const,
    source: "IMPORTED" as const,
  },
] as const;

const environment = z.object({
  ALLOW_DUMMY_SEED: z.literal("true"),
  DATABASE_URL: z.string().url(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
}).parse(process.env);

if (environment.NODE_ENV === "production") {
  throw new Error("seed:merge-demo is a development-only script and cannot run in production.");
}

const prisma = createPrismaClient(environment.DATABASE_URL);

try {
  for (const person of duplicateMergeDemoPeople) {
    await prisma.person.upsert({
      where: { id: person.id },
      update: {},
      create: {
        ...person,
        normalizedName: normalizeName([person.legalFirstName, person.legalMiddleName, person.legalLastName]),
        status: "ACTIVE",
      },
    });
  }

  const currentPeople = await prisma.person.findMany({
    where: { id: { in: duplicateMergeDemoPeople.map((person) => person.id) } },
    select: { id: true, status: true, mergedIntoPersonId: true },
  });

  process.stdout.write("Duplicate merge demo data is ready.\n");
  process.stdout.write("Search for Liza Reyes in People > Review duplicates.\n");
  process.stdout.write(`Source candidate: ${duplicateMergeDemoPeople[0].id} (Liza Mae Reyes)\n`);
  process.stdout.write(`Canonical target candidate: ${duplicateMergeDemoPeople[1].id} (Liza May Reyes)\n`);
  for (const person of currentPeople) {
    process.stdout.write(`Current state: ${person.id} is ${person.status}${person.mergedIntoPersonId ? ` → ${person.mergedIntoPersonId}` : ""}\n`);
  }
  process.stdout.write("The script does not reset a completed merge. Revert it from Merge history before simulating another merge.\n");
} finally {
  await prisma.$disconnect();
}
