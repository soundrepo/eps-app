# EPS-TOPIK Korean-to-Nepali Study & Exam App
## Claude Code build guide and copy-paste prompts

**Product goal:** Build a polished, mobile-friendly EPS-TOPIK preparation web app for Nepali learners. The app runs locally on the user's computer first, saves data locally, uses a supplied PDF textbook as a traceable learning source, and is architected so it can later be hosted online.

---

# 1. Product decisions and verified exam facts

Use these official facts as the default exam configuration. Keep them in an editable settings/config table so they can be updated if HRD Korea changes the format.

- Standard EPS-TOPIK format: **40 multiple-choice questions, 100 marks, 50 minutes**.
- Reading: **20 questions, 25 minutes, 50 marks**.
- Listening: **20 questions, 25 minutes, 50 marks**.
- Questions are four-option multiple choice in the standard test guide.
- Reading question families include picture/situation description, vocabulary and grammar in context, practical information/signs, and reading comprehension.
- Listening question families include sounds/pronunciation and numbers, visual prompts, conversations, and short stories.
- The exam evaluates everyday communication, work-related Korean, Korean culture, and occupational safety/health.
- Nepal's 2026 EPS-TOPIK notice is labelled **UBT**. Build a UBT-style practice interface as the initial Nepal preset, but keep CBT/UBT presentation settings configurable.
- HRD Korea states its public sample questions are for learning the question types and difficulty. Questions have been confidentially developed from the standard textbook since 2013; do **not** claim that app questions will appear in the real exam.
- HRD Korea's 2024 revised standard textbook is divided into daily-life Korean and workplace Korean, with separate listening audio. HRDK's guidance lists vocabulary, grammar, dialogues, pronunciation, useful expressions, and culture/information as lesson components.
- The official selection is relative and depends on industry-specific minimum thresholds and ranking/selection numbers. Show a **mock-test score**, not a guaranteed pass prediction.

**Important content rule:** The app should generate original practice questions based on concepts, vocabulary, and learning objectives from the supplied source. Do not reproduce whole textbook pages or large blocks of copyrighted text. Store the source document, chapter, and page reference for every extracted item/question. Before distributing the app or source content online, verify the licence/permission for that exact PDF and its audio/images. Keep attribution and any licence restrictions visible in the content manager.

# 2. Recommended technology and local-first architecture

Ask Claude Code to use current stable compatible releases, not arbitrary old tutorial versions.

- **Framework:** Next.js App Router + React + TypeScript.
- **Styling:** Tailwind CSS + shadcn/ui (or an equally accessible component system).
- **Icons:** Lucide.
- **Forms/validation:** React Hook Form + Zod.
- **Database:** SQLite for local use, accessed only on the server through an ORM/repository layer. Prefer Drizzle ORM (or Prisma if Claude can justify a simpler, tested setup). Keep the schema and repository methods portable to PostgreSQL later.
- **PDF display/extraction:** PDF.js (`pdfjs-dist`) with page-level text extraction and page references. Detect text-poor/scanned PDFs and report them; do not invent extracted text. Make OCR an explicit optional step, not a silent assumption.
- **Charts:** a lightweight chart library such as Recharts.
- **Tests:** Vitest for unit/integration tests and Playwright for browser end-to-end tests.
- **Local execution:** Node.js LTS, package manager selected once (prefer pnpm), and `localhost` development server.
- **Future deployment:** separate database/storage configuration through environment variables; PostgreSQL-compatible data layer; no hard-coded local paths in business logic.

### Local-first rules

1. No account, cloud database, paid API, or AI API key is required for the first local version.
2. User progress, attempts, bookmarks, and review schedules persist after the browser closes.
3. Keep source PDFs, imported audio, generated assets, and the SQLite database in a local `data/` directory which is excluded from Git.
4. Add clear database backup/export and restore/import tools.
5. Add an optional offline/PWA phase after the core app works. Cache the application shell and explicitly selected lesson/audio content; show the sync/offline state honestly.
6. Avoid coupling the UI directly to the database. Use typed services/repositories so SQLite can later be replaced by PostgreSQL.
7. Keep secrets in `.env.local`, provide `.env.example`, and never commit keys or personal data.

