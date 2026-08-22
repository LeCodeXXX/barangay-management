/**
 * seed-dummy-data.fixtures.ts
 *
 * Fixed UUIDs and static data for the development dummy seed.
 * All IDs are deterministic so that running the seed multiple times
 * produces exactly the same records (idempotent upserts by id).
 *
 * Naming conventions:
 *   - Position codes:    DEMO_*
 *   - Role codes:        DEMO_*
 *   - Resident numbers:  DEMO-RES-*
 *   - Household numbers: DEMO-HH-*
 *   - Account emails:    *@example.test
 *
 * PSGC codes are fictional 10-digit values that match the required format
 * but do NOT represent an actual Philippine barangay.
 */

// ---------------------------------------------------------------------------
// Fictional PSGC codes (10-digit, consistent across all addresses)
// ---------------------------------------------------------------------------
export const PSGC = {
  barangay:     "0137505001",
  municipality: "0137505000",
  province:     "0137500000",
  region:       "0130000000",
} as const;

// ---------------------------------------------------------------------------
// People — 12 fictional persons
// ---------------------------------------------------------------------------
export const PEOPLE = {
  maria:    "a1000001-0000-4000-8000-000000000001",  // resident 1
  jose:     "a1000001-0000-4000-8000-000000000002",  // resident 2
  ana:      "a1000001-0000-4000-8000-000000000003",  // resident 3
  pedro:    "a1000001-0000-4000-8000-000000000004",  // resident 4
  lourdes:  "a1000001-0000-4000-8000-000000000005",  // resident 5
  manuel:   "a1000001-0000-4000-8000-000000000006",  // resident 6
  rosario:  "a1000001-0000-4000-8000-000000000007",  // resident 7
  eduardo:  "a1000001-0000-4000-8000-000000000008",  // resident 8
  teresita: "a1000001-0000-4000-8000-000000000009",  // resident 9
  carmen:   "a1000001-0000-4000-8000-000000000010",  // non-resident (confirmed)
  ramon:    "a1000001-0000-4000-8000-000000000011",  // non-resident (insufficient evidence)
  danilo:   "a1000001-0000-4000-8000-000000000012",  // staff candidate (no resident profile)
} as const;

// ---------------------------------------------------------------------------
// Addresses — 5 fictional Philippine-style addresses (Purok 1–5)
// ---------------------------------------------------------------------------
export const ADDRESSES = {
  addr1: "b2000001-0000-4000-8000-000000000001",  // 12 Sampaguita St, Purok 1
  addr2: "b2000001-0000-4000-8000-000000000002",  // 34 Rosal St, Purok 2
  addr3: "b2000001-0000-4000-8000-000000000003",  // 56 Ilang-Ilang St, Purok 3
  addr4: "b2000001-0000-4000-8000-000000000004",  // 78 Banaba St, Purok 4
  addr5: "b2000001-0000-4000-8000-000000000005",  // 90 Camia St, Purok 5
} as const;

export const PERSON_ADDRESSES = {
  maria:    "c3000001-0000-4000-8000-000000000001",
  jose:     "c3000001-0000-4000-8000-000000000002",
  ana:      "c3000001-0000-4000-8000-000000000003",
  pedro:    "c3000001-0000-4000-8000-000000000004",
  lourdes:  "c3000001-0000-4000-8000-000000000005",
  manuel:   "c3000001-0000-4000-8000-000000000006",
  rosario:  "c3000001-0000-4000-8000-000000000007",
  eduardo:  "c3000001-0000-4000-8000-000000000008",
  teresita: "c3000001-0000-4000-8000-000000000009",
} as const;

// ---------------------------------------------------------------------------
// Resident profiles and residency periods
// ---------------------------------------------------------------------------
export const RESIDENT_PROFILES = {
  maria:    "d4000001-0000-4000-8000-000000000001",
  jose:     "d4000001-0000-4000-8000-000000000002",
  ana:      "d4000001-0000-4000-8000-000000000003",
  pedro:    "d4000001-0000-4000-8000-000000000004",
  lourdes:  "d4000001-0000-4000-8000-000000000005",
  manuel:   "d4000001-0000-4000-8000-000000000006",
  rosario:  "d4000001-0000-4000-8000-000000000007",
  eduardo:  "d4000001-0000-4000-8000-000000000008",
  teresita: "d4000001-0000-4000-8000-000000000009",
} as const;

export const RESIDENCY_PERIODS = {
  maria:    "e5000001-0000-4000-8000-000000000001",
  jose:     "e5000001-0000-4000-8000-000000000002",
  ana:      "e5000001-0000-4000-8000-000000000003",
  pedro:    "e5000001-0000-4000-8000-000000000004",
  lourdes:  "e5000001-0000-4000-8000-000000000005",
  manuel:   "e5000001-0000-4000-8000-000000000006",
  rosario:  "e5000001-0000-4000-8000-000000000007",
  eduardo:  "e5000001-0000-4000-8000-000000000008",
  teresita: "e5000001-0000-4000-8000-000000000009",
} as const;

