import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import type { IdentityService } from "./identity.service.js";
import type { MfaService } from "./mfa.service.js";

const passwordSchema = z.object({ currentPassword: z.string().min(8).max(200) });
const confirmationSchema = z.object({ code: z.string().min(6).max(32) });
const disableSchema = passwordSchema.extend({ code: z.string().min(6).max(32) });

export async function registerMfaRoutes(
  app: FastifyInstance,
  mfaService: MfaService,
  identityService: IdentityService,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);

  app.post("/auth/mfa/enrollment", {
    preHandler: authenticate,
    config: { rateLimit: { max: 5, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    const { currentPassword } = passwordSchema.parse(request.body);
    const enrollment = await mfaService.beginEnrollment(request.auth!.accountId, currentPassword);
    return reply.status(201).send(enrollment);
  });

  app.post("/auth/mfa/enrollment/confirm", {
    preHandler: authenticate,
    config: { rateLimit: { max: 10, timeWindow: "5 minutes" } },
  }, async (request) => {
    const { code } = confirmationSchema.parse(request.body);
    return mfaService.confirmEnrollment(request.auth!.accountId, request.auth!.sessionId, code);
  });

  app.delete("/auth/mfa/enrollment", {
    preHandler: authenticate,
    config: { rateLimit: { max: 5, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    const body = disableSchema.parse(request.body);
    await mfaService.disable(request.auth!.accountId, body.currentPassword, body.code);
    return reply.status(204).send();
  });
}
