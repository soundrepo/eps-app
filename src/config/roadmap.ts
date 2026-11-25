import { ne } from "@/i18n";

/** Build roadmap shown on the home page. Update CURRENT_PHASE when a phase is accepted. */
export const CURRENT_PHASE = 11;

export type PhaseStatus = "done" | "current" | "upcoming";

export interface RoadmapPhase {
  phase: number;
  title: string;
  status: PhaseStatus;
}

const titles = [
  ne.roadmap.p1,
  ne.roadmap.p2,
  ne.roadmap.p3,
  ne.roadmap.p4,
  ne.roadmap.p5,
  ne.roadmap.p6,
  ne.roadmap.p7,
  ne.roadmap.p8,
  ne.roadmap.p9,
  ne.roadmap.p10,
  ne.roadmap.p11,
  ne.roadmap.p12,
];

export const ROADMAP: readonly RoadmapPhase[] = titles.map((title, i) => {
  const phase = i + 1;
  const status: PhaseStatus = phase < CURRENT_PHASE ? "done" : phase === CURRENT_PHASE ? "current" : "upcoming";
  return { phase, title, status };
});
