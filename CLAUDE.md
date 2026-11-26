# EPS-TOPIK Korean-to-Nepali App — Project Instructions

## Product goal
Build a polished, Nepali-first EPS-TOPIK study and mock-exam web app for learners in Nepal. It runs locally first, persists data locally, uses user-supplied PDF textbooks as traceable source material, and is designed for possible online deployment later.

## Default exam configuration
- EPS-TOPIK: 40 four-option multiple-choice questions, 100 mock marks, 50 minutes.
- Reading: 20 questions, 25 minutes.
- Listening: 20 questions, 25 minutes.
- Nepal's 2026 notice is EPS-TOPIK UBT. Use a configurable UBT-style Nepal preset.
- Keep exam rules in editable configuration, not scattered hard-coded constants.
- Show mock scores only. Never promise a pass or predict selection; official selection thresholds and quotas can vary.
- Public sample questions are for learning question types and difficulty, not a guarantee of actual questions.

## Technology direction
- Next.js App Router, React, TypeScript.
- Tailwind CSS and accessible reusable UI components.
- SQLite locally with a server-only ORM/repository layer that can be migrated to PostgreSQL.
- PDF.js for local PDF viewing and page-level text extraction.
- Zod for runtime validation.
- Vitest and Playwright for automated testing.
- Choose current stable compatible package versions and one package manager; document all commands.

## Commands (npm only)
- `npm run dev` · `npm run build` · `npm run start` (all bind to 127.0.0.1) · `npm run dev:lan` (LAN testing only; prints a warning)
- `npm run lint` · `npm run typecheck` · `npm run test` · `npm run test:e2e` (builds, clears `data-e2e/`, then runs desktop + mobile projects on port 3100 with `DATA_DIR=./data-e2e`)
- `npm run check` = lint + typecheck + test + build
- `npm run db:generate` after editing `src/server/db/schema.ts`; `npm run db:migrate` to apply (the app also migrates on first DB access and then runs `ensureBaseData`: exam templates, links, profile, demo seed)
- `npm run backup:restore -- <file.json|file.zip> [--yes]` (app stopped; without --yes it only checks)
- `npm run import:audio -- "<folder>" --document <id> [--track-pattern REGEX]` · `npm run import:pdf -- "<file.pdf>" [--title …] [--permission …]` · `npm run test:book` (opt-in, needs `BOOK_PDF`; asserts counts only — never commit or print book text)

