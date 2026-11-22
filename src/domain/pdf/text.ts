/**
 * Pure text handling for extracted PDF pages. The extraction worker sends positioned text items
 * (PDF coordinates: origin bottom-left, y grows upward); everything here is deterministic and
 * unit-tested so reading order and statistics never depend on the PDF engine.
 */

export interface TextItem {
  /** text */
  s: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** font size in points */
  size: number;
}

export interface PageStats {
  charCount: number;
  letterCount: number;
  hangulCount: number;
  jamoCount: number;
  devanagariCount: number;
  latinCount: number;
  replacementCount: number;
  puaCount: number;
}

const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0;

/** NFC normalisation (composed Hangul) with tidy whitespace; keeps line breaks. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/ {2,}/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function pageStats(text: string): PageStats {
  return {
    charCount: count(text, /\S/g),
    letterCount: count(text, /\p{L}/gu),
    hangulCount: count(text, /[가-힣]/g),
    jamoCount: count(text, /[ᄀ-ᇿ㄰-㆏]/g),
    devanagariCount: count(text, /[ऀ-ॿ]/g),
    latinCount: count(text, /[A-Za-z]/g),
    replacementCount: count(text, /�/g),
    puaCount: count(text, /[-]/g),
  };
}

function groupLines(items: readonly TextItem[]): TextItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: TextItem[][] = [];
  for (const item of sorted) {
    const line = lines.at(-1);
    const tolerance = Math.max(2, (line?.[0].size ?? item.size) * 0.5);
    if (line && Math.abs(line[0].y - item.y) <= tolerance) line.push(item);
    else lines.push([item]);
  }
  return lines.map((l) => l.sort((a, b) => a.x - b.x));
}

function joinLine(line: readonly TextItem[]): string {
  let out = "";
  let prevEnd: number | null = null;
  for (const item of line) {
    if (prevEnd !== null && item.x - prevEnd > Math.max(1, item.size * 0.25) && !out.endsWith(" ") && !item.s.startsWith(" ")) {
      out += " ";
    }
    out += item.s;
    prevEnd = item.x + item.w;
  }
  return out;
}

/**
 * Detect a two-column layout: a vertical gutter near the middle that almost no item crosses,
 * with substantial text on both sides. Returns the split x or null.
 */
export function findColumnSplit(items: readonly TextItem[], pageWidth: number): number | null {
  const real = items.filter((i) => i.s.trim());
  if (real.length < 12) return null;
  for (const fraction of [0.5, 0.45, 0.55, 0.4, 0.6]) {
    const split = pageWidth * fraction;
    const crossing = real.filter((i) => i.x < split && i.x + i.w > split).length;
    const left = real.filter((i) => i.x + i.w <= split).length;
    const right = real.filter((i) => i.x >= split).length;
    if (crossing <= real.length * 0.05 && left >= real.length * 0.25 && right >= real.length * 0.25) return split;
  }
  return null;
}

/** Plain text in reading order: top-to-bottom lines; two-column pages read left column first. */
export function readingOrderText(items: readonly TextItem[], pageWidth: number): string {
  const real = items.filter((i) => i.s.length > 0);
  const split = findColumnSplit(real, pageWidth);
  const blocks = split === null ? [real] : [real.filter((i) => i.x < split), real.filter((i) => i.x >= split)];
  return blocks
    .map((block) => groupLines(block).map(joinLine).join("\n"))
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Printed audio-track numbers: short digit-only strings in a small font near the top of the page
 * (how the supplied textbook marks its audio). Callers decide which page kinds keep them.
 */
export function trackNumberCandidates(items: readonly TextItem[], pageHeight: number): number[] {
  const out = new Set<number>();
  for (const i of items) {
    const s = i.s.trim();
    if (/^\d{1,3}$/.test(s) && i.size <= 9.5 && i.y >= pageHeight * 0.8) out.add(Number(s));
  }
  return [...out].sort((a, b) => a - b);
}
