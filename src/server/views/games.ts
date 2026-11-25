import "server-only";
import { systemClock, type Clock } from "../clock";
import { buildPronunciationQuiz } from "@/domain/hangul/pronunciation";
import { getDb, type DbHandle } from "../db/client";
import { getOrCreateActiveProfile } from "../repositories/profile";
import { buildGame, dailyChallengeDone, gameAvailability, type GameKind, type GameRound } from "../services/games";

/** View loaders for the games hub and a game screen. */

export function getGamesHub(handle: DbHandle = getDb(), clock: Clock = systemClock) {
  const profileId = getOrCreateActiveProfile(handle.db, clock).id;
  return { available: gameAvailability(handle, clock), dailyDone: dailyChallengeDone(handle, profileId, clock) };
}

/** A fresh round each visit (seeded by time); the daily challenge is fixed per Kathmandu day. */
export function getGameRound(kind: GameKind, handle: DbHandle = getDb(), clock: Clock = systemClock): GameRound | null {
  return buildGame(handle, kind, clock.now() % 2_147_483_647, clock);
}

/** Pronunciation quiz items (a fresh order on each visit). */
export function getPronunciationQuiz(clock: Clock = systemClock) {
  return buildPronunciationQuiz(clock.now() % 2_147_483_647, 8);
}
