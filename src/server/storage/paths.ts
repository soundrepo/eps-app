import "server-only";
import path from "node:path";
import { env } from "../env";

export class PathOutsideDataDirError extends Error {
  constructor(key: string) {
    super(`Storage key resolves outside DATA_DIR: ${JSON.stringify(key)}`);
    this.name = "PathOutsideDataDirError";
  }
}

/**
 * Resolve a relative storage key (e.g. "sources/<id>.pdf") inside `dataDir`.
 * Rejects absolute paths, drive letters, NUL bytes and any `..` escape. The database stores only
 * these relative keys — never absolute paths.
 */
export function resolveInside(dataDir: string, key: string): string {
  if (!key || key.includes("\0") || path.isAbsolute(key) || /^[a-zA-Z]:/.test(key)) {
    throw new PathOutsideDataDirError(key);
  }
  const root = path.resolve(dataDir);
  const resolved = path.resolve(root, key);
  const relative = path.relative(root, resolved);
  if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new PathOutsideDataDirError(key);
  }
  return resolved;
}

/** Resolve a storage key inside the configured DATA_DIR. */
export function dataPath(key: string): string {
  return resolveInside(env().dataDir, key);
}

/** Known folders that sync files in the background; SQLite databases can be corrupted there. */
const SYNCED_FOLDER_PATTERN = /[\\/](OneDrive( - [^\\/]+)?|Dropbox|Google Drive|iCloudDrive|iCloud Drive)([\\/]|$)/i;

export function isInSyncedFolder(absolutePath: string): boolean {
  return SYNCED_FOLDER_PATTERN.test(absolutePath);
}
