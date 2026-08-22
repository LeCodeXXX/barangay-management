/**
 * seed-dummy-data.ts
 *
 * Development-only idempotent dummy data seeder.
 *
 * Safety guards (checked before any DB write):
 *   - NODE_ENV must not be 'production'
 *   - ALLOW_DUMMY_SEED=true must be present
 *   - DUMMY_ACCOUNT_PASSWORD must be >= 12 chars
 *   - PEOPLE_DATA_ENCRYPTION_KEY must be present
 *   - Bootstrap administrator account must exist
 *   - Permissions and classification definitions must be synced
 *
 * Idempotency: every record uses a fixed UUID from fixtures.ts and is
 * upserted by id or stable unique code. Running this script multiple
 * times never creates duplicates.
 *
 * No destructive operations: no deleteMany, no truncate, no reset.
 * The bootstrap administrator account is never created, modified, or deleted.
 */

import "dotenv/config";
import argon2 from "argon2";
import type { Prisma } from "@prisma/client";
import { createPrismaClient } from "../infrastructure/database/prisma.js";
import { normalizeName, normalizeLoginIdentifier } from "../shared/utils/normalization.js";
import { loadConfig } from "../config/environment.js";
import { checkEnvironmentGuards, checkPrerequisites, buildEncryptedEmailContact } from "./seed-dummy-data.helpers.js";
import {
  PEOPLE, ADDRESSES, PERSON_ADDRESSES, RESIDENT_PROFILES, RESIDENCY_PERIODS,
  HOUSEHOLDS, HOUSEHOLD_MEMBERS, CONTACTS, ACCOUNTS, ACCOUNT_IDENTIFIERS,
  PERSON_LINKS, IDENTITY_VERIFICATIONS, ROLES, POSITIONS, ASSIGNMENTS,
  ASSIGNMENT_ROLES, ASSIGNMENT_ROLE_SCOPES, ASSESSMENTS, CLASSIFICATIONS,
  PERSON_DATA, ADDRESS_DATA,
} from "./seed-dummy-data.fixtures.js";

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

const seedEnv = checkEnvironmentGuards();
const config = loadConfig();
const prisma = createPrismaClient(config.DATABASE_URL);

try {
  const prereqs = await checkPrerequisites(prisma);

  // Hash the dummy password once — never printed or logged
  const passwordHash = await argon2.hash(seedEnv.dummyPassword, { type: argon2.argon2id });

  await seedPeopleAndResidents(prereqs.bootstrapAccountId, prereqs);
  await seedHouseholds(prereqs.bootstrapAccountId);
  await seedContacts(seedEnv.encryptionKey, prereqs.bootstrapAccountId);
  await seedAccounts(passwordHash, prereqs.bootstrapAccountId);
  await seedClassifications(prereqs.bootstrapAccountId, prereqs.classificationIds);
  await seedNonResidentAssessments(prereqs.bootstrapAccountId);
  await seedRolesAndPositions(prereqs.permissionIds, prereqs.bootstrapAccountId);
  await seedPendingAssignments(prereqs.bootstrapAccountId);

  printSummary();
} finally {
  await prisma.$disconnect();
}

// ---------------------------------------------------------------------------
// A. People, addresses, resident profiles, residency periods
// ---------------------------------------------------------------------------

