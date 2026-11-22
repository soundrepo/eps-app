import type { AttemptStatus, SectionStatus, SubmitReason } from "@/domain/model/enums";

/**
 * Attempt and section lifecycles. Every service transition goes through these functions, so an
 * illegal move (answering after submit, reopening an expired section…) fails loudly.
 *
 *   attempt:  in_progress ──submit──▶ submitted        in_progress ──abandon──▶ abandoned
 *   section:  pending ──start──▶ active ──finish──▶ completed
 *                                   └──deadline──▶ expired
 */

export class IllegalTransitionError extends Error {
  constructor(entity: string, from: string, event: string) {
    super(`Illegal ${entity} transition: ${event} from "${from}"`);
    this.name = "IllegalTransitionError";
  }
}

export type AttemptEvent = { type: "submit"; reason: SubmitReason } | { type: "abandon" };

export function nextAttemptStatus(current: AttemptStatus, event: AttemptEvent): AttemptStatus {
  if (current !== "in_progress") throw new IllegalTransitionError("attempt", current, event.type);
  return event.type === "submit" ? "submitted" : "abandoned";
}

export type SectionEvent = "start" | "finish" | "deadline";

export function nextSectionStatus(current: SectionStatus, event: SectionEvent): SectionStatus {
  if (current === "pending" && event === "start") return "active";
  if (current === "active" && event === "finish") return "completed";
  if (current === "active" && event === "deadline") return "expired";
  throw new IllegalTransitionError("section", current, event);
}

/** Answers can only change while the attempt is in progress and the item's section is active. */
export function canAnswer(attempt: AttemptStatus, section: SectionStatus): boolean {
  return attempt === "in_progress" && section === "active";
}

/**
 * Section-order rule: with `allowSectionReturn` false (UBT preset), only the active section is
 * navigable; finished sections are closed for good.
 */
export function canNavigateToSection(target: SectionStatus, allowSectionReturn: boolean): boolean {
  if (target === "active") return true;
  return allowSectionReturn && (target === "completed" || target === "expired");
}
