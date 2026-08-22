import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/environment.js";
import { AuthenticationError } from "../../shared/errors/application-error.js";
import { requireAuthentication } from "../../shared/middleware/authentication.js";
import { IdentityService } from "./identity.service.js";

const loginSchema = z.object({
  identifier: z.string().min(3).max(320),
  password: z.string().min(8).max(200),
  mfaCode: z.string().min(6).max(32).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(200),
  newPassword: z.string().min(12).max(200),
});

const REFRESH_COOKIE = "barangay_refresh";

export async function registerIdentityRoutes(
  app: FastifyInstance,
  identityService: IdentityService,
  config: AppConfig,
): Promise<void> {
  const authenticate = requireAuthentication(identityService);

  app.post("/auth/login", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const session = await identityService.login(body.identifier, body.password, body.mfaCode, requestMetadata(request));
    reply.setCookie(REFRESH_COOKIE, session.refreshToken, refreshCookieOptions(config));
    return {
      accessToken: createAccessToken(app, session, config),
      expiresIn: config.ACCESS_TOKEN_TTL,
      mustChangePassword: session.mustChangePassword,
      mfaVerified: Boolean(session.mfaVerifiedAt),
    };
  });

  app.post("/auth/refresh", async (request, reply) => {
    const refreshToken = request.cookies[REFRESH_COOKIE];
    if (!refreshToken) {
      throw new AuthenticationError("A refresh cookie is required.");
    }
    const session = await identityService.refresh(refreshToken, requestMetadata(request));
    reply.setCookie(REFRESH_COOKIE, session.refreshToken, refreshCookieOptions(config));
    return {
      accessToken: createAccessToken(app, session, config),
      expiresIn: config.ACCESS_TOKEN_TTL,
      mfaVerified: Boolean(session.mfaVerifiedAt),
    };
  });

  app.post("/auth/logout", async (request, reply) => {
    await identityService.logout(request.cookies[REFRESH_COOKIE]);
    reply.clearCookie(REFRESH_COOKIE, { path: "/auth" });
    return reply.status(204).send();
  });

  app.post("/auth/change-password", { preHandler: authenticate }, async (request, reply) => {
    const body = changePasswordSchema.parse(request.body);
    await identityService.changePassword(request.auth!.accountId, body.currentPassword, body.newPassword);
    reply.clearCookie(REFRESH_COOKIE, { path: "/auth" });
    return reply.status(204).send();
  });
}

function createAccessToken(
  app: FastifyInstance,
  session: { accountId: string; sessionId: string; securityVersion: number },
  config: AppConfig,
): string {
  return app.jwt.sign(
    { sub: session.accountId, sid: session.sessionId, sv: session.securityVersion },
    { expiresIn: config.ACCESS_TOKEN_TTL },
  );
}

function refreshCookieOptions(config: AppConfig) {
  return {
    httpOnly: true,
    secure: config.COOKIE_SECURE,
    sameSite: "strict" as const,
    path: "/auth",
    maxAge: config.REFRESH_TOKEN_TTL_DAYS * 86_400,
  };
}

function requestMetadata(request: { ip: string; headers: Record<string, string | string[] | undefined> }) {
  const userAgent = request.headers["user-agent"];
  return {
    ipAddress: request.ip,
    ...(typeof userAgent === "string" ? { userAgent } : {}),
  };
}
