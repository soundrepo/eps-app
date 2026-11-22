import type { BookProfile } from "@/config/book-profiles";
import type { PageKind, PageQuality } from "@/domain/model/enums";
import type { TextItem } from "@/domain/pdf/text";

/**
 * Structure proposal: from a book profile and the extracted pages, propose units (preliminary +
 * chapters) with page ranges, a page kind for every page, and the audio-track markers on audio
 * pages. Titles come from the document's own text (the largest Hangul / Latin line on a unit's
 * first page). Pure and deterministic; nothing is applied until a person confirms it.
 */

export interface ProposalPage {
  pageNumber: number;
  text: string;
  items: readonly TextItem[] | null;
  audioTracks: readonly number[];
  quality: PageQuality;
}

export interface ProposedUnit {
  kind: "preliminary" | "chapter";
  number: number;
  part: "basics" | "daily";
  pageFrom: number;
  pageTo: number;
  titleKo: string | null;
  titleEn: string | null;
}

export interface StructureProposal {
  profileKey: string;
  units: ProposedUnit[];
  pageKinds: [number, PageKind][];
  tracks: { pageNumber: number; tracks: number[] }[];
  /** Pages whose printed section label disagrees with the template — check these. */
  headingMismatches: number[];
  kindCounts: Partial<Record<PageKind, number>>;
}

/** Whether a document is the edition a profile describes. */
export function matchesProfile(profile: BookProfile, pageCount: number | null, pages: readonly Pick<ProposalPage, "pageNumber" | "text">[]): boolean {
  if (pageCount !== profile.match.pageCount) return false;
  const [from, to] = profile.match.identifierPages;
  return pages.some((p) => p.pageNumber >= from && p.pageNumber <= to && p.text.replace(/\s/g, "").includes(profile.match.identifier));
}

interface Line {
  text: string;
  size: number;
}

function lines(items: readonly TextItem[]): Line[] {
  const sorted = [...items].filter((i) => i.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
  const out: { y: number; size: number; parts: TextItem[] }[] = [];
  for (const item of sorted) {
    const line = out.at(-1);
    if (line && Math.abs(line.y - item.y) <= Math.max(2, line.size * 0.5)) {
      line.parts.push(item);
      line.size = Math.max(line.size, item.size);
    } else out.push({ y: item.y, size: item.size, parts: [item] });
  }
  return out.map((l) => ({
    size: l.size,
    text: l.parts
      .sort((a, b) => a.x - b.x)
      .map((p) => p.s)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  }));
}

const HANGUL = /[가-힣]/;
const LATIN_WORD = /[A-Za-z]{3,}/;

/** Largest-font Hangul line and largest-font Latin line on a page (unit titles). */
export function titleLines(items: readonly TextItem[] | null): { titleKo: string | null; titleEn: string | null } {
  if (!items?.length) return { titleKo: null, titleEn: null };
  const ls = lines(items).filter((l) => l.text.length >= 2);
  const best = (pred: (l: Line) => boolean) =>
    ls.filter(pred).sort((a, b) => b.size - a.size)[0]?.text ?? null;
  return {
    titleKo: best((l) => HANGUL.test(l.text)),
    titleEn: best((l) => LATIN_WORD.test(l.text) && !HANGUL.test(l.text) && l.text.replace(/\s/g, "").length > 3),
  };
}

export function proposeStructure(profile: BookProfile, pages: readonly ProposalPage[]): StructureProposal {
  const byNumber = new Map(pages.map((p) => [p.pageNumber, p]));
  const kinds = new Map<number, PageKind>();

  for (const r of profile.fixedRanges) for (let n = r.from; n <= r.to; n++) kinds.set(n, r.kind);

  const units: ProposedUnit[] = [];
  const pre = profile.preliminary;
  pre.unitStarts.forEach((start, i) => {
    const end = (pre.unitStarts[i + 1] ?? pre.range[1] + 1) - 1;
    for (let n = start; n <= end; n++) kinds.set(n, "hangul");
    units.push({ kind: "preliminary", number: i + 1, part: "basics", pageFrom: start, pageTo: end, ...titleLines(byNumber.get(start)?.items ?? null) });
  });

  const ch = profile.chapters;
  for (let c = 0; c < ch.count; c++) {
    const from = ch.firstPage + c * ch.pagesPerChapter;
    const to = from + ch.pagesPerChapter - 1;
    ch.template.forEach((kind, offset) => kinds.set(from + offset, kind));
    units.push({ kind: "chapter", number: c + 1, part: "daily", pageFrom: from, pageTo: to, ...titleLines(byNumber.get(from)?.items ?? null) });
  }

  // Blank/filler pages detected by extraction win over the template.
  for (const p of pages) if (p.quality === "blank") kinds.set(p.pageNumber, "blank");
  for (const p of pages) if (!kinds.has(p.pageNumber)) kinds.set(p.pageNumber, "other");

  // Labels may be letter-spaced in print ("C H A P T E R"), so compare without whitespace.
  const headingMismatches: number[] = [];
  for (const [n, kind] of kinds) {
    const label = profile.headingLabels[kind];
    const page = byNumber.get(n);
    if (label && page && !page.text.toUpperCase().replace(/\s+/g, "").includes(label)) headingMismatches.push(n);
  }

  const trackKinds = new Set(profile.trackPageKinds);
  const tracks = pages
    .filter((p) => p.audioTracks.length > 0 && trackKinds.has(kinds.get(p.pageNumber) ?? "other"))
    .map((p) => ({ pageNumber: p.pageNumber, tracks: [...p.audioTracks] }));

  const kindCounts: Partial<Record<PageKind, number>> = {};
  for (const kind of kinds.values()) kindCounts[kind] = (kindCounts[kind] ?? 0) + 1;

  return {
    profileKey: profile.key,
    units,
    pageKinds: [...kinds.entries()].sort((a, b) => a[0] - b[0]),
    tracks,
    headingMismatches: headingMismatches.sort((a, b) => a - b),
    kindCounts,
  };
}
