import { z } from "zod";
import { intakeChannelSchema } from "../../shared/types/intake.js";
import { verifiedResidenceAddressSchema } from "./people.schemas.js";

const nullableShortText = (maximum: number) => z.string().max(maximum).nullable();

const personCorrectionSchema = z.object({
  legalFirstName: z.string().min(1).max(100).nullable().optional(),
  legalMiddleName: nullableShortText(100).optional(),
  legalLastName: z.string().min(1).max(100).nullable().optional(),
  legalSuffix: nullableShortText(30).optional(),
  unstructuredName: z.string().min(2).max(300).nullable().optional(),
  birthDate: z.coerce.date().max(new Date()).nullable().optional(),
  sexAtBirth: z.enum(["FEMALE", "MALE", "INTERSEX", "NOT_RECORDED"]).nullable().optional(),
  placeOfBirth: nullableShortText(200).optional(),
  civilStatus: nullableShortText(40).optional(),
  citizenship: nullableShortText(80).optional(),
}).refine((value) => Object.keys(value).length > 0, { message: "At least one person field is required." });

const householdCorrectionSchema = z.object({
  householdId: z.uuid().nullable(),
  relationshipToHead: z.enum([
    "HEAD", "SPOUSE", "CHILD", "PARENT", "SIBLING", "GRANDPARENT", "GRANDCHILD",
    "RELATIVE", "NON_RELATIVE", "OTHER",
  ]).optional(),
  effectiveAt: z.coerce.date().max(new Date()),
}).refine((value) => value.householdId === null || Boolean(value.relationshipToHead), {
  message: "A relationship is required when assigning a household.",
});

const classificationCorrectionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ASSIGN"),
    classificationId: z.uuid(),
    validFrom: z.coerce.date().max(new Date()),
    validUntil: z.coerce.date().optional(),
  }).refine((value) => !value.validUntil || value.validUntil > value.validFrom, {
    message: "Classification expiry must be after its start.",
  }),
  z.object({ action: z.literal("REVOKE"), personClassificationId: z.uuid() }),
]);

export const residentUpdateChangesSchema = z.object({
  person: personCorrectionSchema.optional(),
  officialAddress: z.object({
    address: verifiedResidenceAddressSchema,
    effectiveAt: z.coerce.date().max(new Date()),
  }).optional(),
  household: householdCorrectionSchema.optional(),
  residency: z.object({ activePeriodStartedAt: z.coerce.date().max(new Date()) }).optional(),
  classifications: z.array(classificationCorrectionSchema).min(1).max(20).optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), {
  message: "At least one resident correction is required.",
});

export const createResidentUpdateSchema = z.object({
  personId: z.uuid(),
  requestedChanges: residentUpdateChangesSchema,
  reason: z.string().min(10).max(1000),
  submissionChannel: intakeChannelSchema.exclude(["APP"]),
});

export const residentUpdateParamsSchema = z.object({ requestId: z.uuid() });
export const residentUpdateDecisionSchema = z.object({
  reasonCode: z.string().min(2).max(80),
  notes: z.string().max(1000).optional(),
});
export const residentUpdateListSchema = z.object({
  status: z.enum(["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
  personId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type ResidentUpdateChanges = z.infer<typeof residentUpdateChangesSchema>;
export type CreateResidentUpdateInput = z.infer<typeof createResidentUpdateSchema>;
