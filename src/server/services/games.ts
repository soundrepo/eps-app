import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import {
  buildFillBlank,
  buildMatching,
  buildMeaningQuiz,
  buildOrdering,
  seedForDay,
  type ChoiceItem,
  type GameSentence,
  type GameWord,
  type MatchingRound,
  type OrderingItem,
} from "@/domain/games/rounds";
import { kathmanduLocalDate } from "@/lib/dates";
import type { Clock } from "../clock";
import type { AppDatabase, DbHandle } from "../db/client";
import { dialogueLines, dialogues, grammarExamples, grammarPatterns, reviewCards, reviewLogs, studySessions, vocabularyEntries } from "../db/schema";
import { uuidv7 } from "../ids";
import { claimClientEvent, pruneClientEvents } from "./client-events";
import { ensureCard } from "./review";

/**
 * Games over PUBLISHED content only. Results feed revision: every answer about a word that has a
 * review card is logged as a "game" review (the schedule itself is left to proper reviews), and a
 * word answered wrongly that has no card yet is added to review.
 */

export const GAME_KINDS = ["matching", "fill_blank", "meaning", "ordering", "typing", "daily"] as const;
export type GameKind = (typeof GAME_KINDS)[number];

export function gameWords(db: AppDatabase): GameWord[] {
  return db
    .select({
      id: vocabularyEntries.id,
      hangul: vocabularyEntries.hangul,
      meaningNe: vocabularyEntries.meaningNe,
      partOfSpeech: vocabularyEntries.partOfSpeech,
      exampleKo: vocabularyEntries.exampleKo,
      exampleNe: vocabularyEntries.exampleNe,
    })
    .from(vocabularyEntries)
    .where(eq(vocabularyEntries.status, "published"))
    .orderBy(asc(vocabularyEntries.sortOrder), asc(vocabularyEntries.id))
    .all();
}

export function gameSentences(db: AppDatabase): GameSentence[] {
  const fromGrammar = db
    .select({ id: grammarExamples.id, korean: grammarExamples.korean, nepali: grammarExamples.nepali })
    .from(grammarExamples)
    .innerJoin(grammarPatterns, eq(grammarPatterns.id, grammarExamples.patternId))
    .where(eq(grammarPatterns.status, "published"))
    .all();
  const fromDialogues = db
    .select({ id: dialogueLines.id, korean: dialogueLines.textKo, nepali: dialogueLines.textNe })
    .from(dialogueLines)
    .innerJoin(dialogues, eq(dialogues.id, dialogueLines.dialogueId))
    .where(eq(dialogues.status, "published"))
    .all();
  return [...fromGrammar, ...fromDialogues].filter((s) => s.korean.trim() && s.nepali.trim());
}

export type GameRound =
  | { kind: "matching"; round: MatchingRound }
  | { kind: "fill_blank" | "meaning"; items: ChoiceItem[] }
  | { kind: "ordering"; items: OrderingItem[] }
  | { kind: "typing"; items: { wordId: string; promptNe: string; answer: string }[] }
  | { kind: "daily"; items: ChoiceItem[]; localDate: string };

/** Minimum content for each game to be playable. */
export const GAME_MINIMUM: Record<GameKind, number> = { matching: 3, fill_blank: 3, meaning: 3, ordering: 2, typing: 3, daily: 4 };

