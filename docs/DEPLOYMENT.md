# Deployment guide (optional, later phase)

The app is built to run **on the learner's own computer**: `npm run build && npm run start` binds to
`127.0.0.1`, keeps everything under `DATA_DIR`, and needs no account, cloud service or API key.
This document is the checklist for putting it **online** later. Nothing here is required for local
use, and none of it is switched on today.

> **Before any public deployment, finish the licensing review (§8).** The supplied textbook and
> HRDK audio are licensed to the owner for personal study; publishing their text, page images or
> audio to other people needs written permission from the rights holder.

---

## 1. What changes between local and hosted

| Concern | Local today | Hosted |
|---|---|---|
| Database | SQLite file `DATA_DIR/db/app.sqlite` (WAL, FKs on, FTS5 trigram search) | PostgreSQL 16+ (§2) |
| Files (source PDFs, audio, uploads) | `DATA_DIR/sources`, `DATA_DIR/media`, served only by route handlers | Private object storage (§3) |
| Learners | One local profile, created on first use | Accounts and per-learner data (§4) |
| Network | `127.0.0.1` only (`npm run dev:lan` prints a warning) | HTTPS behind a reverse proxy (§6) |
| Backups | JSON/ZIP export in Settings, `npm run backup:restore` | Managed database backups + per-learner export (§5) |
| Offline | Service worker on `localhost` (§7) | Same worker; needs HTTPS |

The code is already split so these swaps stay contained: pages read only typed view models from
`src/server/views`, mutations go through Server Actions or route handlers that call services in
`src/server/services`, and only `src/server/db` and the repositories touch Drizzle. Client code
cannot import any of it (an ESLint rule enforces the layering).

## 2. PostgreSQL schema port

The schema lives in `src/server/db/schema.ts` (43 tables, Drizzle `sqlite-core`). Port it as a
**new Drizzle schema** (`pg-core`) and a fresh migration history (`drizzle/pg/`), rather than
translating the SQLite migrations one by one.

Type mapping used throughout the schema:

| SQLite (today) | PostgreSQL |
|---|---|
| `text` ids (UUIDv7 strings) | `uuid` (or keep `text`; ids are generated in code) |
| `integer` epoch milliseconds (`*_at`, `due`) | `bigint` (keep ms: the clock, FSRS and tests use ms) |
| `integer` hundredths for marks (2.5 = 250) | `integer` — keep the integer rule; never `real` for marks |
| `integer` 0/1 booleans | `boolean` |
| `text` with `{ mode: "json" }` | `jsonb` |
| `real` (FSRS stability/difficulty) | `double precision` |
| CHECK constraints built from `src/domain/model/enums.ts` | the same CHECKs, or `pgEnum`s fed by the same arrays |
| `local_date` text `YYYY-MM-DD` (Kathmandu) | `date`, or keep text — it is a calendar day, not a timestamp |

Things that need real work, not just a type swap:

- **Full-text search.** `vocabulary_fts` and `source_pages_fts` are FTS5 tables with the trigram
  tokenizer, kept in step by triggers (`drizzle/0002_search_fts.sql`). In PostgreSQL use the
  `pg_trgm` extension with GIN indexes on `vocabulary_entries(hangul, meaning_ne)` and
  `source_pages(normalized_text, manual_text)`, and drop the triggers. Keep the short-query rule:
  queries under 3 characters fall back to `LIKE`/`ILIKE`.
- **Transactions.** better-sqlite3 is synchronous; services call `db.transaction((tx) => …)`
  with synchronous bodies. With `node-postgres` every query is async, so service functions become
  `async` and their callers `await` them. Do this per service, with the existing Vitest suites as
  the safety net (they run against a real database through `tests/helpers/test-db.ts`; add a
  PostgreSQL variant of that helper).
- **Exam engine concurrency.** `src/server/services/exam-engine.ts` relies on SQLite serialising
  writes. On PostgreSQL wrap `saveAnswer`, `finishSection` and `submitAttempt` in transactions
  that lock the attempt row (`SELECT … FOR UPDATE`) so the time-based `seq` and the idempotent
  submit keep their guarantees with several server processes.
- **Once-only keys.** `client_events` (resent review ratings and game results) relies on a primary
  key conflict; use `INSERT … ON CONFLICT DO NOTHING` in the same transaction as the write.
- **Background jobs.** PDF extraction runs in a worker thread inside the app process
  (`src/server/jobs`). Hosted, run it in a separate worker process or queue so a web restart does
  not stop it; jobs already resume from `lastPage`.
- **Migrations on start.** Locally the app migrates on first database access. Hosted, run
  migrations as a release step (`drizzle-kit migrate` against `DATABASE_URL`) before new code
  starts, and keep them backward compatible for one release (add columns before using them).

Moving existing local data across: export a JSON backup (Settings → Backup), then write a one-off
import script that reads the backup's `tables` in `BACKUP_TABLES` order (it is already FK-safe)
and inserts into PostgreSQL, converting 0/1 to booleans and JSON strings to `jsonb`.

## 3. Files and object storage

Source PDFs, imported audio and uploads are read only through route handlers
(`/api/sources/[id]/file`, `/api/media/[id]`) that check the database row first and never expose
a file path. Keep that shape:

- Store objects in a **private** bucket (S3-compatible: AWS S3, Cloudflare R2, MinIO). Keys are the
  existing `storage_key` values; never use the original file name as the key.
- Either stream through the route handler (simplest; keeps the access checks), or have the handler
  return a short-lived signed URL (minutes, single object). Never make the bucket public.
- PDF viewing uses HTTP range requests (`PDFDataRangeTransport` with the stored byte size). Signed
  URLs and the handler must both support `Range`.