## Code map and gotchas
- `src/app` UI/routes · `src/components/ui` reusable components · `src/components/shell` navigation shell · `src/config` validated config (exam presets, links) · `src/domain` pure logic · `src/i18n` Nepali strings · `src/lib` client-safe helpers · `src/server` server-only (env, logger, db, services) · `drizzle/` migrations · `tests/unit` + `tests/integration` Vitest · `e2e` Playwright (add new pages to `e2e/routes.ts` so the control and axe audits cover them) · `docs/DEVELOPMENT_PLAN.md` the approved phased plan.
- Read time through the injectable `Clock` (`src/server/clock.ts`), not `Date.now()` in render (React purity lint) or in services (tests need fixed time). Marks are integer hundredths (2.5 = 250).
- Dates shown to learners: `formatDualDateNe()` (BS alongside AD, Asia/Kathmandu). In JS regexes `\d` is ASCII-only; use `[०-९]` for Devanagari digits.
- Windows: close SQLite connections before deleting test directories (open files can't be removed). SQLite FTS5 trigram search needs ≥3 characters; shorter Korean words need a LIKE fallback.
- `npm install` holds back install scripts (`allowScripts` in package.json): better-sqlite3 ships a prebuilt Windows binary, so its `node-gyp` script stays denied.
- All UI text goes in `src/i18n/ne.ts`; use `fill()` for placeholders (numbers become Devanagari digits). Mark Korean text with `lang="ko"`.
- Use design tokens (`bg-surface`, `text-ink-muted`, `bg-accent`…) from `globals.css`; never hard-code colours. Dark mode = `data-theme` on `<html>` or the OS preference.
- Unavailable features use `DisabledAction` (or a disabled control with `aria-describedby` pointing at visible reason text). An e2e test enforces this on every page.
- Next.js 16 with Cache Components: before synchronous SQLite reads or reading the clock in a page/route, call `await connection()` and wrap the UI in `<Suspense>`. With Partial Prefetching on, await `params`/`searchParams` inside a `<Suspense>` child, not in the page itself (the dev overlay flags it otherwise).
- Pages get screen data only from view loaders in `src/server/views` (typed view models in `src/domain/views`). Demo material lives in `src/demo`, must be original (never textbook text), has `source: null`, and is always shown with `DemoBanner`/`DemoBadge`. Learner-data screens show an honest empty state by default; the demo preview is opt-in via `?preview=demo`.
- Enum values live in `src/domain/model/enums.ts` and feed DB CHECK constraints, Zod and UI. Learner queries return `published` rows only. New tables must be added to `BACKUP_TABLES` (FK-safe order) in `src/server/services/backup.ts`.
- Mutating route handlers must call `isSameOrigin()` (Server Actions are checked by Next). Components, lib, domain, config and demo code may not import `src/server`, Drizzle, better-sqlite3 or Node built-ins (ESLint enforces this).
- URL-reading client hooks (`usePathname`) in the shell sit inside `<Suspense>` so dynamic routes can prerender their shell. E2E tests that change data live in `e2e/data.spec.ts` (serial project, runs last) and must wait for hydration before typing.
- Charts follow the dataviz rules: `viz-*` tokens (validated teal), thin marks, hover + keyboard tooltips, a `ChartTable` view for every chart, no text inside small coloured blocks (contrast).
- Server modules start with `import "server-only"`; never import `src/server/**` from client components. Vitest aliases `server-only` to a stub; tsx scripts run with `--conditions=react-server`.
- Read version-matched Next docs in `node_modules/next/dist/docs/` before using unfamiliar Next APIs (see `AGENTS.md`).
- PDF.js extraction needs the bundled CMaps (`pdfjs-dist/cmaps/`) for Korean text. The supplied textbook has 388 pages and a clean text layer, and a full extraction pass takes about a minute: run it as a background job with progress.
- Extraction runs in `src/server/jobs/pdf-extract-worker.mjs` (plain JS worker thread, legacy PDF.js build; PDF.js 6 cleans up with `loadingTask.destroy()`). Each page is saved with the job's `lastPage` in one transaction, so jobs resume; re-extraction never touches review fields. Browser PDF.js assets are copied to `public/pdfjs/` by `scripts/copy-pdfjs-assets.mjs` (git-ignored).
- Content workflow lives in `src/server/services/content-editor.ts` (save → version + revision; every transition re-validates with `src/domain/content/validation.ts`; published items change only via `reviseItem`). Draft generation (`services/drafts.ts`), package import (`services/content-package.ts`, dry run = same code path rolled back) and audio import (`services/audio-import.ts`) never overwrite items past `draft` and always create drafts. Layout parsers (`domain/content/vocab-index.ts`, `headings.ts`) hold no book data; check them on the real book with counts only.
- Next keeps the previously visited page mounted but hidden (Cache Components): ids on dynamic pages must be unique per item (suffix the id), and e2e lookups after client navigation use `.filter({ visible: true })`. Labels must not repeat a nearby heading's exact text (Playwright strict mode).
- Exam engine: `src/server/services/exam-engine.ts` is the only writer of attempts. The server owns time (stored `deadlineAt`; `settle()` closes expired sections only after deadline + `saveGraceSec`, starts the next section on return, auto-submits at the end); saves carry a time-based `seq` so late/old saves lose; `submitAttempt` is idempotent and feeds `mistakes` (resolved after `MISTAKE_RESOLVE_STREAK` correct in a row). The exam screen lives in the `(exam)` route group (no app nav) and must only receive `toPublicQuestion` data while in progress — an e2e network audit enforces it.
- Revision: `src/domain/revision/scheduler.ts` is the only code that touches `ts-fsrs` (pinned 5.4.2; fuzz off, so schedules are deterministic). `services/review.ts` creates cards only when a session starts (never on page view), shows published items only, and is fed by exam mistakes (`ensureMistakeCard` inside `submitAttempt`). Read-only e2e projects must never start a review session; that flow lives in `data.spec.ts`.
- Learner metrics are defined in `docs/METRICS.md` and computed from history only: `study_sessions` is the single source for minutes/active days (exam submit adds an `exam` session, each review rating adds to one `review` session per Kathmandu day). XP/levels/badges/recommendations live in `domain/progress/motivation.ts`; badges persist in `profile_achievements` once earned. Change a rule there, in METRICS.md and in `ne.progress.def*` together.
- Games (`domain/games/rounds.ts`, `services/games.ts`) read published rows only; results log `review_logs` with source `game` without rescheduling, and a miss on a word with no card adds one. Typed Korean answers go through `compareKorean` (NFC, ignores spaces/punctuation) and are never checked while an IME composition is open. Pronunciation drills use the fixed, verified example set in `domain/hangul/pronunciation.ts` — do not generate pronunciations for arbitrary words (es-hangul's `standardizePronunciation` is wrong for some, e.g. 한국어, 일요일).
- Offline (`public/sw.js`, `components/pwa/`): the worker caches only `/_next/static/`, the static `/offline` page, and lessons the learner saved (the page writes `eps-saved-v1`; check it with `caches.match(…, { cacheName })`, since `caches.open` creates the cache). Never cache `/studio`, `/api`, RSC or Server Action traffic; `e2e/offline.spec.ts` audits the cache contents. Registered in production on secure origins only (dev unregisters it). Bump the cache names when changing what is stored.
- Offline outbox (`lib/write-queue.ts`): only review ratings and game results, each with a once-only `eventId` claimed in `client_events` inside the write's own transaction (`services/client-events.ts`); never queue exam answers. Actions return `{ ok: false, retry: true }` only for unexpected server errors.
- Nepali text that can contain Korean (grammar notes, pronunciation rules, objectives, explanations, `ne.ts` strings with 받침 etc.) renders through `MixedText` (`components/ui/lang.tsx`), which wraps each Korean run in `lang="ko"`. `e2e/unicode.spec.ts` fails on any visible Korean outside `lang="ko"` and on non-NFC text; normalise search queries to NFC (stored text is NFC).
- `e2e/responsive.spec.ts` fails on sideways scrolling at phone, 768 px and desktop widths. A `flex-1` item (basis 0) holding a control with a min width overflows on phones; give it a basis (`grow basis-48`) so it wraps.
- `tests/integration/performance.test.ts` keeps exam, learner and Studio screens fast with a 10,000-question synthetic bank (`tests/helpers/synthetic-bank.ts`, placeholder text only). Studio shows `services/integrity.ts` findings (published book-based content without page refs, refs beyond the PDF, questions without four options, listening without audio).
- Demo listening audio is generated on request (`domain/media/synth.ts`, media rows with origin `demo_synthetic` and `demo/tone-N.wav` keys); it is a placeholder tone, never presented as speech.
- A `next start` launched in the background survives stopping its `npx` wrapper and keeps `data-e2e` locked (EPERM in `clean-e2e-data`): stop the process listening on port 3100 before `npm run test:e2e`.
- Turbopack rewrites `new Worker(...)` in server bundles: load `node:worker_threads` with `await import(/* turbopackIgnore: true */ …)` (see `jobs/runner.ts`).
- Streamed Route Handler responses lose `Content-Length` (sent chunked), so PDF.js `url` loading can't do range requests; the viewer uses `PDFDataRangeTransport` with the size from the view model. Test PDFs come from `tests/helpers/make-pdf.ts` (original text only).

## Local-first constraints
- The app must run without a paid API, cloud account, or LLM API key.
- Store the SQLite database, source PDFs, audio, and user uploads under a configurable local `data/` directory outside `public/` and excluded from Git.
- Never expose private local file paths or source files through public static routes.
- Provide data export/backup and restore/import.
- Keep cloud hosting/authentication optional for a later phase.
- Secrets belong in `.env.local`; commit only `.env.example`.

## Source and content integrity
- Treat user-provided PDFs as source material. Preserve document title, edition, page numbers, chapter/topic mapping, and licence/permission notes.
- Every source-based vocabulary item, grammar pattern, lesson, and question must store source document ID and page reference(s) when available.
- PDF extraction must preserve page references and Korean Unicode. Detect scanned/image-only pages, garbled text, and extraction errors; flag for manual review. Never invent unreadable text.
- Extracted or AI-assisted content starts as `draft`. It requires human review before publication.
- Generate original practice questions based on learning objectives and concepts; do not reproduce large verbatim textbook passages or pages.
- Check the licence for the exact supplied PDF and media before distributing content. Preserve required attribution and restrictions.
- Do not claim app questions will appear on the real EPS-TOPIK exam.

## Korean-to-Nepali learning rules
- Nepali is the default interface/explanation language; Korean remains the main learning/test language.
- Use natural, accurate Nepali explanations and correct Devanagari Unicode.
- In exam mode, show Korean questions/options and hide translations/hints until the review stage.
- In study/review mode, allow Nepali translation and explanation.
- Romanization is optional and off by default; teach Hangul directly.
- Listening audio must have explicit, reliable controls. Do not autoplay unexpectedly.

## UX and visual quality
- Mobile-first, responsive, and excellent on desktop.
- Premium, warm, modern learning experience; avoid generic admin-dashboard styling, clutter, and childish gamification.
- Light/dark themes, accessible contrast, keyboard navigation, visible focus, reduced-motion support, readable Korean and Nepali typography.
- Every visible control must work or be clearly disabled with an explanation. No fake buttons.
- Gamification should reinforce learning/review consistency rather than distract.

## Engineering practices
- Keep UI components separate from business logic and database access.
- Use typed domain models, server-side validation, stable IDs, foreign keys, indexes, and migrations.
- Keep correct answers server-side during an active exam attempt; reveal them only after submission.
- Persist an in-progress test so refresh/reopen does not erase it.
- Avoid hard-coded machine-specific paths, API keys, or annual exam dates.
- Add useful empty, loading, success, and error states.
- Do not implement all features in one pass. Work in small phases and verify each phase.

## Required checks after meaningful changes
Run and report the actual results of:
- lint
- typecheck
- unit/integration tests
- Playwright end-to-end tests where relevant
- production build

Do not say a check passed unless it was run. Add tests for exam timing, section counts, answer validation, PDF extraction/source mapping, persistence, spaced repetition, audio errors, and backup/restore.

## Definition of done
- Local startup is documented and straightforward.
- Data persists after app/browser restart.
- PDF pages are viewable and extracted text is traceable to exact pages.
- Scanned/unreadable pages are flagged, never fabricated.
- Draft content can be reviewed and published.
- The full mock exam uses the configured Reading/Listening composition and timers.
- Results contain useful Nepali explanations and source references.
- Mistakes feed into revision/spaced repetition.
- The app works on mobile and desktop.
- Backup/restore works.
- Automated checks and production build pass.