export function buildGame(handle: DbHandle, kind: GameKind, seed: number, clock: Clock): GameRound | null {
  const { db } = handle;
  const words = gameWords(db);
  switch (kind) {
    case "matching": {
      const round = buildMatching(words, seed, 6);
      return round ? { kind, round } : null;
    }
    case "fill_blank":
    case "meaning": {
      const items = kind === "fill_blank" ? buildFillBlank(words, seed, 8) : buildMeaningQuiz(words, seed, 8);
      return items.length >= GAME_MINIMUM[kind] ? { kind, items } : null;
    }
    case "ordering": {
      const items = buildOrdering(gameSentences(db), seed, 5);
      return items.length >= GAME_MINIMUM.ordering ? { kind, items } : null;
    }
    case "typing": {
      const items = buildMeaningQuiz(words, seed, 8).map((i) => ({ wordId: i.wordId, promptNe: i.answer, answer: i.promptKo }));
      return items.length >= GAME_MINIMUM.typing ? { kind, items } : null;
    }
    case "daily": {
      const localDate = kathmanduLocalDate(clock.now());
      const daySeed = seedForDay(localDate);
      const items = [...buildMeaningQuiz(words, daySeed, 5), ...buildFillBlank(words, daySeed + 1, 5)];
      return items.length >= GAME_MINIMUM.daily ? { kind, items, localDate } : null;
    }
  }
}

/** Which games have enough published content right now. */
export function gameAvailability(handle: DbHandle, clock: Clock): Record<GameKind, boolean> {
  const out = {} as Record<GameKind, boolean>;
  for (const kind of GAME_KINDS) out[kind] = buildGame(handle, kind, 1, clock) !== null;
  return out;
}

export interface GameResultInput {
  kind: GameKind;
  results: { wordId: string | null; correct: boolean }[];
  activeMs: number;
  /** Once-only key from the browser: a resent result is ignored (see client-events). */
  eventId?: string;
}

/** Store a finished game: a study session, game review logs, and new review cards for misses. */
export function recordGameResults(handle: DbHandle, profileId: string, input: GameResultInput, clock: Clock): { logged: number; cardsAdded: number; duplicate: boolean } {
  const { db } = handle;
  const now = clock.now();
  const wordIds = [...new Set(input.results.map((r) => r.wordId).filter((w): w is string => !!w))];
  const published = new Set(
    wordIds.length ? db.select({ id: vocabularyEntries.id }).from(vocabularyEntries).where(and(inArray(vocabularyEntries.id, wordIds), eq(vocabularyEntries.status, "published"))).all().map((w) => w.id) : [],
  );
  let logged = 0;
  let cardsAdded = 0;
  const applied = db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    if (!claimClientEvent(t, profileId, input.eventId, "game_result", now)) return false;
    pruneClientEvents(t, now);
    const activeMs = Math.min(Math.max(0, Math.round(input.activeMs)), 2 * 3_600_000);
    t.insert(studySessions)
      .values({ id: uuidv7(now), profileId, activity: "game", refType: input.kind, refId: null, startedAt: now - activeMs, endedAt: now, activeMs, localDate: kathmanduLocalDate(now) })
      .run();
    for (const r of input.results) {
      if (!r.wordId || !published.has(r.wordId)) continue;
      const card = t
        .select()
        .from(reviewCards)
        .where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.itemType, "vocabulary"), eq(reviewCards.itemId, r.wordId), eq(reviewCards.direction, "ko_ne")))
        .get();
      if (card) {
        t.insert(reviewLogs).values({ id: uuidv7(now), cardId: card.id, rating: r.correct ? 3 : 1, stateBefore: card.state, dueBefore: card.due, reviewedAt: now, responseMs: null, source: "game" }).run();
        logged++;
      } else if (!r.correct) {
        ensureCard(t, { profileId, itemType: "vocabulary", itemId: r.wordId, direction: "ko_ne", createdFrom: "mistake" }, now);
        cardsAdded++;
      }
    }
    return true;
  });
  return { logged, cardsAdded, duplicate: !applied };
}

/** Whether today's daily challenge has been completed (Kathmandu day). */
export function dailyChallengeDone(handle: DbHandle, profileId: string, clock: Clock): boolean {
  return !!handle.db
    .select({ id: studySessions.id })
    .from(studySessions)
    .where(and(eq(studySessions.profileId, profileId), eq(studySessions.activity, "game"), eq(studySessions.refType, "daily"), eq(studySessions.localDate, kathmanduLocalDate(clock.now()))))
    .get();
}
