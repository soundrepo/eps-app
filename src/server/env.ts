import "server-only";
import path from "node:path";
import { z } from "zod";

const envSchema = z.object({
  DATA_DIR: z.string().trim().min(1).default("./data"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export interface AppEnv {
  /** Absolute, resolved data directory. Never send this to the browser. */
  dataDir: string;
  /** The DATA_DIR value as configured (may be relative). */
  dataDirSetting: string;
  logLevel: z.infer<typeof envSchema>["LOG_LEVEL"];
}

/** Parse and validate environment variables. Throws a readable error on invalid config. */
export function parseEnv(source: Record<string, string | undefined> = process.env, cwd = process.cwd()): AppEnv {
  const result = envSchema.safeParse({
    DATA_DIR: source.DATA_DIR || undefined,
    LOG_LEVEL: source.LOG_LEVEL || undefined,
  });
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration — ${issues}. See .env.example.`);
  }
  return {
    dataDir: path.resolve(cwd, result.data.DATA_DIR),
    dataDirSetting: result.data.DATA_DIR,
    logLevel: result.data.LOG_LEVEL,
  };
}

let cached: AppEnv | undefined;

export function env(): AppEnv {
  cached ??= parseEnv();
  return cached;
}