# 3. Features to build

## A. Main dashboard

- Friendly Nepali-first welcome and a clear “Continue learning” action.
- Today's study plan with a small achievable target.
- Daily streak, total study time, vocabulary mastered, words due for review, recent mock scores, and weekly activity.
- Weak-area suggestions based on actual performance (for example: listening—numbers; reading—workplace signs).
- Exam countdown only when the learner enters an exam date; timezone is Asia/Kathmandu.
- Calm but motivating gamification: XP, streaks, levels, milestones, badges, weekly goals. Do not make the app noisy or childish.

## B. Study centre

- A structured learning path from Hangul/basics to daily-life Korean and workplace Korean.
- Chapter/topic pages linked to the source PDF and exact page numbers.
- Korean vocabulary with Nepali meaning, part of speech, example sentence, pronunciation/audio when available, favourites, and optional romanization toggle.
- Korean grammar patterns explained in natural Nepali, with form, meaning, example, common mistakes, and short practice.
- Dialogue study: Korean line, Nepali meaning, speaker labels, audio, replay, and hide/show translation.
- Pronunciation practice for Hangul sounds, batchim/받침, liaison, and number pronunciation.
- Work and safety vocabulary: tools, machines, signs, PPE, warnings, instructions, workplace actions, agriculture, manufacturing, construction and other source-supported categories.
- Korean culture and practical-life topics: transport, shopping, banking, hospital, public offices, workplace etiquette, and daily interactions where supported by the book.
- Hangul reading and typing practice; do not make romanization the default way to learn Korean.

## C. Revision and learning games

- Flashcards: Korean → Nepali and Nepali → Korean directions.
- Spaced repetition: review due words at the right time; wrong/ difficult items return sooner. Use a documented, tested scheduling algorithm such as FSRS or a simple Leitner system for the first release.
- Quick quiz, matching pairs, choose-the-picture, fill-in-the-blank, sentence ordering, listening identification, and short dictation.
- “Mistakes notebook” that collects wrong answers and lets the learner practise only those.
- Bookmark questions, save difficult words, and create custom word lists.
- Daily challenge and mixed review session.

## D. Exam centre

- Full mock test matching the default EPS-TOPIK timing and section split: Reading 20/25 minutes + Listening 20/25 minutes.
- Separate Reading-only and Listening-only practice.
- Topic/chapter/category practice, random practice, bookmarked practice, and wrong-question retry.
- UBT-style test screen: question number, progress indicator, four large answer options, section timer, next/previous navigation if desired, and question palette/status so learners can see answered/unanswered/marked items.
- Listening audio controls that work reliably: play/pause, replay, audio progress, and optional one-play exam simulation setting. Do not autoplay audio unexpectedly.
- In exam mode, hide Nepali translations, hints, and explanations until submission. In learning mode, allow translation and hints.
- Confirm before ending/submitting a test. Persist in-progress attempts so accidental refresh/close does not erase the test.
- Results: total mock score, Reading/Listening split, correct/incorrect/unanswered, time used, accuracy by topic, and detailed answer review with Nepali explanations and textbook page source.
- No fabricated pass probability. Explain that a mock score is practice feedback and actual selection cutoffs depend on official notices and selection rules.

## E. PDF source library and content studio (a key differentiator)

Build this carefully; do not treat the PDF as a single blob of text.