async function seedPeopleAndResidents(
  bootstrapAccountId: string,
  prereqs: Awaited<ReturnType<typeof checkPrerequisites>>,
) {
  await prisma.$transaction(async (tx) => {
    // Upsert all 5 addresses
    for (const addr of ADDRESS_DATA) {
      await tx.address.upsert({
        where: { id: addr.id },
        update: {},
        create: {
          id: addr.id,
          unitOrHouseNumber: addr.unitOrHouseNumber,
          street: addr.street,
          purok: addr.purok,
          barangayPsgcCode: addr.barangayPsgcCode,
          cityMunicipalityPsgcCode: addr.cityMunicipalityPsgcCode,
          provincePsgcCode: addr.provincePsgcCode,
          regionPsgcCode: addr.regionPsgcCode,
          postalCode: addr.postalCode,
        },
      });
    }

    // Upsert 9 resident people
    for (const p of PERSON_DATA) {
      const personId = PEOPLE[p.key];
      const normalizedName = normalizeName([p.legalFirstName, p.legalMiddleName, p.legalLastName]);

      await tx.person.upsert({
        where: { id: personId },
        update: { updatedByAccountId: bootstrapAccountId },
        create: {
          id: personId,
          legalFirstName: p.legalFirstName,
          legalMiddleName: p.legalMiddleName,
          legalLastName: p.legalLastName,
          normalizedName,
          birthDate: p.birthDate,
          sexAtBirth: p.sexAtBirth,
          civilStatus: p.civilStatus,
          citizenship: p.citizenship,
          source: "STAFF_ENTERED",
          status: "ACTIVE",
          createdByAccountId: bootstrapAccountId,
          updatedByAccountId: bootstrapAccountId,
        },
      });

      // PersonAddress (CURRENT_RESIDENCE, VERIFIED)
      await tx.personAddress.upsert({
        where: { id: p.personAddressId },
        update: {},
        create: {
          id: p.personAddressId,
          personId,
          addressId: p.addressId,
          type: "CURRENT_RESIDENCE",
          verificationStatus: "VERIFIED",
          verifiedByAccountId: bootstrapAccountId,
          verifiedAt: new Date(),
        },
      });

      // ResidentProfile
      await tx.residentProfile.upsert({
        where: { id: p.residentProfileId },
        update: {},
        create: {
          id: p.residentProfileId,
          personId,
          residentNumber: p.residentNumber,
          status: "ACTIVE",
          firstVerifiedAt: p.residencyStarted,
          createdByAccountId: bootstrapAccountId,
        },
      });

      // ResidencyPeriod (ACTIVE)
      await tx.residencyPeriod.upsert({
        where: { id: p.residencyPeriodId },
        update: {},
        create: {
          id: p.residencyPeriodId,
          residentProfileId: p.residentProfileId,
          addressId: p.addressId,
          startedAt: p.residencyStarted,
          status: "ACTIVE",
          verifiedByAccountId: bootstrapAccountId,
          verifiedAt: new Date(),
        },
      });
    }

    // Upsert 2 non-resident people (no ResidentProfile, no ResidencyPeriod)
    const nonResidents = [
      {
        id: PEOPLE.carmen,
        legalFirstName: "Carmen",
        legalMiddleName: "Hidalgo",
        legalLastName: "Vega",
        birthDate: new Date("1990-05-12"),
        sexAtBirth: "FEMALE" as const,
        civilStatus: "Single",
      },
      {
        id: PEOPLE.ramon,
        legalFirstName: "Ramon",
        legalMiddleName: "Buenaventura",
        legalLastName: "Lim",
        birthDate: new Date("1985-09-30"),
        sexAtBirth: "MALE" as const,
        civilStatus: "Married",
      },
    ];

    for (const nr of nonResidents) {
      await tx.person.upsert({
        where: { id: nr.id },
        update: { updatedByAccountId: bootstrapAccountId },
        create: {
          id: nr.id,
          legalFirstName: nr.legalFirstName,
          legalMiddleName: nr.legalMiddleName,
          legalLastName: nr.legalLastName,
          normalizedName: normalizeName([nr.legalFirstName, nr.legalMiddleName, nr.legalLastName]),
          birthDate: nr.birthDate,
          sexAtBirth: nr.sexAtBirth,
          civilStatus: nr.civilStatus,
          citizenship: "Filipino",
          source: "STAFF_ENTERED",
          status: "ACTIVE",
          createdByAccountId: bootstrapAccountId,
          updatedByAccountId: bootstrapAccountId,
        },
      });
    }

    // Upsert staff candidate person (no resident profile)
    await tx.person.upsert({
      where: { id: PEOPLE.danilo },
      update: { updatedByAccountId: bootstrapAccountId },
      create: {
        id: PEOPLE.danilo,
        legalFirstName: "Danilo",
        legalMiddleName: "Mercado",
        legalLastName: "Quintos",
        normalizedName: normalizeName(["Danilo", "Mercado", "Quintos"]),
        birthDate: new Date("1988-04-17"),
        sexAtBirth: "MALE",
        civilStatus: "Single",
        citizenship: "Filipino",
        source: "STAFF_ENTERED",
        status: "ACTIVE",
        createdByAccountId: bootstrapAccountId,
        updatedByAccountId: bootstrapAccountId,
      },
    });
  });
}