- Keep the upload limits and content sniffing (`src/domain/media/audio.ts`, PDF magic bytes) on the
  server; do not trust the browser's MIME type.

## 4. Authentication and per-learner data

Today every learner query takes a `profileId` from `getOrCreateActiveProfile()` (one local
profile). For hosting:

- Add `users` (or use an auth provider such as Auth.js with email magic links or OAuth) and link
  each `learner_profiles` row to a user. Resolve `profileId` from the session in one place, the
  current `profileId()` helpers in the Server Action files, and nowhere else.
- Every learner table already carries `profile_id` with `ON DELETE CASCADE`; add the session check
  to every view loader and action, and add tests that one learner can never read or change another
  learner's attempts, cards, lists or bookmarks.
- **Studio** (sources, drafts, review, publishing, backups, restore) must be limited to an
  `editor`/`admin` role. Learners only ever see `published` rows, which is already how every
  learner query is written.
- Server Actions get Next's Origin/Host check; route handlers that change data already call
  `isSameOrigin()`. Keep both behind HTTPS, and use `SameSite=Lax`, `HttpOnly`, `Secure` cookies.
- Rate-limit sign-in, uploads, imports and exam starts.

## 5. Backups in production

- Database: managed PostgreSQL point-in-time recovery plus a daily logical dump (`pg_dump`) kept
  off-site, with a tested restore at least monthly.
- Object storage: versioning on the bucket, plus a lifecycle rule for old versions.
- Learners keep the per-learner JSON export (their own rows only; never other learners' data, never
  Studio sources). The current full backup/restore in Settings replaces **all** data and must be
  admin-only when hosted.
- The restore path's safety copy (`backups/pre-restore-*`) becomes "take a snapshot before
  restore".

## 6. HTTPS, headers and hosting

- Serve only over **HTTPS** (TLS from the platform or a reverse proxy such as Caddy or nginx).
  Service workers, `crypto.randomUUID` and secure cookies need it.
- Run `npm run build`, then `next start -H 0.0.0.0 -p $PORT` behind the proxy (the npm `start`
  script binds to `127.0.0.1` on purpose for local use).
- Security headers already sent for every route (`next.config.ts`): `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`. Add on the proxy:
  `Strict-Transport-Security` and a Content-Security-Policy (`default-src 'self'`; the app loads
  no third-party scripts, fonts or images; the inline preference boot script needs a nonce or
  hash).
- `/sw.js` is sent with `Cache-Control: no-cache` so updates reach learners promptly; do not let a
  CDN cache it.
- Environment: `DATA_DIR` (or its replacements `DATABASE_URL`, bucket settings and the auth
  secret), `LOG_LEVEL`. Secrets go in the platform's secret store, never in Git. Commit only
  `.env.example`.
- Logs (`src/server/logger.ts`) never include book text, answers or personal data; keep it that
  way when adding request logging.

## 7. Offline support (already built, Phase 11)

The service worker (`public/sw.js`) is registered in production builds on secure origins only
(`localhost`, `127.0.0.1` or HTTPS). In development any old registration is removed.

What it caches, and nothing else:

| Cache | Contents | Written by |
|---|---|---|
| `eps-static-v1` | The app's own hashed build files (`/_next/static/…`) | the worker, cache-first |
| `eps-shell-v1` | The offline page (`/offline`), which reads no learner data | the worker, on install |
| `eps-saved-v1` | Lessons the learner chose **"save for offline"** for, and those lessons' dialogue audio | the page, only on that button press |

Never cached: other pages, anything under `/studio` (source PDFs, drafts), `/api` responses
(data, backups, exam traffic), Server Action and RSC requests, other origins. When offline, a page
load is answered from a saved lesson if there is one, otherwise with the offline page; every page
shows an offline banner, so a saved copy is never mistaken for live data.

Review ratings and game results made while offline wait in this browser's outbox
(`src/lib/write-queue.ts`, localStorage, at most 7 days) and are sent when the connection returns.
Each carries a once-only key that the server records in `client_events`, so a result is never
applied twice. A queued rating is scheduled from the time it reaches the server. Exam answers are
**not** queued: the exam engine owns its own saves and time.

A LAN address over plain `http://` (`npm run dev:lan`) is not a secure origin, so offline lessons
are unavailable there (the save button says so); the outbox still works.

## 8. Privacy and licensing review (required before going public)

- **Textbook and audio.** Confirm in writing what the rights holder (HRD Korea for the supplied
  textbook and MP3s) allows: hosting page text or images for other learners, streaming audio,
  derived vocabulary lists and questions. Record it on each source document (`permission_status`,
  `licence_note`). Until then, deploy only with original content and content you own.
- **What learners see.** Source badges show document titles and page numbers; check the
  attribution wording the licence requires.
- **Personal data.** Profile name, exam date, study history and mistakes are personal data. Publish
  a privacy notice in Nepali (what is stored, why, how long, how to export and delete), provide
  account deletion (cascades through `profile_id`), and do not add analytics or third-party
  scripts without consent.
- **No exam promises.** Keep the "mock scores only" wording and the independence notice on the
  About page; do not claim questions will appear on the real EPS-TOPIK.

## 9. Pre-launch checklist

- [ ] Licensing review done and recorded per source (§8)
- [ ] PostgreSQL schema, `pg_trgm` search and async services, with the full Vitest suite passing on PostgreSQL
- [ ] Private object storage with range support, with uploads and sniffing verified
- [ ] Accounts, roles (Studio admin-only), per-learner isolation tests
- [ ] HTTPS, HSTS, CSP, rate limits
- [ ] Migrations run as a release step; database and bucket backups with a tested restore
- [ ] `npm run check` and `npm run test:e2e` green against the hosted configuration
- [ ] Privacy notice and account deletion in Nepali
