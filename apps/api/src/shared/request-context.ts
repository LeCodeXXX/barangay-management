import { AsyncLocalStorage } from "node:async_hooks";
import type { ScopeType } from "@prisma/client";

export interface RequestAuthorizationSnapshot {
  assignmentIds: string[];
  roleCodes: string[];
  positionCodes: string[];
  permissionCode: string;
  scopeType: ScopeType;
  scopeValue: string;
}

export interface RequestContext {
  ipAddress?: string;
  userAgent?: string;
  actorAccountId?: string;
  actorPersonId?: string;
  authorization?: RequestAuthorizationSnapshot;
}

const requestContextStorage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestContext(context: RequestContext, callback: () => void): void {
  requestContextStorage.run(context, callback);
}

export function setAuthenticatedActor(accountId: string, personId: string): void {
  const context = requestContextStorage.getStore();
  if (!context) return;
  context.actorAccountId = accountId;
  context.actorPersonId = personId;
}

export function setRequestAuthorization(snapshot: RequestAuthorizationSnapshot): void {
  const context = requestContextStorage.getStore();
  if (context) context.authorization = snapshot;
}

export function getRequestContext(): RequestContext | undefined {
  return requestContextStorage.getStore();
}