1. Local PDF import with drag/drop and file picker.
2. Store the original file locally and calculate a hash so duplicate imports can be detected.
3. Display the PDF in a viewer with page navigation and a side panel for extracted text.
4. Extract text page by page, preserving page number and reading order as much as possible.
5. Detect scanned/image-only pages, missing text, broken Korean characters, and extraction errors. Flag them for manual review/OCR; never hallucinate missing material.
6. Let the user map page ranges to book, volume, chapter, lesson, and topic. Support different book editions and revisions.
7. Extract candidate vocabulary, grammar patterns, useful expressions, dialogue text, pronunciation notes, and culture/workplace/safety topics into editable **drafts** where the PDF text supports reliable extraction.
8. Provide a content-authoring handoff: export selected page text plus exact source metadata in a clean package that I can give to Claude Code to draft original questions and Nepali explanations outside the running app; allow those reviewed JSON drafts to be re-imported into the app. Also support manual question authoring.
9. Every question draft must contain source document ID, page number(s), chapter/topic, question type, four options, one correct answer, Nepali explanation, and a note about the skill it tests.
10. Provide a review/edit/approve workflow. Nothing produced by extraction or AI-assisted authoring should be published automatically.
11. Include validation checks: exactly four options, one correct answer, no duplicate options, valid audio/image references, readable Korean, natural Nepali explanation, question has enough context, and no unsupported facts.
12. Allow manual attachment of images and MP3 files to questions/lessons. Official textbook audio can be assigned to a lesson or listening question if the user has permission to use it.
13. Keep an audit trail: who/when approved content, source edition, source page, content status, and revisions.
14. Content export/import as JSON for backups and future online migration.

**Do not require live AI generation for normal app use.** The first version should run without an LLM API. PDF.js extracts and organizes text; it does not magically create accurate pedagogical questions. Use Claude Code as an optional development-time authoring assistant to draft original questions from the exported page text, then import them as drafts for human review. Any future in-app AI content generator should be optional, require user review, and keep API keys server-side.

## F. Nepal-specific support

- Complete Nepali-first interface, with a toggle for English if useful; Korean remains the learning/test language.
- Use natural, consistent Nepali translations, not rough word-for-word output.
- Correct Unicode Devanagari rendering and Korean Hangul font fallback; check mixed Korean/Nepali text on Windows and mobile.
- Local date/time uses Asia/Kathmandu.
- Useful links panel to the official Nepal EPS Korea Section and official HRD Korea EPS-TOPIK resources. Store links and “last checked” dates in editable admin settings; do not hard-code annual test dates.
- Optional exam-sector filters (manufacturing, agriculture/livestock, construction, etc.) only where the supplied or official content actually supports them.
- Clear note that the app is an independent study tool, not the Government of Nepal or HRD Korea.

# 4. Visual design direction — never make it feel like a boring PDF viewer

Create a memorable, premium education product, not a generic admin dashboard and not a direct copy of Duolingo or another app.

- Mobile-first, fully responsive, but excellent on desktop/laptop.
- Use a clean editorial layout: strong typography, spacious cards, clear information hierarchy, Korean typography for learning content, and Nepali typography for explanations.
- Suggested visual language: warm off-white or charcoal surfaces, one confident accent colour, restrained gradients, subtle progress rings, and illustrated category cards. Support light and dark themes.
- Dashboard should feel alive through progress, streak, “continue where you left off”, daily mission, and a weekly progress visual.
- Small purposeful motion only: correct-answer feedback, card transitions, progress animation, streak celebration. Respect reduced-motion settings.
- Use real learning visuals and diagrams for vocabulary/signs when licensed or created for the app. Avoid random stock imagery and decorative clutter.
- Large tap targets, visible focus state, keyboard navigation, sufficient contrast, readable text size, audio controls, and accessibility labels.
- Provide a settings option to reduce visual stimulation and animations.
- Avoid excessive popups, ads, forced sign-up, fake urgency, and distracting notifications.

# 5. Suggested data model

Ask Claude Code to design and migrate a relational schema covering at least:

