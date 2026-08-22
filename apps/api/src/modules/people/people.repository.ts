import type { Prisma, PrismaClient } from "@prisma/client";

const basicPersonSelect = {
  id: true,
  legalFirstName: true,
  legalMiddleName: true,
  legalLastName: true,
  legalSuffix: true,
  unstructuredName: true,
  status: true,
  mergedIntoPersonId: true,
  mergedInto: { select: { id: true, legalFirstName: true, legalLastName: true, unstructuredName: true } },
  residentProfile: { select: { residentNumber: true, status: true } },
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PersonSelect;

export class PeopleRepository {
  constructor(readonly prisma: PrismaClient) {}

  transaction<T>(operation: (transaction: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }

  findPossibleDuplicates(normalizedName: string, birthDate?: Date, excludeId?: string) {
    return this.prisma.person.findMany({
      where: {
        normalizedName,
        ...(birthDate ? { birthDate } : {}),
        ...(excludeId ? { id: { not: excludeId } } : {}),
        status: { not: "MERGED" },
      },
      select: { id: true, legalFirstName: true, legalLastName: true, birthDate: true, status: true },
      take: 10,
    });
  }

  createPerson(data: Prisma.PersonUncheckedCreateInput) {
    return this.prisma.person.create({ data, select: basicPersonSelect });
  }

  async search(query: string, page: number, pageSize: number) {
    const where: Prisma.PersonWhereInput = {
      status: { not: "MERGED" },
      ...(query ? { normalizedName: { contains: query } } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.person.findMany({
        where,
        select: basicPersonSelect,
        orderBy: [{ legalLastName: "asc" }, { legalFirstName: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.person.count({ where }),
    ]);
    return { items, page, pageSize, total };
  }

  findBasicById(id: string) {
    return this.prisma.person.findUnique({ where: { id }, select: basicPersonSelect });
  }

  findSensitiveById(id: string) {
    return this.prisma.person.findUnique({
      where: { id },
      select: {
        ...basicPersonSelect,
        birthDate: true,
        sexAtBirth: true,
        placeOfBirth: true,
        civilStatus: true,
        citizenship: true,
        contacts: {
          where: { validTo: null },
          select: { id: true, type: true, maskedValue: true, isPrimary: true, verifiedAt: true },
        },
        addresses: {
          where: { validTo: null },
          select: {
            id: true,
            type: true,
            verificationStatus: true,
            address: {
              select: {
                id: true,
                unitOrHouseNumber: true,
                buildingName: true,
                street: true,
                sitio: true,
                purok: true,
                barangayPsgcCode: true,
                cityMunicipalityPsgcCode: true,
                provincePsgcCode: true,
                regionPsgcCode: true,
                postalCode: true,
                additionalDirections: true,
              },
            },
          },
        },
        householdMemberships: {
          where: { leftAt: null },
          select: { id: true, relationshipToHead: true, household: { select: { id: true, householdNumber: true } } },
        },
      },
    });
  }

  updatePerson(id: string, data: Prisma.PersonUncheckedUpdateInput) {
    return this.prisma.person.update({ where: { id }, data, select: basicPersonSelect });
  }
}
