/**
 * Rules included in every authoring package, so whoever writes the Nepali content (a person, or
 * Claude Code working from the exported file) follows the same policy. Kept here — not in UI
 * code — so the package, the docs and the import checks stay in step. English, because authoring
 * tools work best with English instructions; the content they produce is Nepali + Korean.
 */
export const AUTHORING_RULES = [
  "Return a JSON file with format 'eps-content-package', schemaVersion 1, and an 'items' array. Keep each item's 'type', 'id' and 'externalKey' exactly as exported; new items need a new, stable externalKey.",
  "Write natural, accurate Nepali in Devanagari (meaningNe, titleNe, explanationNe, example and line translations). Do not leave Nepali fields empty, in Latin letters, or with placeholders such as TODO.",
  "Korean stays Korean (Hangul). Do not add romanization.",
  "The page text is source material for reference only. Do not copy sentences, dialogues or passages from it: write your own original examples, explanations and questions based on the learning point.",
  "Do not invent facts that are not supported by the page or reliable common knowledge. If a page is unreadable or flagged, skip it rather than guessing.",
  "Keep or add sourceRefs (documentId + page numbers) for anything based on the textbook.",
  "Everything you return is imported as a draft. A person reviews and publishes it in the app; nothing is published automatically.",
  "Never claim that a question will appear in the real EPS-TOPIK exam.",
] as const;