- `SourceDocument`: title, edition, language, file path, checksum, licence/permission note, import date.
- `SourcePage`: document, page number, extracted text, extraction status, review status.
- `Chapter` / `Lesson`: book, volume, chapter number, title, section, page range, topic tags.
- `VocabularyEntry`: Hangul, Nepali meaning, part of speech, romanization (optional), example Korean, example Nepali, audio asset, source page, tags.
- `GrammarPattern`: pattern, Nepali explanation, usage/form, Korean example, Nepali translation, source page, tags.
- `AudioAsset` and `MediaAsset`: local relative path, file type, duration, attribution/licence, linked lesson/question.
- `Question`: section, subtype, Korean prompt, optional Nepali translation (study mode only), image/audio asset, four options, correct option, Nepali explanation, difficulty, tags, source document/page, status (draft/review/published), version.
- `TestTemplate`: section composition, timer, number of questions, scoring configuration, exam mode preset.
- `TestAttempt` and `AttemptAnswer`: started/submitted timestamps, question snapshot, answer, correctness, time spent, marked/reviewed state, score.
- `UserProfile` / local learner settings, `StudySession`, `WordProgress` (spaced-repetition schedule), `Bookmark`, `DailyGoal`, `Achievement`.

Use stable IDs, foreign keys, indexes for search/filter operations, and migrations. Keep correct answers server-side until the attempt is submitted.

# 6. How to start Claude Code

In Windows PowerShell:

```powershell
mkdir eps-nepali
cd eps-nepali
claude
```

Copy both downloaded files (`CLAUDE.md` and this guide renamed to `BUILD_GUIDE.md`) into the project root. Use Claude Code's Plan mode first (`/plan` or Shift+Tab to Plan mode, depending on your installed version). Ask it to inspect the requirements and produce a phased plan before writing code. Create a project-root `CLAUDE.md` containing the product rules, stack, commands, data/content rules, and testing expectations. Claude Code automatically reads project instructions from `CLAUDE.md` in the project. Keep it concise and put detailed workflows in separate docs when needed.

**Do not ask Claude to build the entire app in one huge prompt.** Work phase by phase. After every phase, run the app, inspect it in a browser, run tests, and fix bugs before moving on.

---

# 7. Copy-paste prompts for Claude Code

## Prompt 0 — Plan the project before coding

```text
We are building a premium EPS-TOPIK preparation web application for Nepali learners. It must teach Korean through Nepali and provide a realistic Nepal-focused EPS-TOPIK UBT-style practice experience. It must run locally first with persistent local data, without requiring a paid API or cloud account, and be architected for possible online deployment later.

Read `BUILD_GUIDE.md` and `CLAUDE.md` in the repository root. Treat the build guide as the detailed product specification. Do not code yet. First:
1. Inspect the current repository (if any) and available environment.
2. Recommend a modern, stable stack for a local-first web app: Next.js App Router, TypeScript, Tailwind, accessible UI components, SQLite, a portable database layer, PDF.js, and automated tests. Explain any change you recommend.
3. Propose the architecture, routes, major components, database entities, data flow, and local file-storage strategy.
4. Propose a phased implementation plan with acceptance criteria for each phase.
5. Identify technical risks around Korean/Nepali Unicode, PDF text extraction, scanned PDFs, listening audio, test timers, local persistence, and later migration to a hosted database.
6. Define a test strategy and a realistic seed-data strategy.
7. Create a concise proposed CLAUDE.md, but do not start building the app until I review the plan.

Non-negotiable product rules:
- EPS-TOPIK default format: 40 four-option questions, 100 mock marks, 50 minutes; Reading 20/25 minutes and Listening 20/25 minutes.
- Nepal's current 2026 notice is UBT. Use UBT-style UI as the Nepal preset; keep format/configuration editable.
- Public sample questions are learning examples, not guaranteed real exam questions. Never claim our generated questions will appear in the real exam.
- Every imported vocabulary item, grammar entry, explanation, and practice question must be traceable to source document + page(s) where applicable.
- All extracted/AI-assisted content starts as draft and requires review before publication.
- Korean questions/options remain Korean in exam mode. Hide Nepali translations/hints until answer review. Nepali explanations are available in study/review mode.
- The normal app must work without an LLM API key. Do not hardcode API keys.
- User data and source PDFs stay local by default. Exclude data/ and private uploads from Git.
- Do not invent content from unreadable PDF pages. Flag them for manual review.
- Design must be attractive, motivating, accessible, mobile-first, and not boring or childish.

Now produce the plan and ask for review. Do not implement before I approve.
```

