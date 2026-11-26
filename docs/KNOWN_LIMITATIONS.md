# Known limitations

What the app does **not** do yet, or does only partly, as of Phase 12 (2026-11-26). Each item says
what is needed to close it. Items marked *by design* are deliberate.

## Content you still need to supply or review

- **Official listening audio.** The HRDK textbook MP3s have not been supplied. Demo listening
  questions use a generated placeholder tone (clearly labelled, never presented as speech), so
  they only exercise the player, play limits and timing. *Needed:* the MP3 files, then
  Studio → Audio (or `npm run import:audio`) and confirming the track mapping.
- **Book content is waiting for your review.** On your textbook the draft generators produce about
  1,163 vocabulary, 60 grammar, 60 dialogue and 30 culture drafts, but nothing has been generated,
  applied or published in your own `data/` — that is your step in Studio (Structure → Drafts →
  review → publish). Until then, learners see the original demo content.
- **Real exam questions.** The 40 demo questions are original practice items. Book-based questions
  must be written (Studio → Content → new question, or a content package) and reviewed before
  they appear in mock exams. The app never claims its questions will appear in the real test.

## Features with limits

- **No OCR.** Scanned or image-only pages are detected and flagged "needs OCR"; you can type the
  text by hand. Nothing is ever guessed. Your textbook has a clean text layer, so this matters only
  for other PDFs.
- **UBT presentation only.** The exam screen follows the UBT style. A CBT variant is not built
  (the presets are configurable, so it can be added).
- **Games and pronunciation.** Picture and listening-identification games stay disabled (with a
  reason shown) until published words have images or audio. Pronunciation drills have no audio
  until recordings are imported. Image upload exists only as media rows; there is no image upload
  screen yet.
- **Content editing.** History lists every revision with who, when and a note, but there is no
  field-by-field diff view, and "draft from a text selection" in the PDF viewer is not built.
- **Dictionary search runs in the browser** over all published words. That is instant at the
  book's ~1,200 words; beyond roughly 10,000 words it should move to server-side search.
- **Spaced repetition** uses FSRS default parameters (no per-learner optimisation) and introduces
  10 new words per Kathmandu day (configurable in `src/config/revision.ts`).
- **English interface** is deferred (all strings are typed keys, so it can be added).

## Offline

- Saving lessons for offline use needs `localhost`, `127.0.0.1` or HTTPS. A phone on your Wi-Fi
  using `npm run dev:lan` (plain `http://`) cannot save lessons, though results it records while
  briefly offline are still kept and sent later.
- Exams and Studio always need the app to be reachable (*by design*: the server owns exam time and
  answers).
- Results made offline count on the day they reach the app, not the day they were made.

## Testing coverage

- **Browsers.** The automated suite runs on Chromium (desktop, and a Pixel 7 phone emulation),
  including the listening player. Firefox and WebKit (Safari) are not tested automatically yet:
  that needs the Playwright Firefox and WebKit browsers to be downloaded (about 250 MB). Check
  listening audio by hand in the browsers your learners use.
- A real screen reader pass (NVDA/TalkBack) has not been done; automated axe checks (WCAG 2.2 AA)
  pass on every page in both themes, and keyboard use is tested.

## Hosting and accounts

- One local learner profile, no sign-in. Running it online for several learners needs accounts,
  PostgreSQL and private file storage — see [`DEPLOYMENT.md`](DEPLOYMENT.md). The licensing review
  for the textbook and audio must be done before anything is published to other people.
- No Content-Security-Policy header yet (it needs nonce support for Next's inline scripts); the
  other security headers are sent. Add CSP on the reverse proxy when hosting.

## By design

- Mock scores only: no pass prediction, no selection prediction, no annual exam dates built in.
- Days are Nepal calendar days (Asia/Kathmandu) whatever the device's time zone.
- Romanization is off by default; Hangul is taught directly.
- Translations and hints are hidden during exams and shown in review.
