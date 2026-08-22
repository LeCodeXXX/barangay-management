import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { IdentityService } from "../identity/identity.service.js";
import { verifiedResidenceAddressSchema } from "./people.schemas.js";
import type { HouseholdLifecycleService } from "./household-lifecycle.service.js";

const householdParams = z.object({ householdId: z.uuid() });
const memberParams = z.object({ householdId: z.uuid(), memberId: z.uuid() });
const nonHeadRelationship = z.enum([
  "SPOUSE", "CHILD", "PARENT", "SIBLING", "GRANDPARENT", "GRANDCHILD", "RELATIVE", "NON_RELATIVE", "OTHER",
]);
const reasonSchema = z.object({ reason: z.string().min(5).max(500) });
const transferSchema = reasonSchema.extend({ newHeadMemberId: z.uuid(), formerHeadRelationship: nonHeadRelationship });
const relationshipSchema = reasonSchema.extend({ relationshipToHead: nonHeadRelationship });
const relocationSchema = reasonSchema.extend({
  address: verifiedResidenceAddressSchema,
  effectiveAt: z.coerce.date().max(new Date()),
  remainsInBarangay: z.boolean().default(true),
});
const dissolveSchema = reasonSchema.extend({ effectiveAt: z.coerce.date().max(new Date()) });

export async function registerHouseholdLifecycleRoutes(
  app: FastifyInstance,
  service: HouseholdLifecycleService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const preHandler = [
    requireAuthentication(identityService),
    requirePermission(authorizationService, PERMISSIONS.HOUSEHOLD_MANAGE),
  ];
  app.post("/households/:householdId/head-transfer", { preHandler }, async (request) => {
    const { householdId } = householdParams.parse(request.params);
    return service.transferHead(householdId, transferSchema.parse(request.body), request.auth!.accountId);
  });
  app.post("/households/:householdId/members/:memberId/correct-relationship", { preHandler }, async (request) => {
    const { householdId, memberId } = memberParams.parse(request.params);
    const body = relationshipSchema.parse(request.body);
    return service.correctRelationship(householdId, memberId, body.relationshipToHead, body.reason, request.auth!.accountId);
  });
  app.post("/households/:householdId/relocate", { preHandler }, async (request) => {
    const { householdId } = householdParams.parse(request.params);
    return service.relocate(householdId, relocationSchema.parse(request.body), request.auth!.accountId);
  });
  app.post("/households/:householdId/dissolve", { preHandler }, async (request) => {
    const { householdId } = householdParams.parse(request.params);
    const body = dissolveSchema.parse(request.body);
    return service.dissolve(householdId, body.effectiveAt, body.reason, request.auth!.accountId);
  });
  app.post("/households/:householdId/archive", { preHandler }, async (request) => {
    const { householdId } = householdParams.parse(request.params);
    return service.archive(householdId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.post("/households/:householdId/restore", { preHandler }, async (request) => {
    const { householdId } = householdParams.parse(request.params);
    return service.restore(householdId, reasonSchema.parse(request.body).reason, request.auth!.accountId);
  });
  app.get("/households/:householdId/address-history", { preHandler }, async (request) => {
    const { householdId } = householdParams.parse(request.params);
    return service.addressHistory(householdId);
  });
}