// ---------------------------------------------------------------------------
// C. Households and household members
// ---------------------------------------------------------------------------

async function seedHouseholds(bootstrapAccountId: string) {
  await prisma.$transaction(async (tx) => {
    const householdDefs = [
      {
        id: HOUSEHOLDS.hh001,
        householdNumber: "DEMO-HH-001",
        addressId: ADDRESSES.addr1,
        members: [
          { id: HOUSEHOLD_MEMBERS.maria_head,    personId: PEOPLE.maria,    rel: "HEAD",   joinedAt: new Date("2005-01-10") },
          { id: HOUSEHOLD_MEMBERS.jose_spouse,   personId: PEOPLE.jose,     rel: "SPOUSE", joinedAt: new Date("2005-01-10") },
          { id: HOUSEHOLD_MEMBERS.ana_child,     personId: PEOPLE.ana,      rel: "CHILD",  joinedAt: new Date("2005-01-10") },
        ],
      },
      {
        id: HOUSEHOLDS.hh002,
        householdNumber: "DEMO-HH-002",
        addressId: ADDRESSES.addr2,
        members: [
          { id: HOUSEHOLD_MEMBERS.pedro_head,    personId: PEOPLE.pedro,    rel: "HEAD",   joinedAt: new Date("2010-06-01") },
          { id: HOUSEHOLD_MEMBERS.lourdes_spouse,personId: PEOPLE.lourdes,  rel: "SPOUSE", joinedAt: new Date("2010-06-01") },
        ],
      },
      {
        id: HOUSEHOLDS.hh003,
        householdNumber: "DEMO-HH-003",
        addressId: ADDRESSES.addr3,
        members: [
          { id: HOUSEHOLD_MEMBERS.manuel_head,   personId: PEOPLE.manuel,   rel: "HEAD",   joinedAt: new Date("2012-03-20") },
          { id: HOUSEHOLD_MEMBERS.rosario_spouse,personId: PEOPLE.rosario,  rel: "SPOUSE", joinedAt: new Date("2012-03-20") },
          { id: HOUSEHOLD_MEMBERS.eduardo_child, personId: PEOPLE.eduardo,  rel: "CHILD",  joinedAt: new Date("2012-03-20") },
        ],
      },
      {
        id: HOUSEHOLDS.hh004,
        householdNumber: "DEMO-HH-004",
        addressId: ADDRESSES.addr4,
        members: [
          { id: HOUSEHOLD_MEMBERS.teresita_head, personId: PEOPLE.teresita, rel: "HEAD",   joinedAt: new Date("2000-05-15") },
        ],
      },
    ] as const;

    for (const hh of householdDefs) {
      await tx.household.upsert({
        where: { id: hh.id },
        update: {},
        create: {
          id: hh.id,
          householdNumber: hh.householdNumber,
          addressId: hh.addressId,
          status: "ACTIVE",
          createdByAccountId: bootstrapAccountId,
        },
      });

      for (const m of hh.members) {
        await tx.householdMember.upsert({
          where: { id: m.id },
          update: {},
          create: {
            id: m.id,
            householdId: hh.id,
            personId: m.personId,
            relationshipToHead: m.rel as Prisma.HouseholdMemberCreateInput["relationshipToHead"],
            joinedAt: m.joinedAt,
            createdByAccountId: bootstrapAccountId,
          },
        });
      }
    }
  });
}

// ---------------------------------------------------------------------------
// D. Person contacts (encrypted)
// ---------------------------------------------------------------------------