// ---------------------------------------------------------------------------
// Households
// ---------------------------------------------------------------------------
export const HOUSEHOLDS = {
  hh001: "f6000001-0000-4000-8000-000000000001",
  hh002: "f6000001-0000-4000-8000-000000000002",
  hh003: "f6000001-0000-4000-8000-000000000003",
  hh004: "f6000001-0000-4000-8000-000000000004",
} as const;

export const HOUSEHOLD_MEMBERS = {
  maria_head:     "77000001-0000-4000-8000-000000000001",
  jose_spouse:    "77000001-0000-4000-8000-000000000002",
  ana_child:      "77000001-0000-4000-8000-000000000003",
  pedro_head:     "77000001-0000-4000-8000-000000000004",
  lourdes_spouse: "77000001-0000-4000-8000-000000000005",
  manuel_head:    "77000001-0000-4000-8000-000000000006",
  rosario_spouse: "77000001-0000-4000-8000-000000000007",
  eduardo_child:  "77000001-0000-4000-8000-000000000008",
  teresita_head:  "77000001-0000-4000-8000-000000000009",
} as const;

// ---------------------------------------------------------------------------
// Person contacts
// ---------------------------------------------------------------------------
export const CONTACTS = {
  maria_email:  "88000001-0000-4000-8000-000000000001",
  danilo_email: "88000001-0000-4000-8000-000000000002",
  manuel_email: "88000001-0000-4000-8000-000000000003",
} as const;

// ---------------------------------------------------------------------------
// Accounts (6 non-administrator accounts)
// ---------------------------------------------------------------------------
export const ACCOUNTS = {
  citizen_maria:   "99000001-0000-4000-8000-000000000001",
  citizen_jose:    "99000001-0000-4000-8000-000000000002",
  citizen_ana:     "99000001-0000-4000-8000-000000000003",
  staff_secretary: "99000001-0000-4000-8000-000000000004",
  staff_clerk:     "99000001-0000-4000-8000-000000000005",
  staff_reviewer:  "99000001-0000-4000-8000-000000000006",
} as const;

export const ACCOUNT_IDENTIFIERS = {
  citizen_maria:   "aa000001-0000-4000-8000-000000000001",
  citizen_jose:    "aa000001-0000-4000-8000-000000000002",
  citizen_ana:     "aa000001-0000-4000-8000-000000000003",
  staff_secretary: "aa000001-0000-4000-8000-000000000004",
  staff_clerk:     "aa000001-0000-4000-8000-000000000005",
  staff_reviewer:  "aa000001-0000-4000-8000-000000000006",
} as const;

export const PERSON_LINKS = {
  citizen_maria:   "bb000001-0000-4000-8000-000000000001",
  citizen_jose:    "bb000001-0000-4000-8000-000000000002",
  citizen_ana:     "bb000001-0000-4000-8000-000000000003",
  staff_secretary: "bb000001-0000-4000-8000-000000000004",
  staff_clerk:     "bb000001-0000-4000-8000-000000000005",
  staff_reviewer:  "bb000001-0000-4000-8000-000000000006",
} as const;

export const IDENTITY_VERIFICATIONS = {
  citizen_maria:   "cc000001-0000-4000-8000-000000000001",
  citizen_jose:    "cc000001-0000-4000-8000-000000000002",
  citizen_ana:     "cc000001-0000-4000-8000-000000000003",
  staff_secretary: "cc000001-0000-4000-8000-000000000004",
  staff_clerk:     "cc000001-0000-4000-8000-000000000005",
  staff_reviewer:  "cc000001-0000-4000-8000-000000000006",
} as const;

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------
export const ROLES = {
  people_encoder:    "dd000001-0000-4000-8000-000000000001",
  people_reviewer:   "dd000001-0000-4000-8000-000000000002",
  household_officer: "dd000001-0000-4000-8000-000000000003",
} as const;

// ---------------------------------------------------------------------------
// Positions
// ---------------------------------------------------------------------------
export const POSITIONS = {
  barangay_secretary: "ee000001-0000-4000-8000-000000000001",
  records_clerk:      "ee000001-0000-4000-8000-000000000002",
  records_reviewer:   "ee000001-0000-4000-8000-000000000003",
  household_officer:  "ee000001-0000-4000-8000-000000000004",
} as const;

// ---------------------------------------------------------------------------
// Official assignments (PENDING)
// ---------------------------------------------------------------------------
export const ASSIGNMENTS = {
  secretary: "ff000001-0000-4000-8000-000000000001",
  clerk:     "ff000001-0000-4000-8000-000000000002",
  reviewer:  "ff000001-0000-4000-8000-000000000003",
} as const;

