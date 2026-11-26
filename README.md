# EPS-TOPIK कोरियाली — Korean-to-Nepali study & mock-exam app

A local-first, Nepali-first web app for EPS-TOPIK preparation: textbook-based lessons, spaced
revision and a UBT-style mock exam. It runs entirely on your own computer: no account, cloud
service or API key is needed.

> Independent study tool. Not affiliated with the Government of Nepal, the EPS Korea Section or
> HRD Korea. Mock scores are practice feedback only.

**Status:** all 12 planned phases built (2026-11-26). The app runs on original demo content until you import, review and publish your textbook content in Studio. What is not done yet is listed in [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md); the build history is in [`docs/DEVELOPMENT_PLAN.md`](docs/DEVELOPMENT_PLAN.md).

## Requirements

- Node.js 24 or newer (developed on Node 26 LTS; see `.nvmrc`)
- npm (the only package manager used)
- Windows, macOS or Linux. Windows uses the prebuilt SQLite binary, so no Visual Studio Build
  Tools are needed.

## First-time setup (Windows PowerShell)

```powershell
cd C:\Users\ADMIN\eps-app
```

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

Editing `.env.local` is optional. The defaults store everything in `.\data`.

## Run the app

```powershell
npm run dev
```

Open <http://127.0.0.1:3000>. The database is created and migrated automatically on first use.

For the fast production server:

```powershell
npm run build
```

```powershell
npm run start
```

Both servers listen on `127.0.0.1` only. To test on a phone over trusted Wi-Fi, use
`npm run dev:lan`, which prints a warning because everyone on that network can reach the app.

## Everyday use

1. Start the app with `npm run build` once after each update, then `npm run start`, and open
   <http://127.0.0.1:3000>. (`npm run dev` also works, but it is slower and has no offline support.)
2. Stop it with <kbd>Ctrl</kbd>+<kbd>C</kbd> in that terminal. Your progress is saved in the
   database as you go, so it is still there after a restart or a browser refresh. An exam in
   progress resumes where you left it, with the time the server kept.
3. **Back up regularly:** Settings → *डाटा र ब्याकअप* → JSON backup (progress and content) or full
   ZIP (also the PDFs and audio). Keep copies outside this computer, for example on a USB drive.
