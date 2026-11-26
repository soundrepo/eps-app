# EPS-TOPIK Korean → Nepali Platform — Development Plan

Status: **Phase 12 (QA audit & polish) done on Chromium (2026-11-26); Firefox/WebKit audio testing waits for the browser download** — see `docs/KNOWN_LIMITATIONS.md` · MVP (Phases 1–7) done · Phases 1–3 accepted by the user in advance · Plan approved 2026-11-22 · Inputs: `BUILD_GUIDE.md`, `CLAUDE.md`, a full profile of the supplied textbook PDF (§1.4)

Phase 1 results: lint ✓ · typecheck ✓ · Vitest 71/71 ✓ · Playwright 134 passed ✓ · production build ✓.
Phase 2 results: lint ✓ · typecheck ✓ · Vitest 108/108 ✓ · Playwright 268 passed (desktop + mobile; control audit and axe WCAG 2.2 AA on all 16 screens/previews in both themes; 6 intentionally skipped viewport-specific tests) ✓ · production build ✓ · visual review at 375/768/1280 px in light and dark ✓.
Phase 3 results: lint ✓ (incl. layering guard) · typecheck ✓ · Vitest 188/188 (unit + real-SQLite integration: schema/FTS, seed, views, backup round-trip & rejection, ZIP restore) ✓ · Playwright 276 passed (incl. serial data project: profile, study prefs, demo remove/restore, JSON restore via UI, ZIP download, CSRF) ✓ · production build ✓ · CLI restore smoke test (JSON + ZIP) ✓. Scope note: 8 original demo reading questions seeded now; the full 20 + 20 demo set (with listening audio) is built with the exam simulator in Phase 7.

Phase 4 results: lint ✓ · typecheck ✓ · Vitest 217 passed + 2 opt-in skipped (new: text/reading order, quality classifier, structure proposal, range parsing; real-worker extraction of the original-text fixture PDF incl. resume, re-extract keeping reviews, broken-PDF failure, FTS/LIKE search, structure apply idempotency) ✓ · `npm run test:book` against the supplied textbook (388 pages, 0 garbled/no_text/error, 3 blank, profile matched, 4 + 30 units with titles, 3 track pages per chapter, 0 heading mismatches) ✓ in 51 s · Playwright 294 passed, 6 viewport-specific skips (new: UI upload → background extraction → flagged pages → search → viewer → needs-OCR/manual-text review, duplicate and non-PDF refusal, CSRF/Range/path checks, axe on the new pages) ✓ · production build ✓. Viewer verified on the real book: one page fetched in ~2.4 MB of range requests from a ~290 MB file. Fixed along the way: Turbopack rewrote `new Worker()` in the production server bundle (extraction failed only under `next start`); rejected uploads could leave a stray staging file; a restore erased the record of a newer backup. Scope notes: a thumbnail strip, the generic manual structure mapper for unknown books and "draft from selection" move to Phase 5 with the content editors; the structure proposal for the supplied book is ready to apply in Studio → Structure (not applied automatically).

Phase 5 results: lint ✓ · typecheck ✓ · Vitest 245 passed + 3 opt-in skipped (new: vocabulary-index layout parser, heading reader, audio sniffing/MP3 duration/track parsing/track mapping; integration: vocabulary and section drafts from a fixture PDF, editor save/validate/workflow/revise, content-package dry run vs apply, conflicts and invalid items, authoring-package round trip, audio folder import with duplicates, non-audio, track conflicts, propose → confirm → dialogue link) ✓ · `npm run test:book` on the supplied textbook: 1,163 index entries (1 unparsed row), every one with a gloss and an in-range page, 0 without a lesson; 60 grammar, 60 dialogue and 30 culture drafts, 0 pages without a heading ✓ · Playwright 322 passed, 6 viewport-specific skips (new: package import → editor validation → submit → checklist approval → published; audio upload with duration, explicit no-autoplay player, propose/confirm; CSRF on every new mutating route; axe on /studio/content, /studio/media and the editor) ✓ · production build ✓. Nothing was generated or applied on the user's own data: structure, drafts and audio mapping wait for the user in Studio. Scope notes: question editing moves to Phase 7 with the exam simulator; a per-field diff view and "draft from text selection" are deferred (history lists every revision with actor, time and note); the HRDK MP3 files themselves still need to be supplied by the user.

Phase 6 results: lint ✓ · typecheck ✓ · Vitest 249 passed + 3 opt-in skipped (new integration suite: draft lessons and words never reach learner views; a published lesson is listed but only opens once it has published content; source badges point to the page that teaches an item, never the index page; a revision in progress never replaces the live version; dialogue audio is exposed only when attached) ✓ · Playwright 322 passed, 6 viewport-specific skips ✓ · production build ✓. Delivered: lessons join the Studio editor and review workflow (Nepali title, summary, objectives, page reference required for book-based lessons); learner source badges link to the exact PDF page; dialogues with confirmed audio get a tap-to-play player (preload none, error message), others keep the disabled control with a reason that points to Studio → Audio. The study screens built in Phases 2–3 already read published rows only; dictionary search (Hangul substring, Nepali meaning, initial consonants) runs over the published words client-side, which is fast at the book's ~1,200 words, so server-side FTS for learners is not needed yet.