export const ASSIGNMENT_ROLES = {
  secretary_encoder:   "fa000001-0000-4000-8000-000000000001",
  secretary_household: "fa000001-0000-4000-8000-000000000002",
  clerk_encoder:       "fa000001-0000-4000-8000-000000000003",
  reviewer_reviewer:   "fa000001-0000-4000-8000-000000000004",
} as const;

export const ASSIGNMENT_ROLE_SCOPES = {
  secretary_encoder:   "fb000001-0000-4000-8000-000000000001",
  secretary_household: "fb000001-0000-4000-8000-000000000002",
  clerk_encoder:       "fb000001-0000-4000-8000-000000000003",
  reviewer_reviewer:   "fb000001-0000-4000-8000-000000000004",
} as const;

// ---------------------------------------------------------------------------
// Non-resident assessments
// ---------------------------------------------------------------------------
export const ASSESSMENTS = {
  carmen: "fc000001-0000-4000-8000-000000000001",
  ramon:  "fc000001-0000-4000-8000-000000000002",
} as const;

// ---------------------------------------------------------------------------
// Person classifications (PENDING)
// ---------------------------------------------------------------------------
export const CLASSIFICATIONS = {
  maria_senior: "fd000001-0000-4000-8000-000000000001",
  jose_pwd:     "fd000001-0000-4000-8000-000000000002",
  ana_solo:     "fd000001-0000-4000-8000-000000000003",
} as const;


// ---------------------------------------------------------------------------
// Static person data (9 residents + 3 others)
// ---------------------------------------------------------------------------
export const PERSON_DATA = [
  {
    key: "maria" as const,
    legalFirstName: "Maria",
    legalMiddleName: "Dela Cruz",
    legalLastName: "Santos",
    birthDate: new Date("1970-03-15"),
    sexAtBirth: "FEMALE" as const,
    civilStatus: "Married",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-001",
    addressId: ADDRESSES.addr1,
    personAddressId: PERSON_ADDRESSES.maria,
    residentProfileId: RESIDENT_PROFILES.maria,
    residencyPeriodId: RESIDENCY_PERIODS.maria,
    residencyStarted: new Date("2005-01-10"),
  },
  {
    key: "jose" as const,
    legalFirstName: "Jose",
    legalMiddleName: "Reyes",
    legalLastName: "Bautista",
    birthDate: new Date("1968-07-22"),
    sexAtBirth: "MALE" as const,
    civilStatus: "Married",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-002",
    addressId: ADDRESSES.addr1,
    personAddressId: PERSON_ADDRESSES.jose,
    residentProfileId: RESIDENT_PROFILES.jose,
    residencyPeriodId: RESIDENCY_PERIODS.jose,
    residencyStarted: new Date("2005-01-10"),
  },
  {
    key: "ana" as const,
    legalFirstName: "Ana",
    legalMiddleName: "Gomez",
    legalLastName: "Ramos",
    birthDate: new Date("1998-11-05"),
    sexAtBirth: "FEMALE" as const,
    civilStatus: "Single",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-003",
    addressId: ADDRESSES.addr1,
    personAddressId: PERSON_ADDRESSES.ana,
    residentProfileId: RESIDENT_PROFILES.ana,
    residencyPeriodId: RESIDENCY_PERIODS.ana,
    residencyStarted: new Date("2005-01-10"),
  },
  {
    key: "pedro" as const,
    legalFirstName: "Pedro",
    legalMiddleName: "Villanueva",
    legalLastName: "Aquino",
    birthDate: new Date("1975-04-30"),
    sexAtBirth: "MALE" as const,
    civilStatus: "Married",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-004",
    addressId: ADDRESSES.addr2,
    personAddressId: PERSON_ADDRESSES.pedro,
    residentProfileId: RESIDENT_PROFILES.pedro,
    residencyPeriodId: RESIDENCY_PERIODS.pedro,
    residencyStarted: new Date("2010-06-01"),
  },
  {
    key: "lourdes" as const,
    legalFirstName: "Lourdes",
    legalMiddleName: "Castillo",
    legalLastName: "Mendoza",
    birthDate: new Date("1978-09-14"),
    sexAtBirth: "FEMALE" as const,
    civilStatus: "Married",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-005",
    addressId: ADDRESSES.addr2,
    personAddressId: PERSON_ADDRESSES.lourdes,
    residentProfileId: RESIDENT_PROFILES.lourdes,
    residencyPeriodId: RESIDENCY_PERIODS.lourdes,
    residencyStarted: new Date("2010-06-01"),
  },
  {
    key: "manuel" as const,
    legalFirstName: "Manuel",
    legalMiddleName: "Torres",
    legalLastName: "Flores",
    birthDate: new Date("1982-02-19"),
    sexAtBirth: "MALE" as const,
    civilStatus: "Married",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-006",
    addressId: ADDRESSES.addr3,
    personAddressId: PERSON_ADDRESSES.manuel,
    residentProfileId: RESIDENT_PROFILES.manuel,
    residencyPeriodId: RESIDENCY_PERIODS.manuel,
    residencyStarted: new Date("2012-03-20"),
  },
  {
    key: "rosario" as const,
    legalFirstName: "Rosario",
    legalMiddleName: "Magno",
    legalLastName: "Pascual",
    birthDate: new Date("1985-06-08"),
    sexAtBirth: "FEMALE" as const,
    civilStatus: "Married",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-007",
    addressId: ADDRESSES.addr3,
    personAddressId: PERSON_ADDRESSES.rosario,
    residentProfileId: RESIDENT_PROFILES.rosario,
    residencyPeriodId: RESIDENCY_PERIODS.rosario,
    residencyStarted: new Date("2012-03-20"),
  },
  {
    key: "eduardo" as const,
    legalFirstName: "Eduardo",
    legalMiddleName: "Navarro",
    legalLastName: "Cruz",
    birthDate: new Date("2008-12-25"),
    sexAtBirth: "MALE" as const,
    civilStatus: "Single",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-008",
    addressId: ADDRESSES.addr3,
    personAddressId: PERSON_ADDRESSES.eduardo,
    residentProfileId: RESIDENT_PROFILES.eduardo,
    residencyPeriodId: RESIDENCY_PERIODS.eduardo,
    residencyStarted: new Date("2012-03-20"),
  },
  {
    key: "teresita" as const,
    legalFirstName: "Teresita",
    legalMiddleName: "Alonzo",
    legalLastName: "Soriano",
    birthDate: new Date("1955-08-01"),
    sexAtBirth: "FEMALE" as const,
    civilStatus: "Widowed",
    citizenship: "Filipino",
    residentNumber: "DEMO-RES-009",
    addressId: ADDRESSES.addr4,
    personAddressId: PERSON_ADDRESSES.teresita,
    residentProfileId: RESIDENT_PROFILES.teresita,
    residencyPeriodId: RESIDENCY_PERIODS.teresita,
    residencyStarted: new Date("2000-05-15"),
  },
] as const;

