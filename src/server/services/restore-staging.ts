import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { resolveInside } from "../storage/paths";

/**
 * A checked backup waits in data/tmp between "check" and "apply", identified by a random token,
 * so the learner confirms exactly the file that was validated. Tokens expire after 30 minutes.
 */
const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const STAGING_TTL_MS = 30 * 60 * 1000;

const stagedPath = (dataDir: string, token: string) => resolveInside(dataDir, path.join("tmp", `restore-${token}.json`));

export function stageBackup(dataDir: string, raw: string): string {
  const token = randomUUID();
  const file = stagedPath(dataDir, token);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, raw, "utf8");
  return token;
}

export type StagedRead = { ok: true; raw: string } | { ok: false; reason: "invalid_token" | "expired" };

export function readStagedBackup(dataDir: string, token: string, now: number): StagedRead {
  if (!TOKEN.test(token)) return { ok: false, reason: "invalid_token" };
  const file = stagedPath(dataDir, token);
  if (!fs.existsSync(file)) return { ok: false, reason: "expired" };
  if (now - fs.statSync(file).mtimeMs > STAGING_TTL_MS) {
    fs.rmSync(file, { force: true });
    return { ok: false, reason: "expired" };
  }
  return { ok: true, raw: fs.readFileSync(file, "utf8") };
}

export function discardStagedBackup(dataDir: string, token: string): void {
  if (TOKEN.test(token)) fs.rmSync(stagedPath(dataDir, token), { force: true });
}