## Prompt 1 — Scaffold and project foundation

```text
Implement Phase 1 only, based on the approved plan.

Set up the project with the agreed stack and current stable compatible dependencies. Create:
- app shell, routing, typed configuration, and environment handling;
- responsive navigation and design tokens;
- reusable accessible buttons, cards, dialogs, tabs, progress indicators, and form components;
- light/dark theme support;
- SQLite connection and migration workflow, but only the initial health-check schema;
- logging and friendly error states;
- `.env.example`, `.gitignore`, README, and project-root CLAUDE.md;
- lint, typecheck, unit-test, and build scripts.

Do not add fake product features or placeholder buttons that do nothing. Seed only clearly labelled demo data. Verify the project runs locally and all checks pass. Tell me the exact PowerShell commands to run it.
```

## Prompt 2 — Design the real application UI

```text
Implement the approved visual design and main navigation before building complex features.

Create polished responsive screens for:
- dashboard;
- study centre;
- vocabulary;
- grammar;
- listening practice;
- exam centre;
- mistakes/revision;
- progress/analytics;
- source library/content studio;
- settings.

Use Nepali as the default interface language and support Korean Hangul throughout. Design a premium, welcoming education product with clear typography, elegant spacing, useful visual learning cards, subtle purposeful motion, and excellent mobile layouts. Add light/dark themes, reduced-motion support, keyboard focus states, and accessible labels.

Use realistic sample content only where clearly marked as demo. Ensure every interactive control works or is visibly disabled with an explanation. Do not proceed to the next phase until the screens have been run in the browser and visually reviewed.
```

## Prompt 3 — Database and content domain

```text
Implement the full database schema from the approved data model. Include source documents/pages, chapters/lessons, vocabulary, grammar, audio/media assets, questions/options, test templates, attempts/answers, local learner profile/settings, study sessions, word progress, bookmarks, daily goals, and achievements.

Requirements:
- use stable IDs, relationships, indexes, migrations, and runtime validation with Zod;
- keep database access in server-side repositories/services, never directly in client components;
- keep SQLite as the local provider while keeping the repository API portable to PostgreSQL;
- keep local source files under a configurable data directory outside public/ and ignored by Git;
- create seed content clearly labelled DEMO, never pretending it came from the user's book;
- add JSON backup/export and restore/import for learner progress and content;
- do not return correct answers to the browser during an active exam attempt.

Write unit tests for schema validation and core repository operations. Run migrations, lint, typecheck, tests, and build.
```

## Prompt 4 — PDF import and source-grounded content studio

```text
Build the PDF Source Library and Content Studio as a first-class feature.

I will put my EPS-TOPIK PDF textbook into the app. Create a secure local import workflow that:
1. accepts PDF files, stores them outside public/, records checksum/edition/title/licence notes, and detects duplicates;
2. displays the PDF with page navigation and page-specific extracted text;
3. extracts text page by page while preserving page numbers and Korean Unicode;
4. detects scanned/image-only pages, extraction failures, garbled Korean, and low-text pages, and flags them clearly rather than inventing text;
5. lets me assign page ranges to book volume, chapter, lesson, and topic;
6. creates editable draft vocabulary, grammar, useful expressions, dialogues, pronunciation notes, and topic summaries;
7. creates original practice-question drafts using source concepts, not large verbatim copied passages;
8. stores source document ID, exact page(s), chapter/topic, tested skill, difficulty, and Nepali explanation for every draft;
9. provides review, edit, approve, reject, and publish actions;
10. validates each multiple-choice question has exactly four distinct options and exactly one correct answer;
11. supports attaching images and audio files manually and previewing them;
12. supports importing/exporting reviewed content as versioned JSON.

The app must not require any online LLM for PDF import or normal use. Do not silently use OCR or invent content on scanned pages. Build tests with a small synthetic PDF fixture and a PDF containing Korean Unicode if available. Tell me exactly where to put my PDF and how to run the import.
```