async function seedContacts(encryptionKey: string, bootstrapAccountId: string) {
  const contactDefs = [
    {
      id: CONTACTS.maria_email,
      personId: PEOPLE.maria,
      emailValue: "maria.demo@example.test",
    },
    {
      id: CONTACTS.danilo_email,
      personId: PEOPLE.danilo,
      emailValue: "records.clerk@example.test",
    },
    {
      id: CONTACTS.manuel_email,
      personId: PEOPLE.manuel,
      emailValue: "household.officer@example.test",
    },
  ];

  await prisma.$transaction(async (tx) => {
    for (const def of contactDefs) {
      const encrypted = buildEncryptedEmailContact(def.id, def.emailValue, encryptionKey);
      await tx.personContact.upsert({
        where: { id: def.id },
        update: {},
        create: {
          id: def.id,
          personId: def.personId,
          type: "EMAIL",
          value: null,               // plaintext field intentionally left null
          valueCiphertext: encrypted.valueCiphertext,
          maskedValue: encrypted.maskedValue,
          normalizedValueHash: encrypted.normalizedValueHash,
          isPrimary: true,
          source: "STAFF_ENTERED",
          createdByAccountId: bootstrapAccountId,
        },
      });
    }
  });
}

// ---------------------------------------------------------------------------
// E. Accounts (citizen + staff-candidate)
// ---------------------------------------------------------------------------

/**
 * DEVELOPMENT_SEED identity verification:
 * This verificationMethod value is a local-test fixture behaviour only.
 * It MUST NOT be used in production or accepted as proof of identity.
 * Identity verification in production requires real evidence reviewed
 * by an authorized staff member through the normal workflow.
 */
async function seedAccounts(passwordHash: string, bootstrapAccountId: string) {
  const accountDefs = [
    { id: ACCOUNTS.citizen_maria,   identifierId: ACCOUNT_IDENTIFIERS.citizen_maria,   linkId: PERSON_LINKS.citizen_maria,   verificationId: IDENTITY_VERIFICATIONS.citizen_maria,   email: "citizen.maria@example.test",   personId: PEOPLE.maria },
    { id: ACCOUNTS.citizen_jose,    identifierId: ACCOUNT_IDENTIFIERS.citizen_jose,    linkId: PERSON_LINKS.citizen_jose,    verificationId: IDENTITY_VERIFICATIONS.citizen_jose,    email: "citizen.jose@example.test",    personId: PEOPLE.jose },
    { id: ACCOUNTS.citizen_ana,     identifierId: ACCOUNT_IDENTIFIERS.citizen_ana,     linkId: PERSON_LINKS.citizen_ana,     verificationId: IDENTITY_VERIFICATIONS.citizen_ana,     email: "citizen.ana@example.test",     personId: PEOPLE.ana },
    { id: ACCOUNTS.staff_secretary, identifierId: ACCOUNT_IDENTIFIERS.staff_secretary, linkId: PERSON_LINKS.staff_secretary, verificationId: IDENTITY_VERIFICATIONS.staff_secretary, email: "staff.secretary@example.test", personId: PEOPLE.pedro },
    { id: ACCOUNTS.staff_clerk,     identifierId: ACCOUNT_IDENTIFIERS.staff_clerk,     linkId: PERSON_LINKS.staff_clerk,     verificationId: IDENTITY_VERIFICATIONS.staff_clerk,     email: "staff.clerk@example.test",     personId: PEOPLE.danilo },
    { id: ACCOUNTS.staff_reviewer,  identifierId: ACCOUNT_IDENTIFIERS.staff_reviewer,  linkId: PERSON_LINKS.staff_reviewer,  verificationId: IDENTITY_VERIFICATIONS.staff_reviewer,  email: "staff.reviewer@example.test",  personId: PEOPLE.lourdes },
  ];

  await prisma.$transaction(async (tx) => {
    for (const def of accountDefs) {
      await tx.account.upsert({
        where: { id: def.id },
        update: {},
        create: {
          id: def.id,
          status: "ACTIVE",
          identityStatus: "VERIFIED",
          passwordHash,
          mustChangePassword: false,
          mfaStatus: "NOT_ENROLLED",
        },
      });

      await tx.accountIdentifier.upsert({
        where: { id: def.identifierId },
        update: {},
        create: {
          id: def.identifierId,
          accountId: def.id,
          type: "EMAIL",
          value: def.email,
          normalizedValue: normalizeLoginIdentifier(def.email),
          isPrimary: true,
          verifiedAt: new Date(),
        },
      });

      await tx.accountPersonLink.upsert({
        where: { id: def.linkId },
        update: {},
        create: {
          id: def.linkId,
          accountId: def.id,
          personId: def.personId,
          status: "ACTIVE",
          linkedByAccountId: bootstrapAccountId,
          linkedAt: new Date(),
        },
      });

      // DEVELOPMENT_SEED: see JSDoc above — never use in production
      await tx.identityVerification.upsert({
        where: { id: def.verificationId },
        update: {},
        create: {
          id: def.verificationId,
          personId: def.personId,
          accountId: def.id,
          purpose: "ACCOUNT_LINK",
          status: "VERIFIED",
          verificationMethod: "DEVELOPMENT_SEED",
          reviewedByAccountId: bootstrapAccountId,
          reviewedAt: new Date(),
        },
      });
    }
  });
}

