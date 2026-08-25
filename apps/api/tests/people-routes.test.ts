import assert from "node:assert/strict";
import test from "node:test";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../src/config/environment.js";
import type { R2Storage } from "../src/infrastructure/storage/r2-storage.js";
import type { AuthorizationService } from "../src/modules/access-control/authorization.service.js";
import { PERMISSIONS } from "../src/modules/access-control/permissions.js";
import type { IdentityService } from "../src/modules/identity/identity.service.js";
import { registerPeopleRoutes } from "../src/modules/people/people.routes.js";
import type { PeopleService } from "../src/modules/people/people.service.js";

type PersonHandler = (request: {
  params: { id: string };
  auth: { accountId: string; mfaVerified: boolean };
}) => Promise<unknown>;

test("person details evaluates sensitive access using the session MFA status", async () => {
  const handlers = new Map<string, unknown>();
  const app = {
    get: (url: string, _options: unknown, handler: unknown) => { handlers.set(`GET ${url}`, handler); },
    post: () => undefined,
    patch: () => undefined,
  } as unknown as FastifyInstance;
  let evaluationArguments: unknown[] | undefined;
  let sensitiveProjection: boolean | undefined;
  let mfaRequired = false;
  const authorization = {
    evaluate: async (...args: unknown[]) => {
      evaluationArguments = args;
      return { allowed: !mfaRequired, assignmentIds: [], roleCodes: [], positionCodes: [], mfaRequired };
    },
  } as unknown as AuthorizationService;
  const people = {
    getPerson: async (_personId: string, includeSensitive: boolean) => {
      sensitiveProjection = includeSensitive;
      return { id: "3dde397a-402b-4cad-9324-9e47950727fe" };
    },
  } as unknown as PeopleService;

  await registerPeopleRoutes(
    app,
    people,
    {} as IdentityService,
    authorization,
    {} as R2Storage,
    {} as AppConfig,
  );

  const handler = handlers.get("GET /people/:id") as PersonHandler;
  await handler({
    params: { id: "3dde397a-402b-4cad-9324-9e47950727fe" },
    auth: { accountId: "6ef10537-49c7-4767-b30a-02b609b14cfd", mfaVerified: true },
  });

  assert.deepEqual(evaluationArguments, [
    "6ef10537-49c7-4767-b30a-02b609b14cfd",
    PERMISSIONS.PEOPLE_VIEW_SENSITIVE,
    { type: "BARANGAY", value: "CURRENT" },
    true,
  ]);
  assert.equal(sensitiveProjection, true);

  mfaRequired = true;
  await assert.rejects(
    () => handler({
      params: { id: "3dde397a-402b-4cad-9324-9e47950727fe" },
      auth: { accountId: "6ef10537-49c7-4767-b30a-02b609b14cfd", mfaVerified: false },
    }),
    (error: unknown) => Boolean(error && typeof error === "object" && "code" in error && error.code === "MFA_REQUIRED"),
  );
});
