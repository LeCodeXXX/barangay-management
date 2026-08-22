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
import { AccessChangeService } from "./modules/access-control/access-change.service.js";
import { AccessChangeReviewService } from "./modules/access-control/access-change-review.service.js";
import { AccessRefinementService } from "./modules/access-control/access-refinement.service.js";
import { registerAccessRefinementRoutes } from "./modules/access-control/access-refinement.routes.js";
import { AccessLifecycleService } from "./modules/access-control/access-lifecycle.service.js";
import { AuthorizationRepository } from "./modules/access-control/authorization.repository.js";
import { AuthorizationService } from "./modules/access-control/authorization.service.js";
import { registerBootstrapGovernanceRoutes } from "./modules/access-control/bootstrap-governance.routes.js";
import { BootstrapGovernanceService } from "./modules/access-control/bootstrap-governance.service.js";
import { AuditService } from "./modules/audit/audit.service.js";
import { registerAuditRoutes } from "./modules/audit/audit.routes.js";
import { IdentityRepository } from "./modules/identity/identity.repository.js";
import { registerIdentityVerificationRoutes } from "./modules/identity/identity-verification.routes.js";
import { IdentityVerificationService } from "./modules/identity/identity-verification.service.js";
import { IdentityEvidenceService } from "./modules/identity/identity-evidence.service.js";
import { registerIdentityEvidenceRoutes } from "./modules/identity/identity-evidence.routes.js";
import { registerIdentityRoutes } from "./modules/identity/identity.routes.js";
import { IdentityService } from "./modules/identity/identity.service.js";
import { MfaService } from "./modules/identity/mfa.service.js";
import { registerMfaRoutes } from "./modules/identity/mfa.routes.js";
import { registerStaffAccountRoutes } from "./modules/identity/staff-account.routes.js";
import { StaffAccountService } from "./modules/identity/staff-account.service.js";
import { AccountAdminService } from "./modules/identity/account-admin.service.js";
import { registerAccountAdminRoutes } from "./modules/identity/account-admin.routes.js";
import { AccountLinkService } from "./modules/identity/account-link.service.js";
import { registerAccountLinkRoutes } from "./modules/identity/account-link.routes.js";
import { PeopleRepository } from "./modules/people/people.repository.js";
import { registerPeopleRoutes } from "./modules/people/people.routes.js";
import { PeopleService } from "./modules/people/people.service.js";
import { ResidentLifecycleService } from "./modules/people/resident-lifecycle.service.js";
import { PersonMergeService } from "./modules/people/person-merge.service.js";
import { registerStaffPeopleLifecycleRoutes } from "./modules/people/staff-people-lifecycle.routes.js";
import { ContactService } from "./modules/people/contact.service.js";
import { registerContactRoutes } from "./modules/people/contact.routes.js";
import { ResidentUpdateService } from "./modules/people/resident-update.service.js";
import { registerResidentUpdateRoutes } from "./modules/people/resident-update.routes.js";
import { ClassificationService } from "./modules/people/classification.service.js";
import { registerClassificationRoutes } from "./modules/people/classification.routes.js";
import { HouseholdLifecycleService } from "./modules/people/household-lifecycle.service.js";
import { registerHouseholdLifecycleRoutes } from "./modules/people/household-lifecycle.routes.js";
import { NonresidentAssessmentService } from "./modules/people/nonresident-assessment.service.js";
import { registerNonresidentAssessmentRoutes } from "./modules/people/nonresident-assessment.routes.js";
import { registerErrorHandler } from "./shared/errors/error-handler.js";
import { runWithRequestContext } from "./shared/request-context.js";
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
  app.addHook("onRequest", (request, _reply, done) => {
    const userAgent = request.headers["user-agent"];
    runWithRequestContext({
      ipAddress: request.ip,
      ...(typeof userAgent === "string" ? { userAgent } : {}),
    }, done);
  });
  await app.register(cookie);
  await app.register(jwt, { secret: config.JWT_ACCESS_SECRET });
  await app.register(rateLimit, { global: false });
  await app.register(multipart, {
    limits: { fileSize: config.R2_MAX_UPLOAD_BYTES, files: 1, fields: 10 },
  });

  const auditService = new AuditService(prisma);
  const mfaService = new MfaService(prisma, auditService, config.MFA_ENCRYPTION_KEY);
  const identityService = new IdentityService(new IdentityRepository(prisma), config, mfaService);
  const authorizationService = new AuthorizationService(new AuthorizationRepository(prisma));
  const accessControlService = new AccessControlService(new AccessControlRepository(prisma), auditService);
  const accessRefinementService = new AccessRefinementService(prisma, auditService);
  const accessChangeService = new AccessChangeService(prisma, auditService, accessRefinementService);
  const accessChangeReviewService = new AccessChangeReviewService(prisma);
  const accessLifecycleService = new AccessLifecycleService(prisma, auditService);
  const bootstrapGovernanceService = new BootstrapGovernanceService(prisma, auditService);
  const peopleService = new PeopleService(new PeopleRepository(prisma), auditService);
  const residentLifecycleService = new ResidentLifecycleService(prisma, auditService);
  const personMergeService = new PersonMergeService(prisma, auditService);
  const staffAccountService = new StaffAccountService(prisma, auditService);
  const accountLinkService = new AccountLinkService(prisma, auditService);
  const identityVerificationService = new IdentityVerificationService(prisma, auditService);
  const storage = new R2Storage(config);
  const identityEvidenceService = new IdentityEvidenceService(prisma, auditService);
  const accountAdminService = new AccountAdminService(prisma, auditService);
  const contactService = new ContactService(prisma, auditService, config.PEOPLE_DATA_ENCRYPTION_KEY);
  const residentUpdateService = new ResidentUpdateService(prisma, auditService);
  const classificationService = new ClassificationService(prisma, auditService);
  const householdLifecycleService = new HouseholdLifecycleService(prisma, auditService);
  const nonresidentAssessmentService = new NonresidentAssessmentService(prisma, auditService);

  registerErrorHandler(app);
  app.get("/health", async () => ({ status: "ok" }));
  await registerIdentityRoutes(app, identityService, config);
  await registerMfaRoutes(app, mfaService, identityService);
  await registerIdentityVerificationRoutes(app, identityVerificationService, identityService, authorizationService);
  await registerIdentityEvidenceRoutes(app, identityEvidenceService, identityService, authorizationService, storage, config);
  await registerStaffAccountRoutes(app, staffAccountService, identityService, authorizationService);
  await registerAccountAdminRoutes(app, accountAdminService, identityService, authorizationService);
  await registerAccountLinkRoutes(app, accountLinkService, identityService, authorizationService);
  await registerPeopleRoutes(app, peopleService, identityService, authorizationService, storage, config);
  await registerContactRoutes(app, contactService, identityService, authorizationService);
  await registerResidentUpdateRoutes(app, residentUpdateService, identityService, authorizationService, storage, config);
  await registerClassificationRoutes(app, classificationService, identityService, authorizationService, storage, config);
  await registerHouseholdLifecycleRoutes(app, householdLifecycleService, identityService, authorizationService);
  await registerNonresidentAssessmentRoutes(app, nonresidentAssessmentService, identityService, authorizationService);
  await registerStaffPeopleLifecycleRoutes(
    app,
    residentLifecycleService,
    personMergeService,
    identityService,
    authorizationService,
  );
  await registerAccessControlRoutes(
    app,
    accessControlService,
    accessChangeService,
    accessChangeReviewService,
    identityService,
    authorizationService,
  );
  await registerAccessRefinementRoutes(app, accessRefinementService, identityService, authorizationService);
  await registerBootstrapGovernanceRoutes(
    app,
    bootstrapGovernanceService,
    identityService,
    authorizationService,
  );
  await registerAuditRoutes(app, prisma, identityService, authorizationService);

  const stopAccessLifecycle = accessLifecycleService.start(
    config.ACCESS_LIFECYCLE_SWEEP_SECONDS,
    (error) => app.log.error({ error }, "Access lifecycle sweep failed"),
  );
  app.addHook("onClose", async () => stopAccessLifecycle());
  const staffDataLifecycleTimer = config.ACCESS_LIFECYCLE_SWEEP_SECONDS > 0
    ? setInterval(() => {
        void Promise.all([classificationService.expireDue(), identityEvidenceService.expireDue()])
          .catch((error: unknown) => app.log.error({ error }, "Staff data lifecycle sweep failed"));
      }, config.ACCESS_LIFECYCLE_SWEEP_SECONDS * 1000)
    : null;
  staffDataLifecycleTimer?.unref();
  app.addHook("onClose", async () => {
    if (staffDataLifecycleTimer) clearInterval(staffDataLifecycleTimer);
  });

  if (ownsPrisma) {
    app.addHook("onClose", async () => prisma.$disconnect());
  }
  return app;
}
