import fs from "node:fs";
import path from "node:path";
import { unzipSync, zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { learnerProfiles, studySessions, vocabularyEntries } from "@/server/db/schema";
import { isSameOrigin } from "@/server/http/same-origin";
import { countByOrigin } from "@/server/repositories/content";
import { META, getMeta } from "@/server/repositories/meta";
import { getOrCreateActiveProfile, updateProfile } from "@/server/repositories/profile";
import {
  BACKUP_TABLES,
  RestoreError,
  createFullBackup,
  exportJsonBackup,
  parseBackup,
  recordBackup,
  restoreBackup,
  snapshotDatabase,
  type BackupDocument,
} from "@/server/services/backup";
import { FullRestoreError, applyFullBackup, extractFullBackup, isAllowedEntry } from "@/server/services/full-restore";
import { STAGING_TTL_MS, readStagedBackup, stageBackup } from "@/server/services/restore-staging";
import { ensureBaseData, removeDemoContent } from "@/server/services/seed";
import { openDatabase } from "@/server/db/client";
import { makeTestDb } from "../helpers/test-db";

const clock = fixedClock(Date.UTC(2026, 10, 22, 6));
let t: ReturnType<typeof makeTestDb>;

beforeEach(() => {
  t = makeTestDb();
  ensureBaseData(t.db, clock);
});
afterEach(() => t.close());

/** Export without timestamps that legitimately differ between exports. */
function comparable(doc: BackupDocument) {
  const tables = structuredClone(doc.tables);
  tables.app_meta = tables.app_meta.filter((r) => !["last_restore_at", "last_backup_at"].includes(String(r.key)));
  return tables;
}

function addLearnerActivity() {
  const p = getOrCreateActiveProfile(t.db, clock);
  updateProfile(t.db, p.id, { displayName: "बिना", examDate: "2027-01-03" }, clock);
  t.db.insert(studySessions).values({ id: "s1", profileId: p.id, activity: "lesson", startedAt: 1, activeMs: 600_000, localDate: "2026-11-22" }).run();
}

describe("JSON backup", () => {
  it("exports every table with a versioned envelope", () => {
    const doc = exportJsonBackup(t, clock);
    expect(doc).toMatchObject({ format: "eps-topik-nepali-backup", version: 1, migrations: 4 });
    expect(Object.keys(doc.tables)).toEqual([...BACKUP_TABLES]);
    expect(doc.tables.vocabulary_entries).toHaveLength(22);
    expect(doc.tables.app_meta.some((r) => r.key === "last_health_check_at")).toBe(false);
    expect(() => parseBackup(JSON.stringify(doc))).not.toThrow();
  });

  it("round-trips: export → change everything → restore gives identical data", () => {
    addLearnerActivity();
    const before = exportJsonBackup(t, clock);

    removeDemoContent(t.db, clock);
    t.db.delete(studySessions).run();
    t.db.update(learnerProfiles).set({ displayName: "अरू" }).run();

    const summary = restoreBackup(t, parseBackup(JSON.stringify(before)), { dryRun: false, clock });
    expect(summary.totalRows).toBeGreaterThan(50);
    expect(comparable(exportJsonBackup(t, clock))).toEqual(comparable(before));
    expect(countByOrigin(t.db, "demo").vocabulary).toBe(22);
    // Full-text index rebuilt through the triggers.
    expect(t.sqlite.prepare("select rowid from vocabulary_fts where vocabulary_fts match ?").all('"안전모"')).toHaveLength(1);
  });

  it("restoring an older backup keeps the record of the newer backup made on this device", () => {
    const doc = exportJsonBackup(t, clock); // taken before any backup was recorded
    const later = fixedClock(clock.now() + 60_000);
    recordBackup(t, later);
    restoreBackup(t, parseBackup(JSON.stringify(doc)), { dryRun: false, clock: later });
    expect(getMeta(t.db, META.lastBackupAt)).toBe(String(later.now()));
    expect(getMeta(t.db, META.lastRestoreAt)).toBe(String(later.now()));
  });

  it("restores a backup made before a table existed (that table is left empty)", () => {
    addLearnerActivity();
    const doc = exportJsonBackup(t, clock);
    // A backup from the previous app version: 3 migrations, no client_events table.
    const older = { ...doc, migrations: 3, tables: Object.fromEntries(Object.entries(doc.tables).filter(([name]) => name !== "client_events")) };
    const summary = restoreBackup(t, parseBackup(JSON.stringify(older)), { dryRun: false, clock });
    expect(summary.tables.client_events).toBe(0);
    expect(countByOrigin(t.db, "demo").vocabulary).toBe(22);
    expect(t.db.select().from(studySessions).all()).toHaveLength(1);
  });

  it("a dry run validates everything and changes nothing", () => {
    const doc = exportJsonBackup(t, clock);
    removeDemoContent(t.db, clock);
    const summary = restoreBackup(t, doc, { dryRun: true, clock });
    expect(summary.tables.vocabulary_entries).toBe(22);
    expect(countByOrigin(t.db, "demo").vocabulary).toBe(0);
  });

  describe("rejects bad backups without touching data", () => {
    const expectRejected = (mutate: (doc: BackupDocument) => void, code: "invalid" | "too_new" = "invalid") => {
      const doc = exportJsonBackup(t, clock);
      mutate(doc);
      const before = exportJsonBackup(t, clock);
      expect(() => restoreBackup(t, doc, { dryRun: false, clock })).toThrow(RestoreError);
      try {
        restoreBackup(t, doc, { dryRun: true, clock });
      } catch (err) {
        expect((err as RestoreError).code).toBe(code);
      }
      expect(comparable(exportJsonBackup(t, clock))).toEqual(comparable(before));
    };

    it("not JSON / not this app's format", () => {
      expect(() => parseBackup("{oops")).toThrow(RestoreError);
      expect(() => parseBackup(JSON.stringify({ format: "other", version: 1 }))).toThrow(RestoreError);
    });

    it("unknown table", () => expectRejected((d) => (d.tables.evil = [{ a: 1 }])));
    it("unknown column", () => expectRejected((d) => (d.tables.vocabulary_entries[0].sneaky = "x")));
    it("broken reference", () => expectRejected((d) => (d.tables.dialogue_lines[0].dialogue_id = "nope")));
    it("constraint violation", () => expectRejected((d) => (d.tables.questions[0].correct_option = 9)));
    it("newer app version", () => expectRejected((d) => (d.migrations = 99), "too_new"));
  });
});

describe("restore staging", () => {
  it("stages a checked file under a random token that expires", () => {
    const token = stageBackup(t.dir, "{}");
    expect(readStagedBackup(t.dir, token, Date.now())).toEqual({ ok: true, raw: "{}" });
    expect(readStagedBackup(t.dir, "../../etc/passwd", Date.now())).toEqual({ ok: false, reason: "invalid_token" });
    expect(readStagedBackup(t.dir, token, Date.now() + STAGING_TTL_MS + 60_000)).toEqual({ ok: false, reason: "expired" });
  });
});

describe("full ZIP backup", () => {
  it("contains a database snapshot, data files and a checksum manifest", async () => {
    fs.mkdirSync(path.join(t.dir, "sources"), { recursive: true });
    fs.writeFileSync(path.join(t.dir, "sources", "book.pdf"), "%PDF-1.6 fake");
    const result = await createFullBackup(t, t.dir, clock);
    expect(result.fileName).toMatch(/^eps-backup-\d{8}-\d{6}\.zip$/);

    const entries = unzipSync(fs.readFileSync(path.join(t.dir, "backups", result.fileName)));
    expect(Object.keys(entries).sort()).toEqual(["db/app.sqlite", "files/sources/book.pdf", "manifest.json"]);
    const manifest = JSON.parse(new TextDecoder().decode(entries["manifest.json"]));
    expect(manifest.files.map((f: { path: string }) => f.path)).toEqual(["db/app.sqlite", "files/sources/book.pdf"]);
  });

  it("restores database and files, keeping the previous ones aside", async () => {
    addLearnerActivity();
    fs.mkdirSync(path.join(t.dir, "sources"), { recursive: true });
    fs.writeFileSync(path.join(t.dir, "sources", "book.pdf"), "%PDF original");
    const { fileName } = await createFullBackup(t, t.dir, clock);
    const zipPath = path.join(t.dir, "backups", fileName);

    // Change everything after the backup.
    removeDemoContent(t.db, clock);
    fs.writeFileSync(path.join(t.dir, "sources", "book.pdf"), "%PDF changed");
    t.sqlite.close();

    const extracted = await extractFullBackup(zipPath, t.dir, clock);
    const { safetyDir } = await applyFullBackup(extracted, t.dir, clock);

    const reopened = openDatabase({ dataDir: t.dir });
    try {
      expect(reopened.db.select().from(vocabularyEntries).all()).toHaveLength(22);
      expect(reopened.db.select().from(learnerProfiles).get()?.displayName).toBe("बिना");
    } finally {
      reopened.sqlite.close();
    }
    expect(fs.readFileSync(path.join(t.dir, "sources", "book.pdf"), "utf8")).toBe("%PDF original");
    expect(fs.readFileSync(path.join(safetyDir, "sources", "book.pdf"), "utf8")).toBe("%PDF changed");
    expect(fs.existsSync(path.join(safetyDir, "app.sqlite"))).toBe(true);
  });

  it("rejects tampered files and unexpected entries", async () => {
    const { fileName } = await createFullBackup(t, t.dir, clock);
    const entries = unzipSync(fs.readFileSync(path.join(t.dir, "backups", fileName)));

    const tampered = path.join(t.dir, "tampered.zip");
    fs.writeFileSync(tampered, zipSync({ ...entries, "db/app.sqlite": new Uint8Array([1, 2, 3]) }));
    await expect(extractFullBackup(tampered, t.dir, clock)).rejects.toThrow(FullRestoreError);

    const evil = path.join(t.dir, "evil.zip");
    fs.writeFileSync(evil, zipSync({ ...entries, "files/../../escape.txt": new Uint8Array([1]) }));
    await expect(extractFullBackup(evil, t.dir, clock)).rejects.toThrow(/unexpected entry/);
  });

  it("allows only known entry names", () => {
    expect(isAllowedEntry("db/app.sqlite")).toBe(true);
    expect(isAllowedEntry("files/media/audio/a.mp3")).toBe(true);
    expect(isAllowedEntry("files/../db.sqlite")).toBe(false);
    expect(isAllowedEntry("files\\sources\\x.pdf")).toBe(false);
    expect(isAllowedEntry("other/thing")).toBe(false);
  });

  it("takes a consistent snapshot while the database is open", async () => {
    const file = await snapshotDatabase(t, t.dir, "manual", clock);
    expect(fs.statSync(file).size).toBeGreaterThan(0);
  });
});

describe("same-origin guard for mutating routes", () => {
  const req = (headers: Record<string, string>) => new Request("http://127.0.0.1:3000/api/x", { method: "POST", headers });

  it("accepts same-origin requests", () => {
    expect(isSameOrigin(req({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isSameOrigin(req({ origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" }))).toBe(true);
  });

  it("rejects cross-site and unsigned requests", () => {
    expect(isSameOrigin(req({ "sec-fetch-site": "cross-site", origin: "https://evil.example", host: "127.0.0.1:3000" }))).toBe(false);
    expect(isSameOrigin(req({ origin: "https://evil.example", host: "127.0.0.1:3000" }))).toBe(false);
    expect(isSameOrigin(req({ host: "127.0.0.1:3000" }))).toBe(false);
  });
});