// ---------------------------------------------------------------------------
// F. Person classification assignments (PENDING)
// ---------------------------------------------------------------------------

async function seedClassifications(
  bootstrapAccountId: string,
  classificationIds: { SENIOR_CITIZEN: string; PWD: string; SOLO_PARENT: string },
) {
  const today = new Date();
  const dateOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const classificationDefs = [
    { id: CLASSIFICATIONS.maria_senior, personId: PEOPLE.maria,   classificationId: classificationIds.SENIOR_CITIZEN },
    { id: CLASSIFICATIONS.jose_pwd,     personId: PEOPLE.jose,    classificationId: classificationIds.PWD },
    { id: CLASSIFICATIONS.ana_solo,     personId: PEOPLE.ana,     classificationId: classificationIds.SOLO_PARENT },
  ];

  await prisma.$transaction(async (tx) => {
    for (const def of classificationDefs) {
      await tx.personClassification.upsert({
        where: { id: def.id },
        update: {},
        create: {
          id: def.id,
          personId: def.personId,
          classificationId: def.classificationId,
          status: "PENDING",
          validFrom: dateOnly,
          createdByAccountId: bootstrapAccountId,
        },
      });
    }
  });
}

// ---------------------------------------------------------------------------
// G. Non-resident assessments
// ---------------------------------------------------------------------------

async function seedNonResidentAssessments(bootstrapAccountId: string) {
  await prisma.$transaction(async (tx) => {
    await tx.residencyAssessment.upsert({
      where: { id: ASSESSMENTS.carmen },
      update: {},
      create: {
        id: ASSESSMENTS.carmen,
        personId: PEOPLE.carmen,
        result: "CONFIRMED_NON_RESIDENT",
        assessedByAccountId: bootstrapAccountId,
        reasonCode: "DEVELOPMENT_CONFIRMED_NON_RESIDENT",
        notes: "Development fixture: confirmed non-resident for testing purposes.",
      },
    });

    await tx.residencyAssessment.upsert({
      where: { id: ASSESSMENTS.ramon },
      update: {},
      create: {
        id: ASSESSMENTS.ramon,
        personId: PEOPLE.ramon,
        result: "INSUFFICIENT_EVIDENCE",
        assessedByAccountId: bootstrapAccountId,
        reasonCode: "DEVELOPMENT_INSUFFICIENT_EVIDENCE",
        notes: "Development fixture: insufficient evidence outcome for testing purposes.",
      },
    });
  });
}

// ---------------------------------------------------------------------------
// H + I. Roles and positions
// ---------------------------------------------------------------------------