Phase 7 results: lint ✓ · typecheck ✓ · Vitest 263 passed + 3 opt-in skipped (new: exam engine — full mock exactly 20R/25 min + 20L/25 min reading first, 100 marks; resume with the stored deadline; answers accepted within the 5 s grace and refused after; expired section → next starts on return → auto-submit; idempotent double submit; no answer/explanation/transcript fields in the in-progress view; server-side listening play limit with refunds on load errors; practice feedback and locking; mistakes opened and resolved after two correct in a row; question editor and question packages) ✓ · Playwright 324 passed, 6 viewport-specific skips (new: full mock in the browser with keyboard answers, palette, reload resume, network audit for secrets, 375 px layout, reading → listening, two-play limit, submit → results with 40 reviewed questions and filter, history; practice feedback; axe on runner and results) ✓ · production build ✓. Delivered: attempt engine, focused UBT exam screen, listening player, results/review/history, practice (mixed, by lesson, mistakes), question editing and authoring in Studio, 32 more original demo questions (20R + 20L total) with generated placeholder audio (labelled, not speech). Waiting for the user: HRDK MP3s and real listening questions; the demo listening items only exercise the player and timing. Not done: a CBT presentation variant and image upload for picture questions (images can be attached via media rows; the upload UI arrives with Phase 9's picture games).

Phase 8 results: lint ✓ · typecheck ✓ · Vitest 283 passed + 3 opt-in skipped (new: scheduler — Again sooner than Hard sooner than Good sooner than Easy for new and mature cards, deterministic previews, growing intervals, lapse → relearning within a day, state round trip; review service — 10 new words per Kathmandu day, Korean→Nepali before Nepali→Korean, unpublished items hidden, ratings logged, due dates kept after closing and reopening the database, exam mistakes become due question cards; collections — bookmarks of published items only, list ownership, duplicates, send-to-review counting only new cards, search) ✓ · Playwright 338 passed, 6 viewport-specific skips (new: keyboard review session with saved ratings and interval labels, hub figures, bookmark → lists → list search → send to review → unbookmark, axe on review and lists; Phase 2 demo-session tests replaced by read-only checks) ✓ · production build ✓. Dependency added: ts-fsrs 5.4.2 (MIT, exact pin; 6.x is a three-week-old major and was not chosen).

Phase 9 results: lint ✓ · typecheck ✓ · Vitest 298 passed + 3 opt-in skipped (new: game rounds — unique matching pairs, fill-in-the-blank only on exact headwords, ordering never pre-solved, stable daily seed; IME-safe answers — NFD input, spaces and punctuation ignored, jamo distance for near misses incl. a half-composed syllable; every curated pronunciation example agrees with es-hangul; full alphabet and exact syllable composition; game service — published content only, unavailable when nothing is published, game review logs without rescheduling, cards for misses, daily challenge once per Kathmandu day) ✓ · Playwright 385 passed, 6 viewport-specific skips (new: games hub with explained disabled games, syllable builder and on-screen keyboard incl. final-consonant carry-over, optional sound hints, pronunciation rules and quiz, matching game recorded, daily challenge done, Enter during IME composition does not submit) ✓ · production build ✓. Not done: picture and listening-identification games stay disabled (with reasons) until published words have images or audio; pronunciation audio waits for imported recordings.

Phase 10 results: lint ✓ · typecheck ✓ · Vitest 314 passed + 3 opt-in skipped (new: XP with per-day caps on fixed datasets, levels, longest streak, badges, recommendations; streak across Nepal midnight — 23:59 and 00:01 are two days; dashboard metrics integration — review time and exam time as study minutes, reviews plan item, XP and first-mock badge kept once earned, empty dashboard for a new learner) ✓ · Playwright 388 passed, 6 viewport-specific skips (new: demo level/badges/suggestions, XP definition, live dashboard badges and level after real activity) ✓ · production build ✓. Fixed: reviews and exams did not count towards study minutes, active days or the streak (only games did); the reviews plan item always showed 0 done; words mastered counted a word twice once both directions were mastered; the first-steps panel still showed Phase 4/6/7 placeholders. Added docs/METRICS.md and in-app definitions.

Phase 11 results: lint ✓ · typecheck ✓ · Vitest 332 passed + 3 opt-in skipped (new: offline outbox — v4 event ids that work on plain-http LAN, send-or-queue offline/network failure/temporary server error vs refusal, stored before sending so a page closed mid-send loses nothing, in-order flush that stops at the first network failure, too-old and refused entries dropped, one flush at a time, malformed storage ignored; once-only keys — a resent review rating or game result changes nothing, keys pruned after 30 days; a backup from before the new table restores) ✓ · Playwright 409 passed, 6 viewport-specific skips (new: manifest, icon and always-revalidated worker; a saved lesson reloads offline with the offline banner, an unsaved page shows the offline page listing saved lessons, removing the copy empties the cache; cache audit — only build files and the offline page unless a lesson is saved, nothing from /studio, /api, /settings, /exam or PDFs; a review rating made offline waits in the outbox and is saved exactly once when back; axe and the control audit on /offline) ✓ · production build ✓. Delivered: installable app, service worker with a strict cache policy (production, secure origins only), "save for offline" on lessons, offline page and banner, outbox for review ratings and game results with the `client_events` table (migration 0003, in backups), docs/DEPLOYMENT.md. Fixed along the way: a rating given just before leaving the page could be lost (the request was cancelled with the page) — results are now stored before they are sent; viewing a lesson created an empty saved-lesson cache. Not done: offline lessons need localhost or HTTPS, so a phone on the LAN over plain http gets the outbox but not saved lessons; exams always need the app to be reachable.

Phase 12 results: lint ✓ · typecheck ✓ · Vitest 343 passed + 3 opt-in skipped (new: performance with a 10,000-question synthetic bank + 2,000 drafts — five full mocks start in 64–108 ms, attempt view/submit/result ≤ 20 ms, exam centre, dashboard, progress and Studio lists ≤ 60 ms, full JSON backup 169 ms; NFD Korean search; content integrity audit — clean on the demo seed, flags untraceable book content, page refs beyond the PDF, questions without four options, listening without audio; MixedText) ✓ · Playwright 505 passed, 6 viewport-specific skips (new: mixed-script audit — no visible Korean outside lang="ko" and NFC text on every route; responsive audit — no sideways scrolling at 1280, 768 and Pixel 7 widths on every route; integrity card on Studio) ✓ · production build ✓. Audit findings fixed: Korean words inside Nepali text (grammar notes, pronunciation rules, Hangul descriptions, lesson objectives, explanations) were not language-tagged, so they missed the Korean font and line breaking; the on-screen Hangul keyboard and the Studio search field made phone screens scroll sideways (49 px and 89 px); Studio search missed Korean typed or pasted in decomposed form. Checked without findings: origin checks on every mutating route, input validation in every Server Action, staging tokens against path traversal, no secrets or book files in Git, answer secrecy (network audit), reduced motion and axe in both themes. Not done: Firefox and WebKit runs (the browsers are not installed; ~250 MB download), a manual screen-reader pass. Added docs/KNOWN_LIMITATIONS.md and everyday run/backup steps in the README.

### Decisions recorded (2026-11-22)

| Question | Decision |
|---|---|
| Textbook | `D:\Study\EPS-TOPIK new book.pdf`, HRD Korea *EPS-TOPIK NEW Standard Korean Textbook 1 (Daily-life Korean)*, 2024-11-30 edition. You confirmed you have permission to use it. Copyright notice: HRD Korea (한국산업인력공단). Recorded as `permission_status = permitted` with the note "permission confirmed by owner, 2026-11-22". |
| Listening audio | Official HRDK textbook MP3s. You supply the files; the app maps them to pages by the track numbers printed in the book (§4.10). |
| Marks | As in the HRDK guide: **40 questions, 100 points, 2.5 per question**. Reading 20 / 50 points / 25 min; Listening 20 / 50 points / 25 min. Confirmed on the HRDK test-structure page and on p. 387 of your book. |
| English UI toggle | Deferred. Translation keys stay typed so English can be added cheaply later. |
| Bikram Sambat | Shown **alongside** AD dates wherever dates appear (dashboard, countdown, history, backups) (§6). |

---

## 0. Executive summary

We are building a local-first, Nepali-first EPS-TOPIK study and mock-exam web app. It has four pillars:

1. **Source library & content studio.** Import the user's textbook PDF and extract text page by page. Flag pages that cannot be read. Map pages to chapters and lessons, then turn them into reviewed content where every item can be traced back to its page.
2. **Study & revision.** Lessons, vocabulary, grammar, dialogues, Hangul and pronunciation, all explained in Nepali. Spaced repetition (FSRS), a mistakes notebook and games.
3. **UBT-style exam simulator.** A 40-question mock (Reading 20/25 min → Listening 20/25 min). Timers are enforced by the server, answers are kept on the server, and attempts survive a refresh. Results come with Nepali explanations and textbook page references.
4. **Progress & motivation.** A dashboard, honest analytics and calm gamification, all from real stored data.

**Key decisions:**

| Area | Decision | Why |
|---|---|---|
| Package manager | **npm** (CLAUDE.md overrides the guide's pnpm suggestion) | One manager, already documented in CLAUDE.md |
| Runtime | Node **26.13.1** (current LTS, installed) | Already on the machine |
| Framework | Next.js **16.4** App Router, React **19.3**, TypeScript strict, Cache Components | Required stack |
| DB | SQLite via **Drizzle ORM 0.45** + `better-sqlite3`, WAL mode, FTS5 search | Synchronous, fast, portable schema conventions |
| Validation | **Zod 4** at every boundary (forms, actions, route handlers, JSON import, config) | Runtime safety |
| UI kit | Tailwind **4** + shadcn/ui (Radix primitives) restyled with our tokens, Lucide icons | Accessible primitives, no design lock-in |
| PDF | `pdfjs-dist` **6.5**: legacy build on the server for extraction, standard build in the browser for viewing | One engine; text and page numbers match |
| SRS | **FSRS** via `ts-fsrs` 6, wrapped behind our own `Scheduler` interface | Documented, tested algorithm. A Leitner fallback can be swapped in |
| Hangul utils | `es-hangul` (disassemble, initial-consonant search, romanization) | Korean search, typing checks, optional romanization |
| Charts | Hand-built accessible SVG components (bar, line, ring) | We need only 4–5 charts; small, themeable, no extra library |
| Tests | Vitest 5, Playwright 1.65, `@axe-core/playwright` | Required, plus accessibility checks |
| Fonts | Self-hosted `@fontsource` Noto Sans KR + Noto Sans Devanagari (unicode-range subsets) | Works offline, no build-time download, correct shaping |
| Backups | Versioned JSON (content + progress) **and** full ZIP (DB snapshot + data files + checksums) | Portable migration plus a complete disaster backup |

Versions were checked on npm today. Phase 1 pins exact versions in `package-lock.json`.

---

## 1. Requirements analysis

### 1.1 Functional scope (from BUILD_GUIDE §3)

| Module | Must-have for MVP | Later phases |
|---|---|---|
| A. Dashboard | Continue learning, today's plan, due reviews, recent scores, empty states | Weekly visual, XP/levels/badges, weak-area insights, countdown |
| B. Study centre | Learning path, lessons linked to PDF pages, vocabulary, grammar, dialogues | Pronunciation drills, Hangul typing, work/safety/culture categories |
| C. Revision | Flashcards (KO→NE, NE→KO), SRS queue, mistakes notebook, bookmarks | Matching, choose-picture, fill-blank, ordering, listening ID, dictation, daily challenge, custom lists |
| D. Exam centre | Full mock, Reading-only, Listening-only, UBT screen, palette, mark-for-review, persistence, results and review | Topic / random / bookmarked / wrong-only practice, practice mode with instant feedback |
| E. Source library & studio | PDF import, hash/dedupe, viewer, per-page extraction, quality flags, page-range mapping, drafts, validation, review/publish, audit, media attach, JSON import/export, authoring handoff | Heuristic candidate extraction improvements, optional OCR hook |
| F. Nepal support | Nepali UI, Korean `lang` tagging, Asia/Kathmandu dates, official links panel with "last checked" dates, independence disclaimer | English UI toggle, sector filters, optional Bikram Sambat dates |

### 1.2 Non-functional requirements

- **Local-first:** no account, cloud service or API key. All data lives under `DATA_DIR` (default `./data`), outside `public/` and Git.
- **Integrity:** draft → review → publish. Source references on all source-based content. No text invented for unreadable pages.
- **Exam fairness/privacy:** correct answers, explanations, transcripts and translations never reach the browser before submission (this includes RSC payloads).
- **Resilience:** in-progress attempts, extraction jobs and progress writes survive refreshes, restarts and crashes.
- **Accessibility:** WCAG 2.2 AA contrast, keyboard-complete, visible focus, reduced motion, screen-reader labels, 44px touch targets.
- **Portability:** a repository layer plus portable schema conventions, so PostgreSQL is a planned migration, not a rewrite.
- **Performance:** a 388-page import in the background (~1 min) with progress. The question bank stays fast at 10k+ items (indexed, paginated).

### 1.3 Ambiguities and conflicts resolved

| Topic | Resolution |
|---|---|
| pnpm (guide) vs npm (CLAUDE.md) | npm. CLAUDE.md is the project authority. |
| "100 marks" | **Confirmed**: the HRDK guide and the textbook (p. 387) both say 100 points. That is 2.5 per question, stored as integer hundredths (250). The book also says the test runs as CBT (computer) or UBT (tablet PC), and that pass/fail is a minimum score plus a ranking within selection quotas. The results notice will say this. |
| UBT audio behaviour vs "no unexpected autoplay" | Audio starts only when the learner presses Play, even in exam simulation. A "strict simulation" setting caps plays per question (default 2, configurable). This simulates restrictions without surprise playback. |
| Section order | Reading first, then Listening (configurable `sectionOrder`). Returning to a finished section is off in the UBT preset. |
| Editing published content | "Revise" creates a new draft version. The published version stays live until the new one is approved. Attempt snapshots protect exam history. |
| Single user vs future accounts | One local `learner_profile` row now. **Every learner table carries `profile_id`**, so adding authentication later is additive. |
| Romanization | Off by default; generated on the fly with `es-hangul` and never stored as the primary field. |
| Textbook's own exercises | The book's Reading/Listening practice pages, answer keys and scripts are **not** copied into the question bank. Lessons link to those pages (with their audio track) as "पुस्तकको अभ्यास" (book exercises). The app's question bank is **original** questions written from each chapter's concepts, as CLAUDE.md requires. If you want the book's exercises imported verbatim under your permission, that is a separate, explicit decision. |
| Original listening questions vs audio | The official MP3s contain only the book's own scripts. Original listening questions are therefore written **about official audio**: a new question and options over an official track, or a clipped segment of one (`audio_start_ms`/`audio_end_ms`). There is no synthetic speech. |

### 1.4 Supplied textbook profile (measured with PDF.js 6.5 on 2026-11-22)

| Property | Finding | Consequence for the plan |
|---|---|---|
| File | 303 MB (289 MiB), 388 A4 pages, PDF 1.6, Adobe InDesign export, not linearised, not encrypted | Streaming upload, **plus a CLI import from a local path**. The viewer must use HTTP range requests so the browser doesn't download 303 MB at once. |
| Text layer | Clean on all content pages: 0 replacement chars, 0 Private Use Area chars, already NFC; 112k Hangul and 133k Latin characters; 286 embedded fonts | Extraction is reliable. The classifier still runs, and it must not flag the Hangul units, which legitimately contain up to 76 standalone jamo (ㄱ, ㅏ) per page. |
| Languages | Korean + **English**, **no Nepali** (0 Devanagari characters) | All Nepali content is authored. English glosses are kept as a reviewer aid (`gloss_en`) and never shown as Nepali. |
| Page numbers | No PDF page labels, no outline (bookmarks); printed page number = PDF page number (offset 0) | References are simple ("पृ. ५१"). The page-label offset field remains for other books. |
| Images | 293 pages contain images (2,305 image draws) | Thumbnails are rendered on demand and cached under `data/cache/`. |
| Blank pages | 350, 385 and 388 are blank/"MEMO" pages | A new `blank` quality class, so these aren't reported as "scanned". |
| Scope | **Volume 1 only (Daily-life Korean)**. The workplace volume is not supplied. | The workplace/safety part of the learning path stays empty, with an honest explanation, until a workplace volume is imported. Sector filters stay hidden. |
| Structure | Front matter p. 1–15 (contents p. 8–9, course map p. 10, characters p. 15) · Preliminary: Hangul I p. 16, II p. 29, III p. 39, Greetings p. 48 · **30 chapters × 10 pages, chapter *n* starting at p. 40 + 10*n*** (p. 50 … 340) · Appendix: answers p. 352, EPS-TOPIK answers p. 363, listening scripts p. 367, vocabulary index p. 371–384, EPS/test information p. 386–387 | A **book profile** can propose the whole chapter/lesson/page-kind mapping automatically for you to confirm (§4.9). |
| Chapter template | p+0 opener (title KO/EN, key sentences) · +1 Vocabulary 1 · +2 Grammar 1 · +3 Conversation 1 + Pronunciation · +4 Vocabulary 2 · +5 Grammar 2 · +6 Conversation 2 · +7 Culture & Information · +8 Reading practice · +9 Listening practice | Detected by section headings (어휘 VOCABULARY, 문법 GRAMMAR, 대화 CONVERSATION, 문화와 정보, 읽기 READING, 듣기 LISTENING, 발음). The detected counts match 30 chapters. |
| Audio tracks | Track numbers are printed at the top of audio pages: tracks 1–25 in the Hangul units, then three per chapter (Conversation 1, Conversation 2, Listening), ending with 173/175/177 in chapter 30 | The audio importer maps MP3s to pages/dialogues by track number (§4.10). Detection is limited to content pages, because answer and index pages contain look-alike numbers. |
| Vocabulary index | About **1,150** entries in "Korean · English gloss · page" format, two columns per page (p. 371–384). A few source typos exist, e.g. "professionnal" | The strongest source of traceable vocabulary drafts, each with an exact page. Source glosses are kept as printed, not silently corrected. |
| Grammar | Two patterns per chapter in a large heading on the grammar pages (e.g. `-는/(으)ㄴ 것 같다`); about 60 in total | Grammar-pattern drafts with exact pages. |
| Dialogues | Two per chapter, with recurring named characters; about 60 in total | Dialogue drafts linked to their audio tracks. |
| Layout | Two-column pages (contents, index) and boxed panels interleave when read naively | Column clustering in reading order is confirmed as necessary. Positioned text items are stored. |
| Performance | Full pass in **59 s**; Node memory peaked at about **780 MB**; opening the document took 0.4 s | Extraction runs in a `worker_threads` worker (§2.3), one document at a time, with progress per page. |
| Windows gotcha | PDF.js rejects `cMapUrl`/`standardFontDataUrl` written as Windows backslash paths; they need forward slashes **and** a trailing slash | Asset paths are built with a helper that is unit-tested. |

**Content volume estimate from this book:** ~1,150 vocabulary items, ~60 grammar patterns, ~60 dialogues, 30 culture/information topics and ~30 pronunciation points, all needing Nepali. A full mock needs 20 reading + 20 listening questions. The MVP target is enough original questions for **3 non-repeating full mocks (60 R + 60 L)** plus chapter practice, growing toward ~200 + 200.

---

## 2. Architecture

### 2.1 Layers

```mermaid
flowchart TB
  subgraph Browser
    RSC[Server-rendered pages<br/>Suspense + connection()]
    CC[Client components<br/>exam player, PDF viewer, flashcards]
  end
  subgraph "Next.js server (Node)"
    SA[Server Actions<br/>mutations, Zod-validated]
    RH[Route Handlers<br/>file streaming w/ Range, uploads,<br/>job progress, backup download]
    SV[Services<br/>exam-session, source-import, extraction,<br/>content-workflow, review, progress, backup]
    DOM[Domain - pure TS<br/>scoring, timer, composition, SRS,<br/>validation, PDF quality, analytics]
    REPO[Repositories<br/>typed, portable]
    JOB[In-process job runner<br/>DB-backed, resumable]
    STO[Storage adapter<br/>DATA_DIR files]
  end
  DB[(SQLite WAL<br/>data/db/app.sqlite)]
  FS[[data/sources, data/media,<br/>data/backups, data/authoring]]

  RSC --> SV
  CC --> SA --> SV
  CC --> RH --> SV
  SV --> DOM
  SV --> REPO --> DB
  SV --> STO --> FS
  SV --> JOB --> REPO
```

Rules:
- `src/domain` has no I/O. It is pure and unit-tested in isolation.
- `src/server/**` starts with `import "server-only"`. Client components receive **DTOs** (Zod "public" schemas), never ORM rows.
- Mutations go through Server Actions. Binary uploads and downloads go through Route Handlers, because Server Actions have body-size limits and no streaming or Range support.
- A `Clock` interface is injected into services. Tests and e2e can control server time.

### 2.2 Local file storage

```
data/                      # DATA_DIR, git-ignored, never served statically
  db/app.sqlite            # + -wal / -shm
  sources/<docId>.pdf      # renamed on import; original filename kept only as metadata
  media/audio/<assetId>.<ext>
  media/images/<assetId>.<ext>
  authoring/exports/       # page-text packages for offline drafting
  authoring/imports/       # JSON drafts dropped here or uploaded
  backups/                 # timestamped ZIP and JSON backups (auto-backup before restore)
  cache/thumbs/            # rendered page thumbnails (WebP), safe to delete
  logs/
  tmp/                     # upload staging; cleaned on startup
```

- **Local-path import (CLI):** `npm run import:pdf -- "D:\Study\EPS-TOPIK new book.pdf"` and `npm run import:audio -- "D:\Study\EPS audio"` copy files into `data/` (hash, dedupe, register, queue extraction) without pushing 300 MB through a browser upload. The in-app importer offers browser upload only. A form that reads arbitrary server paths would be unsafe once hosted, so that stays CLI-only.

- The DB stores only **relative storage keys**, never absolute paths. A path resolver checks that every key stays inside `DATA_DIR`, which blocks path traversal.
- Files are served by ID through `/api/files/...` with `Content-Type`, `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, and HTTP Range support (needed for audio seeking and the PDF viewer).
- Uploads are checked by content sniffing (magic bytes for `%PDF-`, MP3/ID3, M4A, OGG, WAV, PNG, JPEG, WebP) and size limits. SHA-256 is computed while the file streams to `tmp/`, then the file is renamed into place.

### 2.3 Background jobs

- An `extraction_jobs` table holds status, progress and a heartbeat. A single in-process runner, started lazily on first DB access, processes jobs one at a time.
- PDF parsing runs in a **`worker_threads` worker**. Measured on your book, a full pass takes ~60 s and ~780 MB of memory, which would otherwise stall page requests. The worker posts per-page results to the main thread, the main thread writes to SQLite (a single writer), and memory is released when the worker exits.
- Work happens per page and is idempotent: each page is committed in its own transaction. After a restart, jobs left `running` with a stale heartbeat become `interrupted` and can be resumed from the next unprocessed page.
- The UI polls `/api/jobs/[id]` every second while the job is active. SSE is an option later.
- This works with `next start` (a long-lived Node process). Hosted serverless deployments would need a separate worker. That is documented in `DEPLOYMENT.md` and does not apply now.

### 2.4 Network binding

`npm run dev` and `npm run start` bind to **127.0.0.1**. The content studio and backup tools therefore aren't reachable from the LAN. An explicit `npm run dev:lan` (with a printed warning) allows phone testing on the same Wi-Fi.

---

## 3. Database schema

Conventions (portable to PostgreSQL):
- `id TEXT` primary keys holding **UUIDv7** (time-sortable). Imported content also has a unique `external_key` so re-imports are idempotent upserts.
- Timestamps are `INTEGER` epoch milliseconds in UTC (`bigint` in PG). A `local_date TEXT 'YYYY-MM-DD'` holds the Asia/Kathmandu calendar day where streaks and goals need it.
- Enums are `TEXT` plus `CHECK` constraints, mirrored as Zod enums. JSON columns are `TEXT` in SQLite and `jsonb` in PG, always Zod-parsed in repositories.
- Marks are integer **hundredths** (2.5 marks = 250), so there is no float drift.
- Foreign keys are on (`PRAGMA foreign_keys=ON`). `ON DELETE CASCADE` applies only to true children, such as pages of a document or options of a question.
- Korean text is stored **NFC-normalized**, with a `*_search` column for jamo-decomposed or initial-consonant search where useful.

### 3.1 Entity overview

```mermaid
erDiagram
  source_documents ||--o{ source_pages : has
  source_documents ||--o{ extraction_jobs : runs
  source_documents ||--o{ chapters : "maps to"
  chapters ||--o{ lessons : contains
  lessons ||--o{ vocabulary_entries : teaches
  lessons ||--o{ grammar_patterns : teaches
  lessons ||--o{ dialogues : contains
  dialogues ||--o{ dialogue_lines : has
  grammar_patterns ||--o{ grammar_examples : has
  lessons ||--o{ questions : "practised by"
  questions ||--|{ question_options : "has exactly 4"
  media_assets ||--o{ questions : "audio/image"
  source_documents ||--o{ content_source_refs : cited
  exam_templates ||--|{ exam_template_sections : defines
  learner_profiles ||--o{ test_attempts : takes
  test_attempts ||--|{ attempt_sections : has
  attempt_sections ||--|{ attempt_items : has
  learner_profiles ||--o{ review_cards : schedules
  review_cards ||--o{ review_logs : logs
  learner_profiles ||--o{ mistakes : collects
```

### 3.2 Tables

**Source domain**

| Table | Key columns | Constraints and indexes |
|---|---|---|
| `source_documents` | id, title, edition, volume_label, publisher, languages, licence_note, permission_status (`unknown`/`personal_use`/`permitted`/`restricted`), attribution, original_filename, storage_key, sha256, byte_size, page_count, pdf_meta_json, page_label_offset, extraction_status, imported_at, notes | `UNIQUE(sha256)` (duplicate detection) |
| `source_pages` | id, document_id, page_number (physical, 1-based), printed_label, **page_kind** (`front_matter`/`hangul`/`chapter_opener`/`vocabulary`/`grammar`/`conversation`/`culture`/`reading_practice`/`listening_practice`/`answers`/`scripts`/`vocab_index`/`exam_info`/`blank`/`other`), page_kind_confirmed, audio_tracks_json (detected track numbers), raw_text, normalized_text, text_items_json (str, x, y, w, h, font), char/hangul/devanagari/latin/replacement/pua counts, image_ops, quality (`ok`/`blank`/`low_text`/`no_text`/`garbled`/`error`), quality_reasons_json, extraction_error, extractor_version, review_status (`unreviewed`/`confirmed`/`needs_ocr`/`manual_text`/`ignored`), manual_text, reviewed_at | `UNIQUE(document_id, page_number)`, `IX(document_id, quality)`, `IX(document_id, review_status)` |
| `source_pages_fts` | FTS5 virtual table (`trigram` tokenizer) over normalized_text + manual_text | Kept in sync by triggers |
| `extraction_jobs` | id, document_id, kind (`extract_text`/`detect_candidates`), status (`queued`/`running`/`completed`/`failed`/`interrupted`/`cancelled`), total, processed, last_page, heartbeat_at, error, started_at, finished_at | `IX(status)` |

**Curriculum**

| Table | Key columns | Notes |
|---|---|---|
| `chapters` | id, document_id (nullable), part (`hangul_basics`/`daily_life`/`workplace`/`culture`/`other`), volume, number, title_ko, title_ne, page_from, page_to, sort_order | Page ranges are validated against page_count. Overlaps produce warnings. |
| `lessons` | id, chapter_id, number, title_ko, title_ne, summary_ne, objectives_ne_json, page_from, page_to, sort_order, status | |
| `topics` | id, slug, name_ne, name_ko, category (`daily_life`/`workplace`/`safety`/`culture`/`sector`), sector | Sectors (manufacturing, agriculture, construction…) only where supported by content |
| `lesson_topics` | lesson_id, topic_id | Composite PK |

**Content** (all share: `status` `draft`/`in_review`/`published`/`rejected`/`archived`, `version`, `origin` `source_extracted`/`source_authored`/`manual_original`/`demo`, `external_key`, `import_batch_id`, `lesson_id`, `revision_of_id`, created/updated/published timestamps; `IX(status)`, `IX(lesson_id)`)

| Table | Specific columns |
|---|---|
| `vocabulary_entries` | hangul, hangul_search, meaning_ne, gloss_en (as printed in the source; reviewer aid only), part_of_speech, vocab_group (the book's themed list, e.g. "Countries"), example_ko, example_ne, notes_ne, audio_asset_id, image_asset_id (+ FTS) |
| `grammar_patterns` | pattern (e.g. `-(으)ㄹ 거예요`), title_ne, meaning_ne, form_ne, explanation_ne, common_mistakes_ne, level |
| `grammar_examples` | pattern_id, position, korean, nepali |
| `expressions` | korean, nepali, situation_ne, audio_asset_id |
| `dialogues` | title_ko, context_ne, audio_asset_id |
| `dialogue_lines` | dialogue_id, position, speaker_label, text_ko, text_ne, start_ms?, end_ms? |
| `pronunciation_notes` | rule_key (`batchim`/`liaison`/`tensification`/`nasalization`/`numbers`/…), title_ne, explanation_ne, examples_json, audio_asset_id |
| `info_topics` | culture/practical-life/safety notes: title_ko, title_ne, body_ne (original summary, not copied text), category |
| `questions` | section (`reading`/`listening`), family (see §5.4), stem_ko, passage_ko, transcript_ko (listening; review only), stem_ne (study only), image_asset_id, audio_asset_id, audio_start_ms?, audio_end_ms? (clip of an official track), **correct_option 1–4**, explanation_ne, skill_note_ne, difficulty 1–5, topic_id, sector, `IX(section, family, status)` |
| `question_options` | question_id, position 1–4, text_ko, text_ne, image_asset_id; `UNIQUE(question_id, position)`, `CHECK(position BETWEEN 1 AND 4)` |
| `tags` / `content_tags` | tag slug/label_ne/kind; (entity_type, entity_id, tag_id) |
| `content_source_refs` | entity_type, entity_id, document_id, page_from, page_to, lesson_id?, note; `IX(entity_type, entity_id)`, `IX(document_id, page_from)` |
| `media_assets` | kind (`audio`/`image`), storage_key, mime, byte_size, sha256 UNIQUE, duration_ms, width, height, original_filename, document_id? + **track_number?** (official textbook track; `UNIQUE(document_id, track_number)`), mapped_pages_json, mapping_status (`proposed`/`confirmed`), origin (`official_textbook`/`user_recorded`/`app_created`/`demo_synthetic`), attribution, licence_note, permission_status |
| `content_revisions` | entity_type, entity_id, version, action (`created`/`edited`/`submitted`/`approved`/`published`/`rejected`/`archived`/`imported`/`restored`), snapshot_json, actor_name, note, created_at; `IX(entity_type, entity_id, version)` |
| `import_batches` | kind (`content_package`/`backup`), file_sha256, schema_version, summary_json, created_at |

`content_source_refs` is polymorphic, so its `entity_id` FK is enforced by repositories and an integrity test rather than by SQL. It allows multiple page references per item. A **publish rule** requires at least one ref when `origin` starts with `source_`.

**Exam**

| Table | Key columns |
|---|---|
| `exam_templates` | id, key UNIQUE (`eps_ubt_nepal`, `reading_only`, `listening_only`, `practice`), name_ne, presentation (`ubt`/`cbt`), is_default, rules_json (allowBackNav, allowSectionReturn, showPalette, listeningPlayLimit, autoSubmitOnExpiry, saveGraceSec, shuffleOptions), verification_note, verified_at |
| `exam_template_sections` | template_id, section, sort_order, question_count, duration_sec, points_per_question (hundredths), family_quotas_json |
| `test_attempts` | id, profile_id, template_id, template_snapshot_json, kind (`full_mock`/`reading`/`listening`/`topic`/`random`/`bookmarked`/`mistakes`), mode (`exam`/`practice`), status (`in_progress`/`submitted`/`abandoned`), submit_reason (`user`/`timeout`/`recovered`), seed, filters_json, started_at, submitted_at, score_points, max_points, correct/incorrect/unanswered counts, time_used_ms. Partial unique index: one `in_progress` full_mock per profile |
| `attempt_sections` | attempt_id, section, sort_order, status (`pending`/`active`/`completed`/`expired`), started_at, **deadline_at**, ended_at, score_points, counts |
| `attempt_items` | attempt_id, section_id, position (1–40), question_id (FK `SET NULL`), question_version, **snapshot_json** (full question incl. answer; server-only), selected_option, client_seq, is_correct, marked, first_seen_at, answered_at, time_spent_ms, audio_plays, audio_errors; `UNIQUE(attempt_id, position)`, `IX(question_id)` |

**Learner**

| Table | Key columns |
|---|---|
| `learner_profiles` | id, display_name, interface_lang, timezone (`Asia/Kathmandu`), exam_date?, target_sector?, daily_goal_minutes, daily_goal_reviews, settings_json (theme, reduceMotion, lowStimulation, romanization, translationDefault, audioRate, strictListening), onboarding_completed_at |
| `lesson_progress` | profile_id, lesson_id, status, percent, last_position_json, updated_at (drives "Continue learning") |
| `study_sessions` | profile_id, activity, ref_type, ref_id, started_at, ended_at, active_ms, local_date |
| `review_cards` | profile_id, item_type (`vocab`/`grammar`/`expression`/`question`), item_id, direction (`ko_ne`/`ne_ko`/`none`), FSRS fields (due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review), suspended, created_from; `UNIQUE(profile_id, item_type, item_id, direction)`, `IX(profile_id, due)` |
| `review_logs` | card_id, rating 1–4, state_before, due_before, reviewed_at, response_ms, source (`srs`/`game`/`exam`) |
| `mistakes` | profile_id, question_id, last_attempt_item_id, times_wrong, consecutive_correct, first_wrong_at, last_wrong_at, resolved_at; `UNIQUE(profile_id, question_id)` |
| `bookmarks` | profile_id, entity_type, entity_id, note; UNIQUE |
| `word_lists` / `word_list_items` | custom lists |
| `daily_goals` | profile_id, local_date, targets, achieved values, completed_at; `UNIQUE(profile_id, local_date)` |
| `xp_events` | profile_id, kind, points, **ref_key UNIQUE** (idempotency), local_date |
| `profile_achievements` | profile_id, achievement_key, earned_at, context_json (definitions live in `src/config/achievements.ts`) |
| `useful_links` | label_ne, url, owner (`nepal_eps`/`hrdk`/`other`), last_checked_at, note, sort_order |
| `app_meta` | key/value: schema version, disclaimer version acknowledged, demo content flag |

Migrations are added **per phase**. Phase 3 creates the core tables, and later phases add theirs, so the schema is never speculative.

---

## 4. PDF import and content management

### 4.1 Import pipeline

```mermaid
flowchart LR
  U[Drop / pick PDF] --> UP[Stream upload to data/tmp<br/>sniff %PDF-, size limit, SHA-256]
  UP --> DUP{sha256 exists?}
  DUP -- yes --> SHOW[Show existing document<br/>offer metadata update]
  DUP -- no --> META[Metadata form<br/>title, edition, volume, licence, permission]
  META --> STORE[Move to data/sources/docId.pdf<br/>create source_documents row]
  STORE --> JOB[Queue extract_text job]
  JOB --> PAGE[Per page: getTextContent with CMaps<br/>+ operator list for images]
  PAGE --> NORM[NFC normalize, build reading-order text,<br/>keep positioned items]
  NORM --> Q[Quality classifier]
  Q --> SAVE[Commit page row + FTS]
  SAVE --> REPORT[Quality report & review queue]
```

**Extraction details**
- Server: `pdfjs-dist/legacy/build/pdf.mjs` with `cMapUrl` pointing at the bundled `pdfjs-dist/cmaps/` (required for Korean CID fonts), `cMapPacked: true`, and `standardFontDataUrl`. No canvas is needed: images are detected from `getOperatorList()` (`paintImageXObject` and friends).
- Reading order: sort items by line (y within tolerance), then x. Detect two-column layouts by clustering x positions. Positioned items are stored raw so the order can be rebuilt later without re-extracting.
- `extractor_version` is stored per page, so improved heuristics can re-run on selected pages.
- Printed page labels come from the PDF's page labels if present, otherwise from a user-set offset. References display both: "पृ. ४५ (PDF ४७)".

**Quality classifier (pure, unit-tested, `src/domain/pdf/quality.ts`)**

| Flag | Heuristic (thresholds in config) |
|---|---|
| `blank` | No text and no images, or only a filler word such as "MEMO" (pp. 350, 385 and 388 in your book) → auto-suggest `ignored` |
| `no_text` | < 10 meaningful chars **and** image operators present → likely scanned; suggest OCR |
| `low_text` | Text present but below threshold for page area / document median |
| `garbled` | High ratio of U+FFFD, Private Use Area chars, isolated compatibility jamo (ㄱ ㅏ instead of 가), or Latin-1 mojibake runs (e.g. `ì•ˆ`) |
| `error` | Exception during page parse (message stored) |
| `ok` | None of the above |

Flagged pages are **never** filled automatically. Reviewers can mark one `needs_ocr`, enter `manual_text` (stored separately and labelled as manually typed), or mark it `ignored` (for example, blank pages). OCR is an explicit future plug-in step, never silent.

### 4.2 Viewer and page review (`/studio/sources/[docId]/pages/[n]`)

- Left: PDF.js canvas render of the page, with zoom and keyboard page navigation (`[`/`]`), plus a virtualised thumbnail strip.
- Right: tabs for *Extracted text* (`lang="ko"`), *Quality* (flags with reasons), *Mapping* (chapter/lesson), and *Content from this page* (linked items).
- Actions: confirm page, mark needs-OCR, add manual text, and "Create draft from selection" (select text → vocabulary/grammar/expression/dialogue draft pre-filled with the source ref).

### 4.3 Structure mapping

A page-range mapper assigns book → part → chapter → lesson → topics. It validates ranges against page count, warns on overlaps and gaps, and supports several documents/editions (each with its own mapping). Lessons can exist without a PDF (manual original content).

### 4.4 Candidate extraction (assistive, drafts only)

Heuristics in `src/domain/content/candidates.ts`, run as a `detect_candidates` job:
- **Grammar**: lines that start with `-`/`~` followed by Hangul and particles/endings (`-아요/어요`, `-(으)ㄹ 수 있다`).
- **Dialogue**: repeated `Label:` / `가:` / `나:` speaker patterns on consecutive lines.
- **Vocabulary**: short Hangul tokens in list-like layouts (aligned columns, bullets), de-duplicated against existing entries.
- Every candidate becomes a `draft` with a page ref and an empty `meaning_ne`. Nepali fields are **required to publish** and are never machine-filled in-app.

### 4.5 Authoring handoff (offline Claude Code workflow)

1. **Export package** (`/studio/import-export`): select pages or a lesson → `data/authoring/exports/<name>.json` containing `{schemaVersion, document {id,title,edition}, pages [{pageNumber, printedLabel, text, quality}], lesson/chapter mapping, objectives, existing item keys, authoring rules}` plus a `README-AUTHORING.md` prompt describing the required draft schema, original-question rules and the no-verbatim policy.
2. The author uses Claude Code outside the app to write `drafts.json` (original questions, Nepali explanations).
3. **Import** validates against the Zod `contentPackageV1` schema. A **dry-run report** lists new, updated, conflicting and invalid items. On confirm, everything is imported as `draft` (whatever status the file claims) with `import_batch_id`.
4. Re-import is idempotent by `external_key` + version.

### 4.6 Validation rules (`src/domain/content/validation.ts`, shared by editor, import and publish)

Hard errors (block publish): exactly 4 options, exactly 1 correct option in range, no duplicate options (compared after NFC + whitespace + punctuation normalisation), every referenced media asset exists and has the right kind, a listening question has audio, a source-origin item has a source ref with pages in range, Korean fields contain Hangul, Nepali fields contain Devanagari and no leftover placeholders/Latin-only text, the explanation is not empty.

Warnings (shown and acknowledged): a stem shorter than the minimum context length, option lengths that differ a lot (a giveaway), long verbatim overlap with source page text (n-gram overlap check, which enforces the no-copying rule), difficulty not set.

Human checklist on approve (must tick): natural Nepali, no unsupported facts, the answer is unambiguous.

### 4.7 Workflow and audit

`draft → in_review → published`, `→ rejected` (with reason), `→ archived`. Every transition writes `content_revisions` (snapshot, actor = local profile name, note). Revising a published item creates a new draft linked via `revision_of_id`, and the old version stays live until the new one is published. The editor has a history tab with a diff between versions.

### 4.8 Media

Upload MP3/M4A/OGG/WAV and PNG/JPEG/WebP and attach them to lessons, dialogues, vocabulary or questions. Duration and dimensions are read on import. Origin, attribution, licence and permission are required fields. Official textbook audio is flagged `official_textbook`, and the content manager shows its licence note.

### 4.9 Book profile: automatic structure proposal

A **book profile** (`src/config/book-profiles/eps-topik-new-1-2024.ts`, Zod-validated data, not code) describes a known textbook layout. It contains the contents-page entries (preliminary units, 30 chapter titles in Korean/English, appendix sections), the chapter template (+0 … +9 page kinds), the section-heading patterns, the content page range used for track detection, and the vocabulary-index range.

After extraction, a `propose_structure` job does the following:
1. **Matches** the document to a profile (title and ISBN text on p. 1–2, page count). If nothing matches, it falls back to the generic manual mapper (§4.3).
2. **Proposes** parts, the 30 chapters plus preliminary units as lessons (with page ranges), and a `page_kind` for every page. It cross-checks each page against the detected section headings, and any page where the template and the headings disagree is listed for review.
3. **Proposes drafts**, each with exact page references:
   - **Vocabulary** from the index (p. 371–384): Korean, English gloss and page. Each item links to the lesson that owns that page, and to its themed group from the vocabulary pages.
   - **Grammar patterns** from the large headings on grammar pages.
   - **Dialogues** from conversation pages: speaker lines plus their track number.
   - **Pronunciation points** and **culture/information topics**, by title and page only. Their Nepali summaries are authored.
4. Nothing is applied until you confirm in **Studio → Structure**. The confirmed mapping is stored as ordinary chapters/lessons/page kinds, so a later edition just needs a new profile.

Authoring packages (§4.5) are produced **per chapter** (~10 pages + the chapter's index entries + its drafts). They are the unit you hand to Claude Code to draft Nepali meanings, explanations and original questions.

### 4.10 Official audio import (HRDK MP3s)

1. You download the textbook audio from the HRDK standard-textbook page into a folder.
2. Import it with `npm run import:audio -- "<folder>"` or by multi-file upload in **Studio → Media**. Files are sniffed, hashed and copied to `data/media/audio/`, and duration is read.
3. The **track number** is parsed from the filename (configurable pattern, since the real file names will only be known when you have them).
4. The track is **matched** to the pages where that number is printed (`source_pages.audio_tracks_json`), and from there to the dialogue or listening page. Proposed mappings show unmatched files, missing tracks and duplicates. You confirm them in bulk or one by one.
5. Confirmed tracks attach to dialogues and lessons automatically. Original listening questions reference a track (optionally a clip with start/end ms), entered in a waveform/time-scrub picker in the question editor.
6. Licence fields are pre-filled from the document's permission record and can be edited.

---

## 5. UBT exam simulator

### 5.1 Configuration (`src/config/exam-presets.ts`, Zod-validated, seeded to DB, editable in Settings → Exam)

```ts
eps_ubt_nepal: {
  presentation: "ubt",
  sections: [
    { section: "reading",   questionCount: 20, durationSec: 1500, pointsPerQuestion: 250,
      familyQuotas: { picture_description: 4, vocab_grammar: 6, practical_info: 4, comprehension: 6 } },
    { section: "listening", questionCount: 20, durationSec: 1500, pointsPerQuestion: 250,
      familyQuotas: { sound_number: 4, visual_prompt: 6, conversation: 6, short_story: 4 } },
  ],
  rules: { allowBackNav: true, allowSectionReturn: false, showPalette: true,
           listeningPlayLimit: 2, autoSubmitOnExpiry: true, saveGraceSec: 5, shuffleOptions: false },
  verificationNote: "Checked against HRDK test guide — <date>",
}
```

The section counts, durations and points are **confirmed** (HRDK guide + textbook p. 387). The HRDK page names the evaluation fields (Reading: vocabulary/grammar, practical information, comprehension; Listening: sounds, visual data, conversations/stories) but gives no per-field counts. The family quotas above are therefore our own balanced defaults, labelled as such in Settings, and editable. If a quota cannot be filled, `strictQuotas: false` fills from the same section.

### 5.2 Attempt state machine (`src/domain/exam/state-machine.ts`)

```
attempt:  in_progress ──submit(user | timeout | recovered)──▶ submitted
section:  pending ──start──▶ active ──finish | deadline──▶ completed/expired
```

- **Start:** services choose published questions per section (quotas, difficulty mix, avoiding recently seen ones, deterministic `seed`). Each item is snapshotted (full content incl. answer) into `attempt_items`, so later edits never change history. If the bank is too small, the start button is disabled and the reason is shown, e.g. "प्रकाशित सुन्ने प्रश्न १२/२० मात्र छन्" (only 12 of 20 published listening questions).
- **Timer:** the server writes `deadline_at` when a section becomes active. Each state response includes `serverNow`, and the client keeps `offset = serverNow − Date.now()`. Every tick computes `remaining = deadline − (Date.now()+offset)`; it never decrements a counter, so throttled tabs and sleeps are harmless. It re-syncs on `visibilitychange` and on reconnect.
- **Expiry:** the client calls `finishSection` at 0. The server **independently** rejects answers after `deadline + grace`. Any load or action on an attempt past its deadline finalises it on the server (`submit_reason = timeout|recovered`), so a closed laptop can't cheat or lose the attempt.
- **Answer save:** each selection → `saveAnswer(attemptId, position, option|null, clientSeq)`. It is optimistic in the UI, with a small retry queue (sessionStorage) and a visible "saving / saved / offline – retrying" indicator. A stale `clientSeq` never overwrites a newer answer.
- **Submit:** a confirmation dialog shows the unanswered and marked counts. The submit transaction runs only if status is `in_progress`, so a double submit returns the same result. Scoring is pure domain code (`scoring.ts`).
- **Refresh/reopen:** `/exam` shows "Resume your test" for an active attempt, and the attempt page restores section, position, answers, marks and remaining time from the server.

### 5.3 Answer privacy

- Pages and actions use `AttemptPublicDTO` (Zod), which **omits** `correct_option`, `explanation_ne`, `transcript_ko`, `stem_ne`, option `text_ne`, and source refs. Only the DTO crosses the server/client boundary. Full question rows are never passed as props to client components, because the RSC payload would leak them.
- The results and review DTO is only available when `status = submitted`.
- An e2e test captures all network responses and the HTML during an attempt and asserts that no correct-answer markers or explanation strings appear.

### 5.4 Question families

Reading: `picture_description`, `vocab_grammar`, `practical_info` (signs, notices, schedules), `comprehension`. Listening: `sound_number` (pronunciation and numbers), `visual_prompt` (choose the picture), `conversation`, `short_story`. Options can be text or images (`question_options.image_asset_id`).

### 5.5 UBT screen layout (focus layout, no app shell)

```
┌──────────────────────────────────────────────────────────────┐
│ EPS-TOPIK अभ्यास (UBT शैली) · पढाइ खण्ड     ⏱ 18:42   [बुझाउनुहोस्] │
│ प्रश्न 7 / 20   ▓▓▓▓▓▓░░░░░░░░  ● उत्तर दिइएको 6  ◐ चिन्ह 1          │
├───────────────────────────────────────┬──────────────────────┤
│  7. 다음 그림을 보고 알맞은 것을 고르십시오.   │  Question palette     │
│  [ image / passage ]                  │  ① ② ③ ④ ⑤          │
│  ┌──────────────────────────────┐     │  ⑥ ⑦ ⑧ ⑨ ⑩          │
│  │ ① option (large tap target)  │     │  answered / marked /  │
│  │ ② option                     │     │  unanswered legend    │
│  │ ③ option                     │     │                       │
│  │ ④ option                     │     │                       │
│  └──────────────────────────────┘     │                       │
│  [⚑ पछि हेर्ने]     [◀ अघिल्लो]  [अर्को ▶]  │                       │
└───────────────────────────────────────┴──────────────────────┘
Mobile: palette collapses into a bottom sheet; timer stays pinned to the header.
Listening: ListeningPlayer above the options — Play/Pause, Replay, progress bar,
"plays left: 1/2" in strict mode, error + retry state (failed plays don't count).
```

Keyboard: `1`–`4` select, `←/→` previous/next, `M` mark, `P` play/pause audio. The palette is a grid with arrow-key navigation, and every control has an ARIA label in Nepali.

### 5.6 Results and review

- Mock score (e.g. 72.5 / 100), the Reading/Listening split, correct/incorrect/unanswered, time used per section, and accuracy by family/topic.
- A permanent notice: this is a practice score; official selection depends on HRDK/EPS notices, sector minimums and ranking. No pass probability is shown.
- Review per question: Korean stem/options, the learner's answer vs the correct one, transcript (listening), Nepali translation and explanation, the skill tested, and a source link ("पाठ ५ · पृ. ४५"), with actions to bookmark it or add it to SRS.
- Wrong answers → `mistakes` upsert, plus a `review_cards` question card rated *Again*. Linked vocabulary cards have their due date brought forward.

### 5.7 Practice modes

`mode = practice` uses the same engine with optional per-question feedback: after answering, the server returns correctness and explanation for **that item only**. Translations and hints can be toggled. Kinds: topic/chapter, random, bookmarked, mistakes-only (resolved after 2 consecutive correct answers).

---

## 6. Nepali-first learning experience

- **Language layering:** the UI is in Nepali (`src/i18n/ne.ts`, typed keys, `fill()` for placeholders with Devanagari digits). Learning content is in Korean (`lang="ko"`), with Nepali explanations (`lang="ne"`). English UI (`en.ts`, same typed keys) is an optional later toggle.
- **Typography:** `:lang(ko)` uses Noto Sans KR with `word-break: keep-all`. `:lang(ne)` uses Noto Sans Devanagari with a larger line-height for matras. Korean learning text is one step larger than body text. Test strings include conjuncts (क्ष, ज्ञ, द्ध) and batchim-heavy Hangul (닭, 읽다, 없어요), checked on Windows and Android.
- **Dates:** every displayed date shows **BS alongside AD** in the format "‹BS day month year› (‹AD date›)", e.g. "मंसिर … २०८३ (22 Nov 2026)", in the Asia/Kathmandu time zone. `src/lib/dates/` wraps one BS converter: `nepali-date-converter` 3.4.x is the leading candidate, verified in Phase 1. Unit tests check known BS/AD pairs against the official Nepal calendar, and outside the library's supported range the app shows AD only. Storage stays UTC ms plus the Kathmandu `local_date` (AD). BS is display-only. The exam date can be entered in BS or AD; the countdown appears only if the learner sets one.
- **Learning path:** Hangul & sounds → numbers & basics → daily-life chapters → workplace chapters → safety & culture. Each lesson has tabs for Vocabulary · Grammar · Dialogue · Expressions · Pronunciation · Culture/Info · Practice · Source.
- **Study mode** shows translations behind a "अनुवाद देखाउनुहोस्" (show translation) toggle (remembered per learner). **Exam mode** hides them completely.
- **Hangul first:** an interactive Hangul chart, syllable building (jamo → block via `es-hangul`), batchim, liaison and number drills. Typing practice handles IME composition events and offers an on-screen jamo keyboard for learners without a Korean keyboard installed.
- **Listening:** a dialogue player with line highlighting when timings exist, per-line replay, speed 0.75×/1×, and hide/show translation. Audio never autoplays.
- **Mistakes loop:** exam/quiz errors → mistakes notebook + SRS → daily review queue → dashboard weak areas.
- **Motivation (calm):** XP only for learning acts (review completed, lesson finished, mock submitted), with daily caps and idempotent `ref_key`. Streaks have a once-a-week grace "rest day". Levels and milestone badges are tied to real mastery (e.g. "१०० शब्द पक्का" = 100 words mastered, FSRS stability > 21 days). Celebrations are subtle and turn off with reduced motion or low-stimulation mode.
- **Trust:** an "About" page and footer note state that this is an independent study tool, not affiliated with the Government of Nepal or HRD Korea. A useful-links panel holds editable "last checked" dates, and the app never hard-codes exam dates.

---

## 7. UI design and navigation

### 7.1 Visual system

- **Surfaces:** warm off-white (`#FBF8F3`-ish) / deep charcoal in dark mode. One confident accent (deep teal or Himalayan-blue, tested ≥ 4.5:1 for text) plus a warm secondary for streaks and highlights. Success, warning and danger tokens.
- Tokens are defined as CSS variables in `globals.css` and mapped to Tailwind (`bg-surface`, `bg-surface-raised`, `text-ink`, `text-ink-muted`, `bg-accent`, `ring-focus`…). Themes use `data-theme` on `<html>` or the OS preference, with no flash (inline script).
- An editorial layout: generous spacing, a clear typographic scale, cards with soft borders rather than heavy shadows, progress rings, and illustrated category tiles (original SVG illustrations made for the app; no stock imagery).
- Motion is 150–250 ms ease-out, only for feedback, transitions and progress. `prefers-reduced-motion` and the in-app setting disable it.

### 7.2 Navigation

- **Mobile:** bottom tab bar with 5 tabs (गृह Home · अध्ययन Study · दोहोर्याइ Revision · परीक्षा Exam · प्रगति Progress). A "थप" (more) menu in the top bar holds सामग्री स्टुडियो (Studio), सेटिङ (Settings) and बारेमा (About).
- **Desktop:** a left sidebar with the same groups plus Studio and Settings, and a content area capped at a readable width. The Studio uses a wider workbench layout.
- **Focus layouts** (no shell): exam attempt, onboarding, flashcard/review sessions.
- A skip link, landmark regions, and a breadcrumb in the Studio and deep study pages.

### 7.3 Page structure

| Route | Purpose |
|---|---|
| `/` | Dashboard |
| `/onboarding` | First run: name, daily goal, optional exam date & sector, theme |
| `/study` | Learning path overview |
| `/study/hangul`, `/study/hangul/[unit]` | Hangul, sounds, batchim, numbers |
| `/study/lessons/[lessonId]` | Lesson with tabs (vocab, grammar, dialogue, expressions, pronunciation, info, practice, source) |
| `/study/vocabulary`, `/study/vocabulary/[id]` | Offline dictionary (search, filters, favourites) |
| `/study/grammar`, `/study/grammar/[id]` | Grammar library |
| `/study/listening` | Dialogues & listening practice |
| `/study/topics/[slug]` | Work/safety/culture/sector categories |
| `/revision` | Hub: due today, mistakes, bookmarks, lists, games |
| `/revision/review` | SRS session (focus) |
| `/revision/flashcards` | Deck picker → session (`?deck=lesson:…&dir=ko_ne`) |
| `/revision/games/[game]` | matching, picture, fill-blank, ordering, listening-id, dictation |
| `/revision/mistakes`, `/revision/bookmarks`, `/revision/lists/[id]` | |
| `/revision/daily` | Daily challenge / mixed review |
| `/exam` | Exam centre: test cards with readiness, resume banner, history preview |
| `/exam/attempt/[id]` | UBT screen (focus) |
| `/exam/attempt/[id]/result`, `/exam/attempt/[id]/review` | Results & detailed review |
| `/exam/history` | All attempts |
| `/progress` | Analytics plus "how each metric is calculated" |
| `/studio` | Studio overview: sources, review queue counts, validation issues |
| `/studio/sources`, `/studio/sources/[docId]` | Library/import; document overview, job progress, quality report |
| `/studio/sources/[docId]/pages/[n]` | Viewer + text + flags + create draft |
| `/studio/sources/[docId]/structure` | Page-range mapper |
| `/studio/review` | Draft/review queue (type, status, lesson, origin filters) |
| `/studio/content/[type]/[id]`, `/studio/content/[type]/new` | Editors (vocab, grammar, expression, dialogue, pronunciation, info, question) |
| `/studio/media` | Media library |
| `/studio/import-export` | Authoring package export, content JSON import (dry run), content export |
| `/studio/audit` | Revision/audit log |
| `/settings` (+ `/profile`, `/appearance`, `/study`, `/exam`, `/links`, `/backup`) | Settings |
| `/about` | Disclaimer, sources, licences, official links |

Route handlers: `/api/health`, `/api/files/sources/[id]`, `/api/files/media/[id]`, `/api/uploads/pdf`, `/api/uploads/media`, `/api/jobs/[id]`, `/api/backup/export`, `/api/backup/restore`, `/api/authoring/export/[id]`.

---

## 8. Recommended folder structure

```
eps-app/
├─ CLAUDE.md · AGENTS.md · BUILD_GUIDE.md · README.md
├─ .env.example · .gitignore · .nvmrc (26)
├─ package.json · package-lock.json
├─ next.config.ts · tsconfig.json · eslint.config.mjs · postcss.config.mjs
├─ drizzle.config.ts · vitest.config.ts · playwright.config.ts
├─ docs/
│  ├─ DEVELOPMENT_PLAN.md       (this file)
│  ├─ ARCHITECTURE.md · CONTENT_AUTHORING.md · METRICS.md
│  ├─ BACKUP_RESTORE.md · DEPLOYMENT.md · KNOWN_LIMITATIONS.md
│  └─ adr/                      (short decision records)
├─ drizzle/                     generated SQL migrations + meta
├─ scripts/
│  ├─ db-migrate.ts · seed-demo.ts · make-fixtures.ts
│  ├─ extract-cli.ts            (headless extraction for debugging)
│  └─ copy-pdfjs-assets.ts      (postinstall: cmaps/fonts/worker → public/pdfjs)
├─ public/                      icons, manifest, pdfjs/ (library assets only, never user data)
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx · globals.css · error.tsx · global-error.tsx · not-found.tsx
│  │  ├─ (shell)/               layout with AppShell
│  │  │  ├─ page.tsx            dashboard
│  │  │  ├─ study/ · revision/ · exam/ · progress/ · studio/ · settings/ · about/
│  │  │  └─ …/actions.ts        Server Actions colocated per feature (thin → services)
│  │  ├─ (focus)/               layout without shell
│  │  │  ├─ onboarding/ · exam/attempt/[id]/ · revision/review/
│  │  └─ api/                   route handlers (files, uploads, jobs, backup, health)
│  ├─ components/
│  │  ├─ ui/                    primitives (shadcn-derived, token-styled)
│  │  ├─ shell/                 AppShell, SideNav, BottomNav, TopBar, ThemeToggle, SkipLink
│  │  ├─ dashboard/ · study/ · revision/ · exam/ · studio/ · settings/ · charts/
│  ├─ config/                   exam-presets, question-families, taxonomy, achievements,
│  │                            links, quality-thresholds, app (all Zod-validated)
│  ├─ domain/
│  │  ├─ exam/                  composition, scoring, timer, state-machine
│  │  ├─ content/               validation, workflow, candidates, overlap
│  │  ├─ pdf/                   quality, normalize, reading-order
│  │  ├─ srs/                   scheduler (FSRS wrapper), queue
│  │  ├─ progress/              streak, xp, goals, analytics, achievements
│  │  ├─ korean/                hangul helpers, search keys, answer comparison
│  │  └─ schemas/               Zod: DTOs, content-package v1, backup v1
│  ├─ i18n/                     ne.ts · (en.ts) · fill.ts · format.ts
│  ├─ lib/                      client-safe: cn, digits, dates, hooks, fetch helpers
│  └─ server/
│     ├─ env.ts · logger.ts · clock.ts · ids.ts
│     ├─ db/                    client.ts · schema/*.ts · migrate.ts · fts.ts
│     ├─ repositories/          one per aggregate
│     ├─ services/              exam-session, source-import, extraction, content-workflow,
│     │                         authoring, media, review, progress, backup
│     ├─ storage/               paths (DATA_DIR resolver), files, mime-sniff, hashing
│     └─ jobs/                  runner, extract-text, detect-candidates
├─ tests/
│  ├─ unit/ · integration/ · helpers/ (temp DB, fake clock)
│  └─ fixtures/                 generated PDFs, sample content packages, short audio
└─ e2e/                         specs, global-setup (fresh DATA_DIR=./data-e2e), helpers
```

---

## 9. Component inventory

**UI primitives (`components/ui`)**: Button, IconButton, LinkButton, Card, Dialog, AlertDialog (confirm), Sheet/BottomSheet, Tabs, Accordion, Progress (bar), ProgressRing, Badge, StatusBadge, Toast, Tooltip, Field, Input, Textarea, Select, Combobox, Checkbox, Switch, RadioGroup, ChoiceCard (large option tile), Skeleton, EmptyState, ErrorState, **DisabledAction**, KoreanText / NepaliText (lang + typography), Kbd, VisuallyHidden, Pagination, DataTable (studio), FileDropzone, AudioButton.

**Shell**: AppShell, SideNav, BottomNav, TopBar, MoreMenu, ThemeToggle, SkipLink, Breadcrumbs, FocusLayout, DisclaimerFooter.

**Dashboard**: ContinueCard, TodayPlanCard, DueReviewsCard, StreakCard, WeeklyActivityChart, RecentScoresCard, WeakAreasCard, ExamCountdown, FirstStepsEmptyState.

**Study**: LearningPath, ChapterCard, LessonHeader, LessonTabs, **SourceRefBadge** (doc + page → studio viewer), VocabCard, VocabList, DictionarySearch, GrammarCard, GrammarExamples, DialoguePlayer, DialogueLine, TranslationToggle, RomanizationToggle, HangulChart, SyllableBuilder, PronunciationDrill, HangulKeyboard, TopicTile.

**Revision**: ReviewSession, Flashcard (flip, both directions), RatingBar (FSRS Again/Hard/Good/Easy in Nepali), MatchingGame, ChoosePictureGame, FillBlankGame, SentenceOrderGame, ListeningIdGame, DictationGame, MistakeList, BookmarkList, WordListEditor, SessionSummary.

**Exam**: ExamCard (with readiness), ResumeBanner, ExamLayout, ExamHeader, SectionTimer, SaveIndicator, QuestionView, QuestionMedia, OptionList, MarkToggle, QuestionPalette (+ mobile sheet), **ListeningPlayer**, SectionTransition, SubmitDialog, TimeUpDialog, ResultSummary, SectionScoreBars, FamilyBreakdown, AnswerReviewItem, ScoreDisclaimer.

**Studio**: PdfImportDialog, SourceMetadataForm, JobProgress, QualityReport, PdfViewer, PageThumbnails, PageTextPanel, PageQualityBadge, PageReviewActions, PageRangeMapper, ReviewQueue, ContentEditor (per type), QuestionEditor (4 options + correct radio + media), ValidationPanel, ApproveChecklist, SourceRefPicker, MediaUploader, MediaPreview, RevisionHistory (diff), AuthoringExportForm, ImportDryRunReport.

**Settings**: ProfileForm, AppearanceForm (theme, reduce motion, low stimulation, text size), StudyPrefsForm, ExamPresetEditor, LinksEditor, BackupPanel, RestoreWizard, DemoContentToggle.

Each feature component is presentational and receives view-models. Data fetching happens in server pages, and mutations go through actions. That keeps components testable and the database out of the client.

---

## 10. Implementation phases

Each phase ends with: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:e2e` (where relevant) and `npm run build`. The actual results are reported, the app is run and inspected in the browser on mobile and desktop widths, and the phase gets your review before the next one starts.

| # | Phase | Deliverables | Acceptance criteria |
|---|---|---|---|
| **1** | Foundation | `git init`; Next 16 + TS strict + Tailwind 4 + shadcn base; tokens, fonts, light/dark, reduced motion; AppShell (mobile + desktop nav); UI primitives incl. DisabledAction; `ne.ts` + `fill()`; `src/lib/dates` (Asia/Kathmandu + **BS alongside AD**, tested); Zod `env.ts`, `logger`, `clock`; SQLite + Drizzle + migration workflow with **health table only**; `/api/health`; error/not-found pages; `.env.example`, `.gitignore`, README, scripts, `npm run check`; Vitest + Playwright setup; e2e "every control works or is disabled with reason" audit + axe | `npm run dev` starts at 127.0.0.1:3000; health shows DB OK; all checks pass; Lighthouse a11y ≥ 95 on shell |
| **2** | Designed screens | Polished screens for dashboard, study, vocabulary, grammar, listening, exam centre, revision, progress, studio, settings, using typed view-models fed by clearly labelled **DEMO** fixtures; unavailable actions use DisabledAction | Reviewed visually in browser at 375/768/1280 px in both themes; e2e control audit passes on every page |
| **3** | Database & domain core | Full core schema + migrations; repositories; Zod DTOs; pure domain modules for scoring, timer, composition, validation, workflow (unit-tested); DEMO seed (original, `origin='demo'`, badge "डेमो"); JSON backup v1 export/import for content + progress; ZIP full backup | Repository + domain tests green; backup → wipe → restore round-trip test; no ORM row type is imported in a client file (lint rule) |
| **4** | PDF source library | Streaming upload + `npm run import:pdf` CLI; sniff, hash, dedupe, metadata/licence form; extraction in a worker thread (PDF.js + CMaps) with progress & resume; quality classifier incl. `blank`; range-request viewer + text panel + cached thumbnails; page review actions; generic structure mapper; **book profile + `propose_structure`** (chapters, page kinds, track markers); page search (FTS) | Synthetic fixtures: Korean text page → correct NFC Hangul; image-only → `no_text`; PUA/garbled → `garbled`. **Your book:** imports in ~1 min with live progress; 0 garbled; pp. 350/385/388 `blank`; 30 chapters + preliminary units proposed with correct ranges; three track markers per chapter; viewer opens p. 200 without downloading the whole file; restart mid-job resumes |
| **5** | Content studio & audio | Drafts from the vocabulary index, grammar headings, dialogues, pronunciation/culture titles; draft from selection; editors for all content types; validation panel; review/approve checklist/publish/reject/revise; revisions + diff; audit log; media upload/attach/preview; **HRDK MP3 import + track mapping**; per-chapter authoring packages + `README-AUTHORING.md`; content-package import with dry run | ~1,150 vocabulary drafts, each with a page and lesson; a draft cannot be published while a hard rule fails (e.g. Nepali meaning missing); source-origin items without a page ref are blocked; import marks everything draft; MP3s map to pages by track with mismatches listed; audit shows who/when/what |
| **6** | Study centre (published content only) | Learning path, lesson pages with source badges, dictionary with Korean search (FTS trigram + initial-consonant search + short-word fallback), grammar pages, dialogue player, translation & romanization toggles, lesson progress + Continue | Drafts never appear in learner views (tested); every source-based item links to its page; audio plays only on tap |
| **7** | **UBT exam simulator** (MVP complete) | Templates/presets in Settings; composition with readiness; attempt engine (server deadlines, save with seq, finalise on expiry, idempotent submit); UBT screen + palette + keyboard; ListeningPlayer with play limits and error/retry; results, review, history; practice modes; mistakes + SRS hooks | Full mock = exactly 20R/25 min + 20L/25 min (tested); refresh/close/reopen resumes with correct remaining time; answers after deadline rejected; double submit gives one result; network audit shows no answers before submit; works at 375 px |
| **8** | Revision & SRS | FSRS scheduler wrapper, review queue, flashcards both directions, rating UI, mistakes notebook (practise only mistakes, resolution rule), bookmarks, custom lists, daily review | Scheduler unit tests (Again sooner than Good, due dates persist across restart); exam mistakes appear in the queue |
| **9** | Games, Hangul & pronunciation | Matching, choose-picture, fill-blank, sentence ordering, listening ID, dictation (IME-safe comparison), Hangul chart/syllable builder/keyboard, pronunciation drills, daily challenge | Games use published content only and feed review logs; dictation passes Korean IME composition tests |
| **10** | Dashboard, analytics, motivation | Real-data dashboard, weekly activity, score history, R/L accuracy, weak-area recommendations, XP/levels/badges/goals with caps, countdown (Asia/Kathmandu), `METRICS.md` + in-app explanations | Empty states for a new learner; analytics unit-tested with fixed datasets; streak correct across the Kathmandu midnight boundary |
| **11** | Offline/PWA & deployment prep | Service worker for app shell + learner-selected lessons/audio, offline indicator, safe write queue; `DEPLOYMENT.md` (PostgreSQL schema port, object storage, auth, migrations, backups, HTTPS, privacy, licensing review) | Reloading offline shows cached lessons honestly; no private file is cached unless the learner chose it |
| **12** | QA audit & polish | Prompt 9 audit: controls, Unicode, traceability, draft separation, timers, audio across Chromium/Firefox/WebKit, responsive, a11y, security, performance with a 10k-question synthetic bank | All checks pass; `KNOWN_LIMITATIONS.md`; final run/backup instructions |

**MVP = Phases 1–7.** The guide's order is kept so trustworthy content exists before the exam engine is polished. The exam domain logic (scoring, timer, composition) is written and unit-tested early in Phase 3, so Phase 7 is mostly UI and integration.

---

## 11. Technical risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **`better-sqlite3` native build on Node 26 / Windows** | Install fails without prebuilt binary | Verify prebuilt in Phase 1. Fallbacks: Node's built-in `node:sqlite` driver or `@libsql/client` (both Drizzle-supported) behind the same repository layer |
| **SQLite file in a OneDrive-synced folder** | Corruption/locking | Startup check warns if `DATA_DIR` is under OneDrive; README recommends a non-synced path |
| **Korean extraction without CMaps** | Empty or mojibake text | Always pass `cMapUrl`/`cMapPacked`; fixture test with a CID-font Korean PDF |
| **Broken font encodings** (text layer exists but maps to wrong glyphs or PUA) | Silent garbage looks "extracted" | Garbled classifier (PUA, U+FFFD, jamo ratio, mojibake patterns); per-page human confirmation; never auto-publish |
| **Decomposed jamo / NFD Hangul** | Search and duplicate checks fail | NFC normalisation at ingest and on every Korean input; tests |
| **Reading order in multi-column/table layouts** | Text order wrong | Keep positioned items; column clustering; reviewer sees the PDF side by side; manual correction |
| **Scanned pages** | No text | Flag `no_text`/`needs_ocr`; OCR deliberately out of scope unless you approve an optional local engine later |
| **pdf.js worker/bundling in Next 16 (Turbopack)** | Viewer fails to load | Copy worker + cmaps to `public/pdfjs` via postinstall script; load worker by URL; e2e renders a page |
| **Large uploads via Server Actions** | Body limit errors | Upload through streaming route handlers, not actions |
| **RSC payload leaking answers** | Exam integrity broken | Public DTOs only; lint rule + e2e network/HTML audit |
| **Timer drift, background-tab throttling, sleep, clock changes** | Wrong remaining time, unfair expiry | Server deadlines + offset; compute from deadline each tick; re-sync on visibility; server finalises expired attempts |
| **Audio:** autoplay policies, Safari Range requirement, decode errors, missing files | Listening unusable | User-initiated play only; Range-capable route; `error`/`stalled` handling with Nepali message + retry; failed plays not counted; e2e with aborted audio request |
| **Listening content availability** | Full mock cannot run without 20 published listening questions with audio | Readiness gating with a clear reason. Listening questions are original questions over official HRDK tracks/clips, so the full mock becomes available once the MP3s are imported and the first ~20 listening questions are reviewed. Demo listening items use a committed **non-speech test tone** and are labelled as such, so the engine works before then. |
| **303 MB PDF** in browser and server | Slow viewer, memory spikes, blocked requests | Range requests (`disableAutoFetch`, chunked) in the viewer; extraction in a worker thread; one document processed at a time; thumbnails cached |
| **Audio-to-track mapping errors** | Wrong audio on a dialogue or question | Mapping is proposed, never applied silently; the review screen plays the track beside its page; questions store the asset ID plus the track number for re-checking |
| **English glosses leaking into Nepali fields** | Learners see English, not Nepali | `gloss_en` is a separate field; validation requires Devanagari in Nepali fields and warns when a Nepali field is mostly Latin |
| **Only Volume 1 supplied** | Workplace/safety Korean (a large exam area) is thin | Shown honestly in the learning path; the profile system supports adding a workplace volume later; original workplace-safety questions are clearly marked as not textbook-based |
| **BS date conversion** | A wrong date shown is worse than none | One wrapped library; tests against official calendar pairs; AD-only fallback outside the supported range |
| **Mixed-script rendering on Windows/Android** | Broken conjuncts, tofu, awkward line breaks | Self-hosted Noto fonts with `lang` selectors; `keep-all` for Korean; visual checks with a stress-test string page in dev |
| **Korean IME in typing/dictation** | Premature answer checks mid-composition | Ignore input during `compositionstart…end`; compare NFC + jamo-disassembled forms |
| **Copyright of the textbook and audio** | Distribution risk | Licence and permission fields, verbatim-overlap warning, attribution in the content manager; authoring exports stay in `data/` (git-ignored); online distribution blocked until permission is recorded |
| **Exam format drift** (marks, quotas, UBT rules) | Outdated simulation | Everything is in DB-backed presets with `verified_at`; Settings shows "last verified" |
| **Migration to PostgreSQL** | Rewrite risk | Portable conventions, repository interfaces, JSON export as a migration path, FTS isolated in one search module (`pg_trgm` later) |
| **LAN exposure** of studio/backup | Others on Wi-Fi alter data | Bind to 127.0.0.1 by default; explicit `dev:lan` |
| **Next 16 Cache Components + sync SQLite** | Build errors / stale data | `await connection()` + `<Suspense>` pattern from CLAUDE.md; read the version-matched docs in `node_modules/next/dist/docs/` |

---

## 12. Testing strategy

### 12.1 Unit (Vitest, `tests/unit`), pure domain
- Exam: composition per preset (20/20, quotas, shortfall reporting), scoring in hundredths (100 total, section split), the timer remaining-time function (throttling, offset, negative clamp), the state machine (illegal transitions rejected).
- Content: the 4-options / 1-correct / no-duplicates rules, media references, Hangul/Devanagari presence, verbatim overlap, workflow transitions.
- PDF: the quality classifier on synthetic text samples, NFC normalisation, reading-order sorting.
- SRS: FSRS wrapper (Again < Hard < Good < Easy intervals, lapses, due ordering), mistake resolution rule.
- Progress: streaks across the Asia/Kathmandu midnight boundary, XP caps and idempotency, goals, analytics on fixed datasets.
- i18n: `fill()` with Devanagari digits; every `ne.ts` key used, none missing (type-level and a test).
- Schemas: content-package v1 and backup v1 accept good data and reject bad.

### 12.2 Integration (Vitest, temp SQLite per test file, fake clock)
- Repositories (CRUD, FK behaviour, unique constraints, FTS search incl. 1–2 character Korean words).
- Extraction job on generated fixtures: a Korean text page, an image-only page, a garbled page, an error page; resume after a simulated crash; duplicate-hash rejection.
- Attempt lifecycle: start → save (stale seq ignored) → section expiry → late answer rejected → submit twice → one result; recovery of an expired attempt on load.
- Content import dry-run/commit, idempotent re-import, everything forced to draft.
- Backup export → wipe → restore equality check; corrupt or partial backups rejected without touching existing data.
- Audio/media upload sniffing (rejects a renamed `.exe` as `.mp3`).

### 12.3 End-to-end (Playwright, `npm run test:e2e`, port 3100, `DATA_DIR=./data-e2e`)
- Projects: desktop Chromium, mobile (Pixel-class) Chromium, WebKit for audio/Range.
- **Control audit** on every route: each button/link works or is disabled with a visible reason (`aria-describedby`). Axe has no serious violations. Keyboard-only navigation of shell and exam.
- Full mock with `page.clock` + server test clock (test-only endpoint enabled solely when `E2E=1`): answer, mark, navigate, section auto-transition at 25:00, submit confirmation, results, review explanations with source refs.
- Refresh mid-exam → same position/answers/remaining time.
- Answer privacy: intercept all responses + HTML during an attempt; assert no correct-option markers or explanations.
- Audio: route-abort the audio file → error state + retry; play limit honoured; no autoplay.
- PDF: upload fixture → progress → page view shows Hangul; flagged page shows warning and no fabricated text.
- Studio: create a draft → validation blocks publish → fix → approve → appears in study; draft never visible to learners.
- Backup download → reset → restore → progress back.
- Theme toggle + reduced motion respected.

### 12.4 Seed and fixture strategy
- `scripts/make-fixtures.ts` generates PDFs with `pdf-lib` + `@pdf-lib/fontkit`, embedding a Noto Sans KR subset to get a real Korean text layer, plus an image-only page and a deliberately broken-encoding page. Fixtures are small, original and committed.
- `seed-demo.ts`: about 40 vocabulary items, 6 grammar patterns, 2 dialogues, 1 demo lesson, and **40+ original demo questions (≥ 20 reading, ≥ 20 listening)** so the full mock works end to end before real content exists. Demo listening items use a short committed non-speech test tone, not Korean speech. Everything is `origin='demo'` with a visible "डेमो" badge, can be removed with one click in Settings, and never claims to come from your book.
- **Real-book checks (opt-in):** `npm run test:book` with `BOOK_PDF="D:\Study\EPS-TOPIK new book.pdf"` runs extraction and profile matching on your actual file. It asserts what was measured in §1.4: 388 pages, 0 garbled, the blank pages, 30 chapters at the expected ranges, three track markers per chapter, and ~1,150 index entries. The book never enters the repo, so this suite is skipped when `BOOK_PDF` is unset.
- A synthetic 10k-question generator for performance tests (Phase 12).

---

## 13. Proposed CLAUDE.md changes

The existing CLAUDE.md is concise and already matches this plan. I suggest these additions in Phase 1 (not applied yet):
1. Under *Commands*: `npm run dev:lan` (LAN testing, with a warning), `npm run seed:demo`, `npm run fixtures`, `npm run import:pdf -- "<path>"`, `npm run import:audio -- "<folder>"`, `npm run test:book` (needs `BOOK_PDF`).
   Under *Gotchas*: "PDF.js `cMapUrl`/`standardFontDataUrl` need forward slashes and a trailing slash on Windows." and "The textbook is Korean + English only; `gloss_en` is never Nepali."
2. Under *Code map*: `src/server/jobs` (DB-backed job runner), `src/domain/schemas` (DTOs, content package, backup). Note that server actions live in colocated `actions.ts` files and call services only.
3. Under *Engineering*: "Pass only Zod public DTOs to client components during exams. Full question rows must never be props." and "Marks are integer hundredths."
4. Under *Gotchas*: "Upload binaries through route handlers, not Server Actions." and "Keep DATA_DIR out of OneDrive-synced folders."

---

## 14. Decisions and what is still needed

The original open questions are all answered (see *Decisions recorded* at the top). Still needed, but none of it blocks Phases 1–4:

1. **HRDK MP3 files.** Needed by Phase 5. Download the textbook audio from the HRDK standard-textbook page into a folder such as `D:\Study\EPS audio` and give me the path. I won't download anything on your behalf unless you ask.
2. **Permission record.** Keep a copy of your permission (email or letter) somewhere safe. The app records your confirmation; before any **online** distribution, the licence must be re-checked for that use.
3. **Nepali review.** The book has no Nepali, so every Nepali meaning and explanation will be drafted and then reviewed. A fluent Nepali reviewer (you or someone you trust) approves content in the studio before learners see it.
4. **Book exercises.** By default the book's own Reading/Listening exercises stay in the book (lessons link to them, with their audio). Say so if you want them imported verbatim as practice items under your permission.

Once you approve, I will start **Phase 1 only**, then stop for your review.
