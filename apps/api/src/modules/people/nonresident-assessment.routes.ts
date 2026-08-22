import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { IdentityService } from "../identity/identity.service.js";
import type { NonresidentAssessmentService } from "./nonresident-assessment.service.js";

const personParams = z.object({ personId: z.uuid() });
const assessmentSchema = z.object({
  registrationRequestId: z.uuid().optional(),
  result: z.enum(["CONFIRMED_NON_RESIDENT", "INSUFFICIENT_EVIDENCE"]),
  reasonCode: z.string().min(2).max(80),
  notes: z.string().max(1000).optional(),
});

export async function registerNonresidentAssessmentRoutes(
  app: FastifyInstance,
  service: NonresidentAssessmentService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const preHandler = [
    requireAuthentication(identityService),
    requirePermission(authorizationService, PERMISSIONS.RESIDENCY_ASSESSMENT_REVIEW),
  ];
  app.post("/people/:personId/nonresident-assessments", { preHandler }, async (request, reply) => {
    const { personId } = personParams.parse(request.params);
    const assessment = await service.assess(personId, assessmentSchema.parse(request.body), request.auth!.accountId);
    return reply.status(201).send(assessment);
  });
  app.get("/people/:personId/residency-assessments", { preHandler }, async (request) => {
    const { personId } = personParams.parse(request.params);
    return service.list(personId, request.auth!.accountId);
  });
}
