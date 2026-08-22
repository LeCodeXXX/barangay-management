import "dotenv/config";
import { loadConfig } from "../config/environment.js";
import { createPrismaClient } from "../infrastructure/database/prisma.js";
import { maskContact } from "../modules/people/contact.service.js";
import { encryptField } from "../shared/security/field-encryption.js";

const config = loadConfig();
const prisma = createPrismaClient(config.DATABASE_URL);
const batchSize = 100;
let encryptedCount = 0;

try {
  while (true) {
    const contacts = await prisma.personContact.findMany({
      where: { value: { not: null }, valueCiphertext: null },
      orderBy: { id: "asc" },
      take: batchSize,
      select: { id: true, type: true, value: true },
    });
    if (contacts.length === 0) break;
    await prisma.$transaction(async (transaction) => {
      for (const contact of contacts) {
        if (contact.value === null) continue;
        const result = await transaction.personContact.updateMany({
          where: { id: contact.id, valueCiphertext: null },
          data: {
            valueCiphertext: encryptField(contact.value, config.PEOPLE_DATA_ENCRYPTION_KEY, `person-contact:${contact.id}`),
            maskedValue: maskContact(contact.type, contact.value),
            value: null,
          },
        });
        encryptedCount += result.count;
      }
    });
  }
  process.stdout.write(`Encrypted ${encryptedCount} legacy contact record(s). No contact values were written to output.\n`);
} finally {
  await prisma.$disconnect();
}