async function seedRolesAndPositions(
  permissionIds: Map<string, string>,
  bootstrapAccountId: string,
) {
  function requirePermission(code: string): string {
    const id = permissionIds.get(code);
    if (!id) throw new Error(`Permission not found: ${code}. Run: npm run permissions:sync`);
    return id;
  }

  const roleDefs = [
    {
      id: ROLES.people_encoder,
      code: "DEMO_PEOPLE_ENCODER",
      name: "Demo People Encoder",
      description: "Encodes and updates resident records and contact information.",
      permissions: [
        "PEOPLE_RECORD_SEARCH_BASIC",
        "PEOPLE_RECORD_VIEW_SENSITIVE",
        "PEOPLE_RECORD_CREATE",
        "PEOPLE_RECORD_UPDATE",
        "PEOPLE_CONTACT_MANAGE",
        "RESIDENT_UPDATE_REQUEST_CREATE",
        "RESIDENT_REGISTRATION_CREATE_FOR_PERSON",
        "CLASSIFICATION_ASSIGN",
      ],
    },
    {
      id: ROLES.people_reviewer,
      code: "DEMO_PEOPLE_REVIEWER",
      name: "Demo People Reviewer",
      description: "Reviews resident registrations, update requests, and classifications.",
      permissions: [
        "PEOPLE_RECORD_SEARCH_BASIC",
        "PEOPLE_RECORD_VIEW_SENSITIVE",
        "RESIDENT_UPDATE_REQUEST_REVIEW",
        "RESIDENT_REGISTRATION_REVIEW",
        "RESIDENCY_ASSESSMENT_REVIEW",
        "CLASSIFICATION_VERIFY",
        "RESIDENT_LIFECYCLE_MANAGE",
      ],
    },
    {
      id: ROLES.household_officer,
      code: "DEMO_HOUSEHOLD_OFFICER",
      name: "Demo Household Officer",
      description: "Manages household membership and structure.",
      permissions: [
        "PEOPLE_RECORD_SEARCH_BASIC",
        "PEOPLE_RECORD_VIEW_SENSITIVE",
        "HOUSEHOLD_MANAGE",
        "CLASSIFICATION_ASSIGN",
      ],
    },
  ] as const;

  await prisma.$transaction(async (tx) => {
    for (const role of roleDefs) {
      await tx.role.upsert({
        where: { id: role.id },
        update: { name: role.name, description: role.description },
        create: {
          id: role.id,
          code: role.code,
          name: role.name,
          description: role.description,
          requiresMfa: false,
          active: true,
        },
      });

      for (const permCode of role.permissions) {
        const permissionId = requirePermission(permCode);
        await tx.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          update: {},
          create: { roleId: role.id, permissionId, effect: "ALLOW" },
        });
      }
    }

    const positionDefs = [
      {
        id: POSITIONS.barangay_secretary,
        code: "DEMO_BARANGAY_SECRETARY",
        name: "Demo Barangay Secretary",
        description: "Demo position with encoder and household officer responsibilities.",
        defaultRoles: [ROLES.people_encoder, ROLES.household_officer],
      },
      {
        id: POSITIONS.records_clerk,
        code: "DEMO_RECORDS_CLERK",
        name: "Demo Records Clerk",
        description: "Demo position focused on people record encoding.",
        defaultRoles: [ROLES.people_encoder],
      },
      {
        id: POSITIONS.records_reviewer,
        code: "DEMO_RECORDS_REVIEWER",
        name: "Demo Records Reviewer",
        description: "Demo position focused on reviewing resident registrations and updates.",
        defaultRoles: [ROLES.people_reviewer],
      },
      {
        id: POSITIONS.household_officer,
        code: "DEMO_HOUSEHOLD_OFFICER",
        name: "Demo Household Officer",
        description: "Demo position for managing household structure and membership.",
        defaultRoles: [ROLES.household_officer],
      },
    ] as const;

    for (const pos of positionDefs) {
      await tx.position.upsert({
        where: { id: pos.id },
        update: { name: pos.name, description: pos.description },
        create: {
          id: pos.id,
          code: pos.code,
          name: pos.name,
          description: pos.description,
          active: true,
        },
      });

      for (const roleId of pos.defaultRoles) {
        await tx.positionDefaultRole.upsert({
          where: { positionId_roleId: { positionId: pos.id, roleId } },
          update: {},
          create: { positionId: pos.id, roleId, createdByAccountId: bootstrapAccountId },
        });
      }
    }
  });
}

// ---------------------------------------------------------------------------
// J. Pending official assignments (PENDING — never approved)
// ---------------------------------------------------------------------------

