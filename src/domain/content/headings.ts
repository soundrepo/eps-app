import type { TextItem } from "@/domain/pdf/text";

/**
 * Section headings on a textbook page: the lines set in the page's largest Hangul font size.
 * Used to propose draft titles (grammar patterns, dialogue and culture titles) — layout only,
 * no book text in code. Lines are returned top to bottom, NFC-composed.
 */

interface Line {
  y: number;
  size: number;
  parts: TextItem[];
}

const HANGUL = /[가-힣]/;

function groupLines(items: readonly TextItem[]): Line[] {
  const sorted = [...items].filter((i) => i.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
  const out: Line[] = [];
  for (const item of sorted) {
    const line = out.at(-1);
    if (line && Math.abs(line.y - item.y) <= Math.max(2, line.size * 0.5)) {
      line.parts.push(item);
      line.size = Math.max(line.size, item.size);
    } else out.push({ y: item.y, size: item.size, parts: [item] });
  }
  return out;
}

const textOf = (line: Line) =>
  line.parts
    .sort((a, b) => a.x - b.x)
    .map((p) => p.s)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFC");

/** Lines in the largest Hangul font size on the page (ties within half a point). */
export function largestHangulLines(items: readonly TextItem[] | null, options: { maxLength?: number } = {}): string[] {
  if (!items?.length) return [];
  const maxLength = options.maxLength ?? 80;
  // Single decorative glyphs (a large "가" in a margin) are not headings: ignore them when
  // finding the heading size.
  const lines = groupLines(items.map((i) => ({ ...i, s: i.s.normalize("NFC") })))
    .map((l) => ({ size: l.size, text: textOf(l) }))
    .filter((l) => HANGUL.test(l.text) && l.text.replace(/\s/g, "").length >= 2 && l.text.length <= maxLength);
  if (!lines.length) return [];
  const max = Math.max(...lines.map((l) => l.size));
  return lines.filter((l) => l.size >= max - 0.5).map((l) => l.text);
}
