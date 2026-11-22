import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeTempDir } from "../helpers/temp-dir";

/**
 * Real SQLite (better-sqlite3) against a temporary DATA_DIR, with the committed migrations.
 * Modules are re-imported per test so env() picks up the stubbed DATA_DIR.
 */
let tmp: ReturnType<typeof makeTempDir>;

beforeEach(() => {
  tmp = makeTempDir();
  vi.stubEnv("DATA_DIR", tmp.dir);
  vi.resetModules();
});

afterEach(() => {
  // Close the shared connection first: Windows cannot delete an open SQLite file.
  const g = globalThis as { __epsDb?: { sqlite: { open: boolean; close(): void } } };
  if (g.__epsDb?.sqlite.open) g.__epsDb.sqlite.close();
  delete g.__epsDb;
  tmp.cleanup();
});

describe("openDatabase", () => {
  it("creates the database under DATA_DIR/db and applies migrations", async () => {
    const { openDatabase, DB_RELATIVE_PATH } = await import("@/server/db/client");
    const handle = openDatabase({ dataDir: tmp.dir });
    try {
      expect(handle.file).toBe(path.join(tmp.dir, DB_RELATIVE_PATH));
      expect(fs.existsSync(handle.file)).toBe(true);
      const tables = handle.sqlite
        .prepare("select name from sqlite_master where type = 'table' order by name")
        .all() as { name: string }[];
      expect(tables.map((t) => t.name)).toEqual(expect.arrayContaining(["app_meta", "__drizzle_migrations"]));
      expect(String(handle.sqlite.pragma("journal_mode", { simple: true }))).toBe("wal");
      expect(handle.sqlite.pragma("foreign_keys", { simple: true })).toBe(1);
    } finally {
      handle.sqlite.close();
    }
  });

  it("is idempotent: reopening does not re-run migrations", async () => {
    const { openDatabase } = await import("@/server/db/client");
    const count = () => {
      const h = openDatabase({ dataDir: tmp.dir });
      const n = (h.sqlite.prepare("select count(*) as n from __drizzle_migrations").get() as { n: number }).n;
      h.sqlite.close();
      return n;
    };
    const first = count();
    expect(first).toBeGreaterThan(0);
    expect(count()).toBe(first);
  });

  it("persists data across connections (survives an app restart)", async () => {
    const { openDatabase } = await import("@/server/db/client");
    const { appMeta } = await import("@/server/db/schema");
    const a = openDatabase({ dataDir: tmp.dir });
    a.db.insert(appMeta).values({ key: "probe", value: "नमस्ते 안녕하세요", updatedAt: 1 }).run();
    a.sqlite.close();

    const b = openDatabase({ dataDir: tmp.dir });
    const row = b.sqlite.prepare("select value from app_meta where key = 'probe'").get() as { value: string };
    b.sqlite.close();
    expect(row.value).toBe("नमस्ते 안녕하세요");
  });

  it("supports FTS5 trigram search for Korean phrases", async () => {
    const { openDatabase } = await import("@/server/db/client");
    const h = openDatabase({ dataDir: tmp.dir });
    try {
      h.sqlite.exec(`create virtual table t using fts5(x, tokenize = 'trigram')`);
      h.sqlite.prepare("insert into t values (?)").run("저는 네팔 사람입니다");
      const hits = h.sqlite.prepare("select x from t where t match ?").all('"네팔 사람"');
      expect(hits).toHaveLength(1);
    } finally {
      h.sqlite.close();
    }
  });
});

describe("system health", () => {
  it("reports a healthy database and writable storage without leaking paths", async () => {
    const { getSystemHealth } = await import("@/server/services/health");
    const { fixedClock } = await import("@/server/clock");
    const report = getSystemHealth(fixedClock(Date.UTC(2026, 10, 22, 6)));

    expect(report.ok).toBe(true);
    expect(report.checkedAt).toBe(Date.UTC(2026, 10, 22, 6));
    expect(report.database).toMatchObject({ ok: true, walMode: true, foreignKeys: true, fts5: true, error: null });
    expect(report.database.migrationsApplied).toBeGreaterThan(0);
    expect(report.storage).toEqual({ ok: true, writable: true, inSyncedFolder: false });

    const json = JSON.stringify(report);
    expect(json).not.toContain(tmp.dir);
    expect(json).not.toMatch(/[A-Za-z]:\\\\|\/tmp\/|app\.sqlite/);
  });

  it("records the health check in app_meta", async () => {
    const { getSystemHealth } = await import("@/server/services/health");
    const { getDb } = await import("@/server/db/client");
    const { fixedClock } = await import("@/server/clock");
    getSystemHealth(fixedClock(123_456));
    const row = getDb().sqlite.prepare("select value from app_meta where key = 'last_health_check_at'").get() as {
      value: string;
    };
    expect(row.value).toBe("123456");
  });
});