## Prompt 5 — Vocabulary, grammar, lessons, and revision

```text
Implement the study experience using approved/published content only.

Build:
- chapter/lesson learning path;
- Korean-to-Nepali and Nepali-to-Korean vocabulary cards;
- searchable offline dictionary with filters and favourites;
- optional romanization toggle, never the default;
- grammar lessons explained naturally in Nepali with Korean examples;
- dialogues with speaker labels, audio replay, and hide/show Nepali translation;
- pronunciation and Hangul practice;
- work/safety/culture categories where the source supports them;
- flashcards, matching, choose-picture, fill-blank, sentence ordering, and listening quiz games;
- spaced repetition with a documented scheduling algorithm and persistent due dates;
- mistakes notebook, bookmarks, and daily review queue.

Every lesson and learning item should link to its source book/chapter/page when known. Add tests for progress updates and spaced-repetition scheduling. Make the experience engaging without excessive animation or childish gamification.
```

## Prompt 6 — EPS-TOPIK UBT exam simulator

```text
Implement the full exam centre and UBT-style mock-test experience.

Default exam template:
- 40 questions total;
- Reading 20 questions / 25 minutes;
- Listening 20 questions / 25 minutes;
- 100 mock marks total, evenly distributed unless a configurable official template says otherwise;
- four options per question.

Implement:
- full mock test, reading-only, listening-only, topic practice, random practice, bookmarked practice, and wrong-answer practice;
- exam screen with question number, section, timer, four answer options, answer state, question palette, mark-for-review, and navigation;
- reliable listening player with pause/replay and optional exam simulation playback restrictions;
- no Nepali hints/translations in exam mode;
- persist attempt state through refresh/reopen;
- confirm before submit and handle time expiry safely;
- results with total score, section split, correct/incorrect/unanswered, time used, category breakdown, and review explanations in Nepali with textbook page references;
- no pass-probability prediction and a clear notice that official selection criteria can vary.

Test timer edge cases, refresh recovery, audio errors, unanswered questions, double submission, and answer privacy. Ensure the test works on desktop and mobile.
```

## Prompt 7 — Dashboard, analytics, study planning, and motivation

```text
Build the learner dashboard and useful analytics from real stored data.

Include:
- continue learning;
- today's achievable plan;
- streak and weekly goal;
- vocabulary due and mastered;
- study minutes and recent activity;
- mock-test score history;
- Reading vs Listening accuracy;
- weak-topic recommendations based on actual mistakes;
- badges/milestones/XP that reward learning and review consistency, not random app usage;
- optional exam countdown with Asia/Kathmandu timezone.

Do not fabricate metrics when there is no data. Include empty states that guide a new learner to their first action. Check that analytics calculations are tested and explain how each metric is computed.
```

## Prompt 8 — Offline capability and future deployment preparation

```text
Prepare the app for reliable local use first and potential hosting later.

First verify the existing local app is stable. Then implement an optional PWA/offline layer:
- cache the application shell and chosen lessons;
- let users mark audio/lessons for offline access;
- show whether content is available locally;
- keep progress writes safe and avoid data loss;
- provide clear backup/restore tools.

Also document the future deployment path: PostgreSQL configuration, persistent file/object storage, authentication, migrations, backups, HTTPS, privacy policy, and content licensing review. Do not add cloud infrastructure or require registration now. Do not expose local source paths or private files publicly.
```

## Prompt 9 — Quality review and polish

