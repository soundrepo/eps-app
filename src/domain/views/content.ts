/**
 * View models for learning content. Screens render these; where they come from (clearly
 * labelled demo fixtures now, the database from Phase 3+) is the loader's concern.
 */

import type { ContentOrigin } from "@/domain/model/enums";

export type { ContentOrigin };

/** "demo" = original sample content written for the app; "live" = the learner's real data/content. */
export type DataOrigin = "demo" | "live";

export interface SourceRefView {
  /** Present for imported documents: the badge then links to the exact page. */
  documentId?: string;
  documentTitle: string;
  pageFrom: number;
  pageTo?: number;
}

export const PARTS_OF_SPEECH = [
  "noun",
  "verb",
  "adjective",
  "adverb",
  "expression",
  "particle",
  "number",
  "other",
] as const;
export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number];

export interface TopicView {
  id: string;
  labelNe: string;
}

export interface VocabItemView {
  id: string;
  hangul: string;
  meaningNe: string;
  partOfSpeech: PartOfSpeech;
  topicId: string;
  exampleKo?: string;
  exampleNe?: string;
  /** null when not linked to a textbook page (demo or original content). */
  source: SourceRefView | null;
  origin: ContentOrigin;
  /** Bookmarked by the active learner. */
  bookmarked?: boolean;
}

export interface KoNePair {
  ko: string;
  ne: string;
}

export interface GrammarMistakeView {
  wrongKo: string;
  rightKo: string;
  noteNe: string;
}

export interface GrammarPatternView {
  id: string;
  pattern: string;
  titleNe: string;
  meaningNe: string;
  formNe: readonly string[];
  explanationNe: string;
  examples: readonly KoNePair[];
  mistakes: readonly GrammarMistakeView[];
  level: 1 | 2 | 3;
  source: SourceRefView | null;
  origin: ContentOrigin;
}

export interface DialogueLineView {
  id: string;
  speaker: string;
  ko: string;
  ne: string;
}

export interface DialogueView {
  id: string;
  titleKo: string;
  titleNe: string;
  contextNe: string;
  lines: readonly DialogueLineView[];
  /** Audio asset id once official audio is imported; null until then. */
  audioId: string | null;
  source: SourceRefView | null;
  origin: ContentOrigin;
}

export interface ExpressionView {
  id: string;
  ko: string;
  ne: string;
  situationNe: string;
}

export interface InfoNoteView {
  titleNe: string;
  bodyNe: string;
}

export type LearningPartKey = "basics" | "daily" | "workplace";
export type LessonStatus = "not_started" | "in_progress" | "done";

export interface LessonSummaryView {
  id: string;
  number: number;
  part: LearningPartKey;
  titleKo: string;
  titleNe: string;
  status: LessonStatus;
  progressPercent: number;
  /** false = listed in the path but its content isn't ready yet. */
  available: boolean;
}

export interface LessonView extends LessonSummaryView {
  objectivesNe: readonly string[];
  vocabulary: readonly VocabItemView[];
  grammar: readonly GrammarPatternView[];
  dialogues: readonly DialogueView[];
  expressions: readonly ExpressionView[];
  info: readonly InfoNoteView[];
  source: SourceRefView | null;
  origin: ContentOrigin;
}

export interface LearningPartView {
  key: LearningPartKey;
  lessons: readonly LessonSummaryView[];
}

export interface Collection<T> {
  origin: DataOrigin;
  items: readonly T[];
}
