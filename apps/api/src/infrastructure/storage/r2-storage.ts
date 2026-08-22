import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { AppConfig } from "../../config/environment.js";
import { ApplicationError } from "../../shared/errors/application-error.js";

export class R2Storage {
  private readonly client: S3Client | null;
  private readonly bucket: string | undefined;

  constructor(config: AppConfig) {
    this.bucket = config.R2_BUCKET;
    this.client = config.R2_ENDPOINT && config.R2_ACCESS_KEY_ID && config.R2_SECRET_ACCESS_KEY
      ? new S3Client({
          region: "auto",
          endpoint: config.R2_ENDPOINT,
          credentials: {
            accessKeyId: config.R2_ACCESS_KEY_ID,
            secretAccessKey: config.R2_SECRET_ACCESS_KEY,
          },
        })
      : null;
  }

  async upload(key: string, body: Buffer, contentType: string): Promise<void> {
    const { client, bucket } = this.requireConfiguration();
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
  }

  async delete(key: string): Promise<void> {
    const { client, bucket } = this.requireConfiguration();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  private requireConfiguration(): { client: S3Client; bucket: string } {
    if (!this.client || !this.bucket) {
      throw new ApplicationError("File storage is not configured.", 503, "STORAGE_UNAVAILABLE");
    }
    return { client: this.client, bucket: this.bucket };
  }
}
