import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { requirePermission } from "../../shared/middleware/authorization.js";
import type { AuthorizationService } from "../access-control/authorization.service.js";
import { PERMISSIONS } from "../access-control/permissions.js";
import type { IdentityService } from "../identity/identity.service.js";
import type { ContactService } from "./contact.service.js";

const personParams = z.object({ personId: z.uuid() });
const contactParams = z.object({ contactId: z.uuid() });
const listSchema = z.object({
  includeHistory: z.stringbool().default(false),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
const contactValueSchema = z.object({
  type: z.enum(["MOBILE", "EMAIL", "LANDLINE"]),
  value: z.string().min(5).max(320),
  isPrimary: z.boolean().default(false),
}).superRefine((input, context) => {
  if (input.type === "EMAIL" && !z.email().safeParse(input.value).success) {
    context.addIssue({ code: "custom", path: ["value"], message: "A valid email address is required." });
  }
});
const reasonSchema = z.object({ reason: z.string().min(5).max(500) });
const verificationSchema = reasonSchema.extend({ verificationMethod: z.string().min(3).max(80) });
const replacementSchema = reasonSchema.extend({ value: z.string().min(5).max(320) });

export async function registerContactRoutes(
  app: FastifyInstance,
  service: ContactService,
  identityService: IdentityService,
  authorizationService: AuthorizationService,
): Promise<void> {
  const preHandler = [
    requireAuthentication(identityService),
    requirePermission(authorizationService, PERMISSIONS.PEOPLE_CONTACT_MANAGE),
  ];
  app.get("/people/:personId/contacts", { preHandler }, async (request) => {
    const { personId } = personParams.parse(request.params);
    const query = listSchema.parse(request.query);
    return service.list(personId, query.includeHistory, query.page, query.pageSize, request.auth!.accountId);
  });
  app.post("/people/:personId/contacts", { preHandler }, async (request, reply) => {
    const { personId } = personParams.parse(request.params);
    const contact = await service.create(personId, contactValueSchema.parse(request.body), request.auth!.accountId);
    return reply.status(201).send(contact);
  });
  app.post("/people/contacts/:contactId/verify", { preHandler }, async (request) => {
    const { contactId } = contactParams.parse(request.params);
    const body = verificationSchema.parse(request.body);
    return service.verify(contactId, body.verificationMethod, body.reason, request.auth!.accountId);
  });
  app.post("/people/contacts/:contactId/make-primary", { preHandler }, async (request) => {
    const { contactId } = contactParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    return service.makePrimary(contactId, reason, request.auth!.accountId);
  });
  app.post("/people/contacts/:contactId/invalidate", { preHandler }, async (request) => {
    const { contactId } = contactParams.parse(request.params);
    const { reason } = reasonSchema.parse(request.body);
    return service.invalidate(contactId, reason, request.auth!.accountId);
  });
  app.post("/people/contacts/:contactId/replace", { preHandler }, async (request, reply) => {
    const { contactId } = contactParams.parse(request.params);
    const body = replacementSchema.parse(request.body);
    const replacement = await service.replace(contactId, body.value, body.reason, request.auth!.accountId);
    return reply.status(201).send(replacement);
  });
}
