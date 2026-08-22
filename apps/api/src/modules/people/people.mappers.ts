import type { Prisma } from "@prisma/client";
import type { AddressInput } from "./people.schemas.js";

export function addressCreateData(input: AddressInput): Prisma.AddressCreateInput {
  return {
    ...(input.unitOrHouseNumber ? { unitOrHouseNumber: input.unitOrHouseNumber } : {}),
    ...(input.buildingName ? { buildingName: input.buildingName } : {}),
    ...(input.street ? { street: input.street } : {}),
    ...(input.sitio ? { sitio: input.sitio } : {}),
    ...(input.purok ? { purok: input.purok } : {}),
    ...(input.barangayPsgcCode ? { barangayPsgcCode: input.barangayPsgcCode } : {}),
    ...(input.cityMunicipalityPsgcCode ? { cityMunicipalityPsgcCode: input.cityMunicipalityPsgcCode } : {}),
    ...(input.provincePsgcCode ? { provincePsgcCode: input.provincePsgcCode } : {}),
    ...(input.regionPsgcCode ? { regionPsgcCode: input.regionPsgcCode } : {}),
    ...(input.postalCode ? { postalCode: input.postalCode } : {}),
    ...(input.additionalDirections ? { additionalDirections: input.additionalDirections } : {}),
  };
}
