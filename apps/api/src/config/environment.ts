import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  PEOPLE_DATA_ENCRYPTION_KEY: z.string().min(32).optional(),
  MFA_SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  ACCESS_LIFECYCLE_SWEEP_SECONDS: z.coerce.number().int().min(0).max(3600).default(60),
  COOKIE_SECURE: z.stringbool().default(false),
  R2_ENDPOINT: z.string().url().optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET: z.string().min(1).optional(),
  R2_MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10_485_760),
}).superRefine((config, context) => {
  if (config.NODE_ENV === "production" && !config.MFA_ENCRYPTION_KEY) {
    context.addIssue({
      code: "custom",
      path: ["MFA_ENCRYPTION_KEY"],
      message: "A separate MFA encryption key is required in production.",
    });
  }
  if (config.NODE_ENV === "production" && !config.PEOPLE_DATA_ENCRYPTION_KEY) {
    context.addIssue({
      code: "custom",
      path: ["PEOPLE_DATA_ENCRYPTION_KEY"],
      message: "A separate people-data encryption key is required in production.",
    });
  }
}).transform((config) => ({
  ...config,
  MFA_ENCRYPTION_KEY: config.MFA_ENCRYPTION_KEY ?? config.JWT_ACCESS_SECRET,
  PEOPLE_DATA_ENCRYPTION_KEY: config.PEOPLE_DATA_ENCRYPTION_KEY ?? config.MFA_ENCRYPTION_KEY ?? config.JWT_ACCESS_SECRET,
}));

export type AppConfig = z.infer<typeof environmentSchema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  return environmentSchema.parse(source);
}
