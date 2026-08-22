import { randomBytes, randomUUID } from "node:crypto";

export function createOpaqueToken(): string {
  return `${randomUUID()}.${randomBytes(32).toString("base64url")}`;
}

export function createReferenceNumber(prefix: string, date = new Date()): string {
  const year = date.getUTCFullYear();
  return `${prefix}-${year}-${randomBytes(5).toString("hex").toUpperCase()}`;
}
