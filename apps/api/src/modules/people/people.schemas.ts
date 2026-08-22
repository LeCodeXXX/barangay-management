import { z } from "zod";
import { intakeChannelSchema } from "../../shared/types/intake.js";

export const uuidParamsSchema = z.object({ id: z.uuid() });
export const registrationParamsSchema = z.object({ requestId: z.uuid() });
export const householdParamsSchema = z.object({ householdId: z.uuid() });
export const memberParamsSchema = z.object({ householdId: z.uuid(), memberId: z.uuid() });
export const mergeParamsSchema = z.object({ mergeId: z.uuid() });

export const addressSchema = z.object({
  unitOrHouseNumber: z.string().max(80).optional(),
  buildingName: z.string().max(120).optional(),
  street: z.string().max(150).optional(),
  sitio: z.string().max(100).optional(),
  purok: z.string().max(100).optional(),
  barangayPsgcCode: z.string().regex(/^\d{10}$/).optional(),
  cityMunicipalityPsgcCode: z.string().regex(/^\d{10}$/).optional(),
  provincePsgcCode: z.string().regex(/^\d{10}$/).optional(),
  regionPsgcCode: z.string().regex(/^\d{10}$/).optional(),
  postalCode: z.string().max(10).optional(),
  additionalDirections: z.string().max(500).optional(),
});

export const verifiedResidenceAddressSchema = addressSchema.extend({
  purok: z.string().min(1).max(100),
  barangayPsgcCode: z.string().regex(/^\d{10}$/),
  cityMunicipalityPsgcCode: z.string().regex(/^\d{10}$/),
  provincePsgcCode: z.string().regex(/^\d{10}$/),
  regionPsgcCode: z.string().regex(/^\d{10}$/),
});

const personFieldsSchema = z.object({
  legalFirstName: z.string().min(1).max(100).optional(),
  legalMiddleName: z.string().max(100).optional(),
  legalLastName: z.string().min(1).max(100).optional(),
  legalSuffix: z.string().max(30).optional(),
  unstructuredName: z.string().min(2).max(300).optional(),
  birthDate: z.coerce.date().max(new Date()).optional(),
  sexAtBirth: z.enum(["FEMALE", "MALE", "INTERSEX", "NOT_RECORDED"]).optional(),
  placeOfBirth: z.string().max(200).optional(),
  civilStatus: z.string().max(40).optional(),
  citizenship: z.string().max(80).optional(),
});

export const createPersonSchema = personFieldsSchema.refine((value) => value.unstructuredName || (value.legalFirstName && value.legalLastName), {
  message: "Provide an unstructured name or both legal first and last names.",
});

export const updatePersonSchema = personFieldsSchema.partial().extend({
  reason: z.string().min(5).max(500),
}).refine((value) => Object.keys(value).some((key) => key !== "reason"), {
  message: "At least one person field must be changed.",
});

export const searchPeopleSchema = z.object({
  query: z.string().max(200).default(""),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const createRegistrationSchema = z.object({
  applicantPersonId: z.uuid(),
  accountId: z.uuid().optional(),
  proposedAddress: verifiedResidenceAddressSchema,
  proposedHouseholdId: z.uuid().optional(),
  proposedHouseholdRelationship: z.enum(["HEAD", "SPOUSE", "CHILD", "PARENT", "SIBLING", "GRANDPARENT", "GRANDCHILD", "RELATIVE", "NON_RELATIVE", "OTHER"]).optional(),
  residentSince: z.coerce.date().max(new Date()),
  submissionChannel: intakeChannelSchema.exclude(["APP"]),
}).refine((value) => Boolean(value.proposedHouseholdId) === Boolean(value.proposedHouseholdRelationship), {
  message: "Household and household relationship must be provided together.",
});

export const registrationDecisionSchema = z.object({
  reasonCode: z.string().min(2).max(80),
  notes: z.string().max(1000).optional(),
});

export const createHouseholdSchema = z.object({
  address: addressSchema.extend({
    purok: z.string().min(1).max(100),
    barangayPsgcCode: z.string().regex(/^\d{10}$/),
  }),
});

export const addHouseholdMemberSchema = z.object({
  personId: z.uuid(),
  relationshipToHead: z.enum(["HEAD", "SPOUSE", "CHILD", "PARENT", "SIBLING", "GRANDPARENT", "GRANDCHILD", "RELATIVE", "NON_RELATIVE", "OTHER"]),
  joinedAt: z.coerce.date().max(new Date()),
});

export const endMembershipSchema = z.object({
  leftAt: z.coerce.date().max(new Date()),
  reason: z.string().min(5).max(500),
});

export const endResidencySchema = z.object({
  endedAt: z.coerce.date().max(new Date()),
  endReason: z.enum(["MOVED_OUT", "TRANSFERRED", "DECEASED", "CORRECTION", "OTHER"]),
  notes: z.string().max(1000).optional(),
});

export const reactivateResidencySchema = z.object({
  startedAt: z.coerce.date().max(new Date()),
  address: verifiedResidenceAddressSchema,
  householdId: z.uuid().optional(),
  householdRelationship: z.enum(["HEAD", "SPOUSE", "CHILD", "PARENT", "SIBLING", "GRANDPARENT", "GRANDCHILD", "RELATIVE", "NON_RELATIVE", "OTHER"]).optional(),
  notes: z.string().max(1000).optional(),
}).refine((value) => Boolean(value.householdId) === Boolean(value.householdRelationship), {
  message: "Household and household relationship must be provided together.",
});

export const mergeReviewQuerySchema = z.object({ sourcePersonId: z.uuid(), targetPersonId: z.uuid() });
export const mergeListQuerySchema = z.object({
  personId: z.uuid().optional(),
  status: z.enum(["ACTIVE", "REVERTED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export const mergePeopleSchema = mergeReviewQuerySchema.extend({
  reason: z.string().min(10).max(1000),
  reviewedSourceUpdatedAt: z.coerce.date(),
  reviewedTargetUpdatedAt: z.coerce.date(),
});
export const revertMergeSchema = z.object({ reason: z.string().min(10).max(1000) });

export type CreatePersonInput = z.infer<typeof createPersonSchema>;
export type UpdatePersonInput = z.infer<typeof updatePersonSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>;
