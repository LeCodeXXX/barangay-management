import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import type { PrismaClient } from "@prisma/client";
import Fastify from "fastify";
import type { AppConfig } from "./config/environment.js";
import { loadConfig } from "./config/environment.js";
import { createPrismaClient } from "./infrastructure/database/prisma.js";
import { R2Storage } from "./infrastructure/storage/r2-storage.js";
import { AccessControlRepository } from "./modules/access-control/access-control.repository.js";
import { registerAccessControlRoutes } from "./modules/access-control/access-control.routes.js";
import { AccessControlService } from "./modules/access-control/access-control.service.js";
import { AuthorizationRepository } from "./modules/access-control/authorization.repository.js";
import { AuthorizationService } from "./modules/access-control/authorization.service.js";
import { AuditService } from "./modules/audit/audit.service.js";
import { registerAuditRoutes } from "./modules/audit/audit.routes.js";
import { IdentityRepository } from "./modules/identity/identity.repository.js";
import { registerIdentityVerificationRoutes } from "./modules/identity/identity-verification.routes.js";
import { IdentityVerificationService } from "./modules/identity/identity-verification.service.js";
import { registerIdentityRoutes } from "./modules/identity/identity.routes.js";
import { IdentityService } from "./modules/identity/identity.service.js";
import { registerStaffAccountRoutes } from "./modules/identity/staff-account.routes.js";
import { StaffAccountService } from "./modules/identity/staff-account.service.js";
import { PeopleRepository } from "./modules/people/people.repository.js";
import { registerPeopleRoutes } from "./modules/people/people.routes.js";
import { PeopleService } from "./modules/people/people.service.js";
import { registerErrorHandler } from "./shared/errors/error-handler.js";
import "./shared/types/auth.js";

export interface BuildAppOptions {
  config?: AppConfig;
  prisma?: PrismaClient;
}

export async function buildApp(options: BuildAppOptions = {}) {
  const config = options.config ?? loadConfig();
  const prisma = options.prisma ?? createPrismaClient(config.DATABASE_URL);
  const ownsPrisma = !options.prisma;
  const app = Fastify({
    logger: {
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers.cookie",
          "res.headers.set-cookie",
          "password",
          "currentPassword",
          "newPassword",
          "refreshToken",
        ],
        censor: "[REDACTED]",
      },
    },
  });

  app.decorateRequest("auth", null);
  await app.register(cookie);
  await app.register(jwt, { secret: config.JWT_ACCESS_SECRET });
  await app.register(rateLimit, { global: false });
  await app.register(multipart, {
    limits: { fileSize: config.R2_MAX_UPLOAD_BYTES, files: 1, fields: 10 },
  });

  const auditService = new AuditService(prisma);
  const identityService = new IdentityService(new IdentityRepository(prisma), config);
  const authorizationService = new AuthorizationService(new AuthorizationRepository(prisma));
  const accessControlService = new AccessControlService(new AccessControlRepository(prisma), auditService);
  const peopleService = new PeopleService(new PeopleRepository(prisma), auditService);
  const staffAccountService = new StaffAccountService(prisma, auditService);
  const identityVerificationService = new IdentityVerificationService(prisma, auditService);
  const storage = new R2Storage(config);

  registerErrorHandler(app);
  app.get("/health", async () => ({ status: "ok" }));
  await registerIdentityRoutes(app, identityService, config);
  await registerIdentityVerificationRoutes(app, identityVerificationService, identityService, authorizationService);
  await registerStaffAccountRoutes(app, staffAccountService, identityService, authorizationService);
  await registerPeopleRoutes(app, peopleService, identityService, authorizationService, storage, config);
  await registerAccessControlRoutes(app, accessControlService, identityService, authorizationService);
  await registerAuditRoutes(app, prisma, identityService, authorizationService);

  if (ownsPrisma) {
    app.addHook("onClose", async () => prisma.$disconnect());
  }
  return app;
}
