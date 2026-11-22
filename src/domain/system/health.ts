/**
 * System health report shared by the server service and the UI. It is browser-safe by design:
 * only booleans, versions and counts — no absolute paths, file names or secrets.
 */
export interface HealthReport {
  ok: boolean;
  checkedAt: number;
  database: {
    ok: boolean;
    sqliteVersion: string | null;
    walMode: boolean;
    foreignKeys: boolean;
    fts5: boolean;
    migrationsApplied: number;
    /** Stable error code, never a raw message (which could contain paths). */
    error: "database_unavailable" | null;
  };
  storage: {
    ok: boolean;
    writable: boolean;
    inSyncedFolder: boolean;
  };
}