4. **Restore:** a JSON backup can be restored in Settings. For a ZIP, or if the app won't start,
   stop the app and run `npm run backup:restore -- "<path to backup>"` to check the file, then
   repeat with `--yes` to restore it. Every restore is checked in full first and keeps a safety
   copy of the current data in `data/backups/`. Details: [`docs/BACKUP_RESTORE.md`](docs/BACKUP_RESTORE.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on 127.0.0.1:3000 |
| `npm run dev:lan` | Development server reachable from your network (trusted Wi-Fi only) |
| `npm run build` / `npm run start` | Production build / production server on 127.0.0.1:3000 |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types and run the TypeScript checker |
| `npm run test` | Vitest unit + integration tests |
| `npm run test:e2e` | Production build, then Playwright (desktop + mobile) on port 3100 with `DATA_DIR=./data-e2e` |
| `npm run check` | lint + typecheck + test + build |
| `npm run db:generate` | Create a migration after editing `src/server/db/schema.ts` |
| `npm run db:migrate` | Apply migrations now (the app also does this automatically) |
| `npm run backup:restore -- <file> [--yes]` | Check, then restore a JSON or full ZIP backup (stop the app first) |
| `npm run import:pdf -- "<file.pdf>" [--title …] [--edition …] [--permission permitted]` | Import a textbook PDF from the terminal and extract its text (fastest for large files) |
| `npm run import:audio -- "<folder>" --document <id> [--permission permitted] [--track-pattern REGEX]` | Import a folder of audio files (e.g. the HRDK textbook MP3s) and propose which page each track belongs to |
| `npm run test:book` | Opt-in check against your own textbook PDF: set `$env:BOOK_PDF` first; asserts page/quality/structure counts only |

The first `npm run test:e2e` on a new machine may need the browser installed:

```powershell
npx playwright install chromium
```

## Where your data lives

Everything is stored under `DATA_DIR` (default `.\data`):

```
data/
  db/app.sqlite      SQLite database (WAL mode)
  sources/           imported textbook PDFs (Phase 4)
  media/             audio and images (Phase 5)
  backups/           full backups, safety snapshots before restores
```

- `data/` is excluded from Git and is never served as public static files.
- **Do not put `DATA_DIR` inside OneDrive, Dropbox or another synced folder**, because syncing can
  corrupt SQLite files. Settings → System status warns if it is.
- Back up from **Settings → डाटा र ब्याकअप** (JSON, or a full ZIP with PDFs and audio). Restoring a
  JSON backup works in the app; full ZIP restores run from the terminal. See
  [`docs/BACKUP_RESTORE.md`](docs/BACKUP_RESTORE.md).

## Importing a textbook PDF

1. **In the app:** Content Studio → *PDF आयात गर्नुहोस्* → choose the file, fill in the title,
   edition, permission and licence note → *आयात सुरु गर्नुहोस्*. The upload shows progress, then
   text extraction runs in the background with a live page counter (about a minute for the
   388-page textbook).
2. **From the terminal** (faster for very large files; the app may be running or stopped):

   ```powershell
   npm run import:pdf -- "D:\path\book.pdf" --title "…" --edition "2024" --permission permitted
   ```

The original file is copied to `data/sources/<id>.pdf` (never served by path) and never changed.
Importing the same file twice is detected by its SHA-256 hash. Every page gets a quality flag —
`ok`, `low_text`, `blank`, `no_text` (image only, maybe scanned), `garbled` or `error` — and
flagged pages are listed for review. Unreadable text is never guessed: a reviewer can mark a
page *needs OCR*, *ignored*, or type the visible text by hand (stored separately and labelled as
manual). The page viewer loads only the byte ranges a page needs. For the supplied textbook a
book profile proposes 4 preliminary units + 30 chapters, page kinds and audio-track pages;
applying it creates **draft** lessons that need Nepali titles and review before learners see them.

## From textbook to published content

1. **Structure:** on the document page open *अध्याय र पाठ संरचना* and apply it. This creates draft
   chapters and lessons and sets every page's kind.
2. **Drafts:** on the document page, *शब्दसूचीबाट शब्द ड्राफ्ट बनाउनुहोस्* turns the vocabulary
   index into word drafts (Korean, English gloss, page and lesson; Nepali empty), and *व्याकरण,
   संवाद र संस्कृति ड्राफ्ट बनाउनुहोस्* makes grammar/dialogue/culture drafts from the section pages.
   Re-running never touches items that are already in review or published.
3. **Write the Nepali:** edit drafts in Studio → *सामग्री*, or download a lesson's **authoring
   package** from the structure page (its pages, drafts and the authoring rules), fill it offline
   (for example with Claude Code) and import it back in Studio → *सामग्री*. Every import is checked
   first (dry run) and always lands as drafts.
4. **Review:** each editor shows validation in Nepali (missing Nepali, no page reference, copied
   source text…). Items go draft → review → published; publishing needs the reviewer checklist.
   Published items are changed through a revision that replaces them only when approved.
5. **Audio:** import the HRDK MP3 folder (`npm run import:audio`, or Studio → *अडियो*). Track numbers
   come from file names and are matched to the pages that print them; confirm the proposal and the
   audio is attached to the dialogue drafts on those pages. Audio never plays automatically.

## Mock exams (UBT style)

Exam centre (*परीक्षा*) offers the full mock (Reading 20 questions / 25 min, then Listening 20 / 25 min,
100 marks), each section alone, mixed practice, practice by lesson and *my mistakes*. The exam screen
works like the tablet test: one question at a time, a question palette, keyboard keys (1–4 answer,
←/→ move, M mark), a countdown from the server's clock, and listening audio that plays only when you
press Play (two plays per question, a failed load is not counted). Every answer is saved at once;
closing the browser and coming back resumes with the same remaining time. Answers, translations and
explanations stay on the server until you submit. Results show marks per section and question type,
and every question with the correct answer, a Nepali explanation, the listening transcript and its
source page. Wrong answers go to *my mistakes* and leave it after two correct answers in a row.

Until your own questions are written and published, a labelled **demo** bank of 40 original
questions keeps the exam usable. Its listening audio is a generated placeholder tone, **not speech**:
import the HRDK MP3s and write listening questions for real practice. Scores are mock scores only.

## Revision (spaced repetition)

*दोहोर्‍याइ* schedules reviews with FSRS (`ts-fsrs`). Up to 10 new published words are introduced per
Kathmandu day (Korean→Nepali first; the Nepali→Korean card joins once a word has graduated), and
every question answered wrongly in an exam becomes a review card too. Rate each card Again / Hard /
Good / Easy (keys 1–4); each button shows when the card will come back. Words and questions can be
bookmarked, and personal word lists can be sent into review. The daily limit and session size are in
`src/config/revision.ts`.

## Games, Hangul and pronunciation

*दोहोर्‍याइ → खेल* has short games built only from published content: matching, meaning quiz,
fill-in-the-blank (from example sentences that contain the exact word), sentence ordering (from
published example sentences and dialogue lines), Korean typing and a daily challenge (the same 10
questions all day). Wrong answers add words to review. *अध्ययन → हङ्गुल* has the alphabet (approximate
Nepali sound hints are optional and off by default), the seven final-consonant sounds, a syllable
builder and an on-screen Korean keyboard for learners without one installed. *उच्चारणका नियम* teaches
six sound-change rules with examples checked against the standard pronunciation.

## Dashboard and progress

The home dashboard and *प्रगति* use only your recorded activity: study minutes (lessons, reviews,
games and exams), streaks by Kathmandu calendar day, mock scores, accuracy by section and question
type, words mastered, XP and level, milestone badges and up to three suggestions for what to do next.
A new learner sees honest empty states. Every figure is defined in
[`docs/METRICS.md`](docs/METRICS.md) and in the app (*यी अङ्क कसरी निकालिन्छन्?*).

## Offline use and installing the app

In a production build (`npm run build && npm run start`) opened at `http://127.0.0.1:3000` or
`http://localhost:3000`, the browser can install the app (manifest + icon) and a service worker adds
careful offline support:

- On a lesson page, *अफलाइनका लागि सुरक्षित गर्नुहोस्* keeps that lesson and its dialogue audio in this
  browser. Without a connection it still opens, with an offline banner, so a saved copy is never
  mistaken for live data. Other pages show an offline page listing the saved lessons.
- Nothing else is stored: no Studio pages, source PDFs, backups, exam traffic or other app data.
- Review ratings and game results made while offline wait in this browser for up to 7 days and are
  sent when the connection returns, at most once each (the app ignores a repeated result). Exams
  need the app to be reachable.
- `npm run dev` never uses the service worker. A LAN address over plain `http://`
  (`npm run dev:lan`) can't save lessons offline, because browsers allow service workers only on
  `localhost` or HTTPS.

Putting the app online later (PostgreSQL, object storage, accounts, HTTPS, licensing review) is
described in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Project layout

```
src/app          routes (App Router); (shell) group = pages inside the navigation shell
src/components   ui/ primitives · shell/ navigation · feature components
src/config       validated configuration (exam presets, official links, navigation)
src/domain       pure, framework-free logic and shared types
src/i18n         Nepali UI strings (ne.ts) and fill()
src/lib          client-safe helpers (dates incl. Bikram Sambat, numbers, preferences)
src/server       server-only: env, logger, clock, ids, storage, db, services
drizzle/         SQL migrations
tests/           Vitest unit + integration tests
e2e/             Playwright end-to-end tests
docs/            development plan and project documentation
```

## Exam format (default preset)

40 four-option questions, 100 marks, 50 minutes: Reading 20 questions / 25 minutes / 50 marks,
then Listening 20 questions / 25 minutes / 50 marks. Verified against the HRDK test-structure
page and the 2024 NEW standard textbook (p. 387) on 2026-11-22. The format lives in
`src/config/exam-presets.ts`, not in UI code.
