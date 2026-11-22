import type { ContentStatus } from "@/domain/model/enums";
import { hasErrors, type ValidationIssue } from "./validation";

/**
 * Review workflow. Nothing produced by extraction, import or AI-assisted authoring is ever
 * published automatically: every item goes draft → in_review → published through a person.
 *
 *   draft ──submit──▶ in_review ──approve──▶ published ──archive──▶ archived
 *     ▲                  │  └──reject──▶ rejected ──rework──┐          │
 *     └──send_back───────┘                                  ▼          │
 *     ◀──────────────────────────────── draft ◀──restore────────────────┘
 *
 * Published rows are never edited in place: "revise" creates a new draft (revision_of_id) and the
 * old version stays live until the new one is approved.
 */

export const WORKFLOW_ACTIONS = ["submit", "approve", "reject", "send_back", "rework", "archive", "restore"] as const;
export type WorkflowAction = (typeof WORKFLOW_ACTIONS)[number];

const TRANSITIONS: Record<WorkflowAction, { from: readonly ContentStatus[]; to: ContentStatus }> = {
  submit: { from: ["draft"], to: "in_review" },
  approve: { from: ["in_review"], to: "published" },
  reject: { from: ["in_review"], to: "rejected" },
  send_back: { from: ["in_review"], to: "draft" },
  rework: { from: ["rejected"], to: "draft" },
  archive: { from: ["draft", "published", "rejected"], to: "archived" },
  restore: { from: ["archived"], to: "draft" },
};

/** Human checks a reviewer must confirm before approving (they can't be automated). */
export interface ApprovalChecklist {
  naturalNepali: boolean;
  noUnsupportedFacts: boolean;
  answerUnambiguous: boolean;
}

export type TransitionResult =
  | { ok: true; to: ContentStatus }
  | { ok: false; reason: "illegal_transition" | "validation_errors" | "checklist_incomplete" | "warnings_unacknowledged" };

export interface TransitionInput {
  from: ContentStatus;
  action: WorkflowAction;
  issues?: readonly ValidationIssue[];
  checklist?: ApprovalChecklist;
  warningsAcknowledged?: boolean;
  /** Questions need the "unambiguous answer" check; other content doesn't. */
  isQuestion?: boolean;
}

export function applyTransition(input: TransitionInput): TransitionResult {
  const rule = TRANSITIONS[input.action];
  if (!rule.from.includes(input.from)) return { ok: false, reason: "illegal_transition" };

  if (input.action === "submit" || input.action === "approve") {
    if (hasErrors(input.issues ?? [])) return { ok: false, reason: "validation_errors" };
  }
  if (input.action === "approve") {
    const c = input.checklist;
    if (!c || !c.naturalNepali || !c.noUnsupportedFacts || (input.isQuestion && !c.answerUnambiguous)) {
      return { ok: false, reason: "checklist_incomplete" };
    }
    if ((input.issues ?? []).some((i) => i.severity === "warning") && !input.warningsAcknowledged) {
      return { ok: false, reason: "warnings_unacknowledged" };
    }
  }
  return { ok: true, to: rule.to };
}

export function allowedActions(from: ContentStatus): WorkflowAction[] {
  return WORKFLOW_ACTIONS.filter((a) => TRANSITIONS[a].from.includes(from));
}

/** Only published content is ever shown to learners. */
export const isLearnerVisible = (status: ContentStatus): boolean => status === "published";
