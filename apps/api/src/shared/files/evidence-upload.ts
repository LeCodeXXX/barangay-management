import { createHash, randomUUID } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { AppConfig } from "../../config/environment.js";
import type { R2Storage } from "../../infrastructure/storage/r2-storage.js";
import { ApplicationError } from "../errors/application-error.js";

const allowedEvidenceMimeTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

export interface UploadedEvidenceFile {
  fields: Record<string, unknown>;
  storageObjectKey: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
}

export async function uploadEvidenceFile(
  request: FastifyRequest,
  storage: R2Storage,
  config: AppConfig,
  objectKeyPrefix: string,
): Promise<UploadedEvidenceFile> {
  const file = await request.file({ limits: { fileSize: config.R2_MAX_UPLOAD_BYTES, files: 1 } });
  if (!file || !allowedEvidenceMimeTypes.has(file.mimetype)) {
    throw new ApplicationError("Evidence must be a PDF, JPEG, or PNG file.", 400, "INVALID_EVIDENCE_FILE");
  }
  const body = await file.toBuffer();
  if (body.length > config.R2_MAX_UPLOAD_BYTES) {
    throw new ApplicationError("The evidence file is too large.", 413, "EVIDENCE_FILE_TOO_LARGE");
  }
  const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/gu, "_");
  const storageObjectKey = `${objectKeyPrefix}/${randomUUID()}-${safeName}`;
  await storage.upload(storageObjectKey, body, file.mimetype);
  return {
    fields: Object.fromEntries(
      Object.entries(file.fields).map(([key, value]) => [key, value && "value" in value ? value.value : undefined]),
    ),
    storageObjectKey,
    originalFileName: file.filename,
    mimeType: file.mimetype,
    fileSize: body.length,
    checksum: createHash("sha256").update(body).digest("hex"),
  };
}