// ---------------------------------------------------------------------------
// Address static data
// ---------------------------------------------------------------------------
export const ADDRESS_DATA = [
  {
    id: ADDRESSES.addr1,
    unitOrHouseNumber: "12",
    street: "Sampaguita Street",
    purok: "Purok 1",
    barangayPsgcCode: PSGC.barangay,
    cityMunicipalityPsgcCode: PSGC.municipality,
    provincePsgcCode: PSGC.province,
    regionPsgcCode: PSGC.region,
    postalCode: "1234",
  },
  {
    id: ADDRESSES.addr2,
    unitOrHouseNumber: "34",
    street: "Rosal Street",
    purok: "Purok 2",
    barangayPsgcCode: PSGC.barangay,
    cityMunicipalityPsgcCode: PSGC.municipality,
    provincePsgcCode: PSGC.province,
    regionPsgcCode: PSGC.region,
    postalCode: "1234",
  },
  {
    id: ADDRESSES.addr3,
    unitOrHouseNumber: "56",
    street: "Ilang-Ilang Street",
    purok: "Purok 3",
    barangayPsgcCode: PSGC.barangay,
    cityMunicipalityPsgcCode: PSGC.municipality,
    provincePsgcCode: PSGC.province,
    regionPsgcCode: PSGC.region,
    postalCode: "1234",
  },
  {
    id: ADDRESSES.addr4,
    unitOrHouseNumber: "78",
    street: "Banaba Street",
    purok: "Purok 4",
    barangayPsgcCode: PSGC.barangay,
    cityMunicipalityPsgcCode: PSGC.municipality,
    provincePsgcCode: PSGC.province,
    regionPsgcCode: PSGC.region,
    postalCode: "1234",
  },
  {
    id: ADDRESSES.addr5,
    unitOrHouseNumber: "90",
    street: "Camia Street",
    purok: "Purok 5",
    barangayPsgcCode: PSGC.barangay,
    cityMunicipalityPsgcCode: PSGC.municipality,
    provincePsgcCode: PSGC.province,
    regionPsgcCode: PSGC.region,
    postalCode: "1234",
  },
] as const;

// ---------------------------------------------------------------------------
// Reserved governance role codes — must NEVER appear in dummy data
// ---------------------------------------------------------------------------
export const RESERVED_ROLE_CODES = [
  "BOOTSTRAP_ADMINISTRATOR",
  "RBAC_ADMINISTRATOR",
  "STAFF_IDENTITY_ADMINISTRATOR",
  "ACCESS_CONTROL_APPROVER",
] as const;
