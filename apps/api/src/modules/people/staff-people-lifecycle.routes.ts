import type { FastifyInstance } from "fastify";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { IdentityService } from "../identity/identity.service.js";
import type { PersonMergeService } from "./person-merge.service.js";
import type { ResidentLifecycleService } from "./resident-lifecycle.service.js";
import {
  endResidencySchema,
  mergeListQuerySchema,
  mergeParamsSchema,
  mergePeopleSchema,
  mergeReviewQuerySchema,
  reactivateResidencySchema,
  revertMergeSchema,
  uuidParamsSchema,
} from "./people.schemas.js";

export async function registerStaffPeopleLifecycleRoutes(
  app: FastifyInstance,
  residentLifecycle: ResidentLifecycleService,
  personMerge: PersonMergeService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);
  const protectedBy = (permission: string) => [authenticate, requirePermission(authorizationService, permission)];

  app.post("/people/:id/residency/end", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_LIFECYCLE_MANAGE),
  }, async (request) => {
    const { id } = uuidParamsSchema.parse(request.params);
    const body = endResidencySchema.parse(request.body);
    return residentLifecycle.endResidency(id, body.endedAt, body.endReason, body.notes, request.auth!.accountId);
  });

  app.post("/people/:id/residency/reactivate", {
    preHandler: protectedBy(PERMISSIONS.RESIDENT_LIFECYCLE_MANAGE),
  }, async (request) => {
    const { id } = uuidParamsSchema.parse(request.params);
    const body = reactivateResidencySchema.parse(request.body);
    return residentLifecycle.reactivate(id, body, request.auth!.accountId);
  });

  app.get("/people/merge-review", {
    preHandler: protectedBy(PERMISSIONS.PEOPLE_MERGE),
  }, async (request) => {
    const query = mergeReviewQuerySchema.parse(request.query);
    return personMerge.review(query.sourcePersonId, query.targetPersonId);
  });

  app.get("/people/merges", {
    preHandler: protectedBy(PERMISSIONS.PEOPLE_MERGE),
  }, async (request) => {
    const query = mergeListQuerySchema.parse(request.query);
    return personMerge.list(query, request.auth!.accountId);
  });

  app.post("/people/merges", {
    preHandler: protectedBy(PERMISSIONS.PEOPLE_MERGE),
  }, async (request, reply) => {
    const body = mergePeopleSchema.parse(request.body);
    const merge = await personMerge.merge(body, request.auth!.accountId);
    return reply.status(201).send(merge);
  });

  app.post("/people/merges/:mergeId/revert", {
    preHandler: protectedBy(PERMISSIONS.PEOPLE_MERGE),
  }, async (request) => {
    const { mergeId } = mergeParamsSchema.parse(request.params);
    const { reason } = revertMergeSchema.parse(request.body);
    return personMerge.revert(mergeId, reason, request.auth!.accountId);
  });
}