```text
Act as a senior QA engineer, language-learning product designer, and security reviewer. Audit the entire project without assuming it works.

Check:
- every visible control and navigation link;
- Korean/Nepali Unicode, fonts, wrapping, search, and mixed-script rendering;
- source traceability for content and questions;
- draft vs published content separation;
- PDF import errors and scanned pages;
- correct 40-question / two-section exam configuration;
- timer and attempt recovery;
- listening audio on common browsers;
- data persistence, export, and restore;
- mobile/tablet/desktop responsive layout;
- accessibility, keyboard support, reduced motion, and colour contrast;
- security of local files, upload validation, server-side answer checking, and secrets;
- performance with a large question bank.

Run lint, typecheck, unit tests, integration tests, Playwright tests, and production build. Fix all issues found. Add missing tests. Do not say a check passed unless you actually ran it. Finish with exact local run instructions, backup instructions, and a list of known limitations.
```

---

# 8. Build order I recommend

**First working MVP:** project shell → dashboard/navigation → database → PDF source importer → reviewed vocabulary/grammar → Reading and Listening practice → full 40-question mock test → results and review.

**Then make it exceptional:** spaced repetition → listening lesson player → games → study plan and analytics → content studio improvements → offline/PWA → optional advanced AI features.

This order prevents a beautiful app with no trustworthy study content, or a huge feature list with a broken exam engine.

# 9. Definition of done

Do not call the first version complete until all of these are true:

- It starts locally with one documented command and retains data after restart.
- I can import my PDF and see extracted text with accurate page references.
- Unreadable/scanned pages are flagged, not fabricated.
- I can create/edit/review/publish vocabulary, grammar, and questions.
- Every published source-based question has traceable source metadata.
- A full mock test has exactly the configured Reading and Listening composition and timer.
- Results show useful Nepali explanations and source references.
- Wrong answers feed into review practice and spaced repetition.
- The app is usable on desktop and mobile and remains understandable in Nepali.
- Backups can be exported and restored.
- Lint, typecheck, automated tests, and production build pass.

# 10. Research sources to keep with the project

Use official sites as the authority for exam format and notices. Re-check these links when updating the app:

1. HRD Korea — EPS-TOPIK overview and test structure: https://epstopik.hrdkorea.or.kr/epstopik/abot/exam/selectTopikDesc.do?lang=en
2. HRD Korea — EPS-TOPIK testing module and question categories: https://epstopik.hrdkorea.or.kr/epstopik/abot/exam/selectStandardDesc.do?lang=en
3. HRD Korea — 2024 revised standard textbook and audio downloads: https://epstopik.hrdkorea.or.kr/epstopik/book/std/standardBookList.do?lang=en
4. HRD Korea — public sample test explanation (sample questions are for learning, not guaranteed real questions): https://epstopik.hrdkorea.or.kr/epstopik/book/pub/publicbookDesc.do?lang=en
5. Government of Nepal, EPS Korea Section — notices and 2026 UBT schedule: https://www.epsnepal.gov.np/
6. Anthropic — Claude Code `CLAUDE.md`, prompts and project context guidance: https://support.claude.com/en/articles/14553240-give-claude-context-claude-md-and-better-prompts
7. Anthropic — when to use CLAUDE.md, rules, skills, hooks and subagents: https://claude.com/resources/articles/steering-claude-code-skills-hooks-rules-subagents-and-more
8. Spaced-practice meta-analysis for second-language learning: https://doi.org/10.1111/lang.12479

**Research note:** Existing Nepal-focused Korean/EPS apps already advertise offline dictionaries, Nepali translations, romanization, audio, chapter practice, mock exams, spaced repetition, study games, and performance analytics. Treat these as baseline expectations, not differentiation. The strongest differentiators for this project should be source-page traceability, quality-controlled Korean-to-Nepali explanations, reliable UBT simulation, excellent listening practice, and durable local-first progress.