async function seedPendingAssignments(bootstrapAccountId: string) {
  const startAt = new Date("2026-09-01T00:00:00.000Z");

  const assignmentDefs = [
    {
      id: ASSIGNMENTS.secretary,
      accountId: ACCOUNTS.staff_secretary,
      personId: PEOPLE.pedro,
      positionId: POSITIONS.barangay_secretary,
      assignmentRoles: [
        {
          id: ASSIGNMENT_ROLES.secretary_encoder,
          roleId: ROLES.people_encoder,
          scopeId: ASSIGNMENT_ROLE_SCOPES.secretary_encoder,
        },
        {
          id: ASSIGNMENT_ROLES.secretary_household,
          roleId: ROLES.household_officer,
          scopeId: ASSIGNMENT_ROLE_SCOPES.secretary_household,
        },
      ],
    },
    {
      id: ASSIGNMENTS.clerk,
      accountId: ACCOUNTS.staff_clerk,
      personId: PEOPLE.danilo,
      positionId: POSITIONS.records_clerk,
      assignmentRoles: [
        {
          id: ASSIGNMENT_ROLES.clerk_encoder,
          roleId: ROLES.people_encoder,
          scopeId: ASSIGNMENT_ROLE_SCOPES.clerk_encoder,
        },
      ],
    },
    {
      id: ASSIGNMENTS.reviewer,
      accountId: ACCOUNTS.staff_reviewer,
      personId: PEOPLE.lourdes,
      positionId: POSITIONS.records_reviewer,
      assignmentRoles: [
        {
          id: ASSIGNMENT_ROLES.reviewer_reviewer,
          roleId: ROLES.people_reviewer,
          scopeId: ASSIGNMENT_ROLE_SCOPES.reviewer_reviewer,
        },
      ],
    },
  ];

  await prisma.$transaction(async (tx) => {
    for (const def of assignmentDefs) {
      await tx.officialAssignment.upsert({
        where: { id: def.id },
        update: {},
        create: {
          id: def.id,
          personId: def.personId,
          accountId: def.accountId,
          positionId: def.positionId,
          status: "PENDING",
          startAt,
          createdByAccountId: bootstrapAccountId,
          notes: "DEVELOPMENT_DUMMY_SEED — must be reviewed and approved through the normal workflow before granting any authority.",
        },
      });

      for (const ar of def.assignmentRoles) {
        await tx.assignmentRole.upsert({
          where: { id: ar.id },
          update: {},
          create: {
            id: ar.id,
            officialAssignmentId: def.id,
            roleId: ar.roleId,
            status: "ACTIVE",
            startsAt: startAt,
            grantedByAccountId: bootstrapAccountId,
          },
        });

        await tx.assignmentRoleScope.upsert({
          where: { id: ar.scopeId },
          update: {},
          create: {
            id: ar.scopeId,
            assignmentRoleId: ar.id,
            scopeType: "BARANGAY",
            scopeValue: "CURRENT",
            createdByAccountId: bootstrapAccountId,
          },
        });
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Output summary
// ---------------------------------------------------------------------------

function printSummary() {
  process.stdout.write("\n=== Dummy Seed Complete ===\n");
  process.stdout.write("People: 12\n");
  process.stdout.write("Residents: 9\n");
  process.stdout.write("Non-resident assessments: 2\n");
  process.stdout.write("Households: 4\n");
  process.stdout.write("Accounts: 6\n");
  process.stdout.write("Roles: 3\n");
  process.stdout.write("Positions: 4\n");
  process.stdout.write("Pending official assignments: 3\n");
  process.stdout.write("Pending classifications: 3\n");
  process.stdout.write("\nDummy login emails (use DUMMY_ACCOUNT_PASSWORD to log in):\n");
  process.stdout.write("  citizen.maria@example.test\n");
  process.stdout.write("  citizen.jose@example.test\n");
  process.stdout.write("  citizen.ana@example.test\n");
  process.stdout.write("  staff.secretary@example.test   [PENDING assignment — no staff authority yet]\n");
  process.stdout.write("  staff.clerk@example.test       [PENDING assignment — no staff authority yet]\n");
  process.stdout.write("  staff.reviewer@example.test    [PENDING assignment — no staff authority yet]\n");
  process.stdout.write("\nPending assignments must be reviewed and approved before granting any system authority.\n");
}
