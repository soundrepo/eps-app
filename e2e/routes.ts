/** Every user-facing route (and preview state). New pages must be added here so the audits cover them. */
export const APP_ROUTES = [
  "/",
  "/?preview=demo",
  "/study",
  "/study/vocabulary",
  "/study/grammar",
  "/study/listening",
  "/study/lessons/demo-first-day",
  "/revision",
  "/revision/flashcards",
  "/exam",
  "/progress",
  "/progress?preview=demo",
  "/studio",
  "/studio?preview=demo",
  "/settings",
  "/about",
] as const;
