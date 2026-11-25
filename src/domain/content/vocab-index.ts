import { findColumnSplit, type TextItem } from "@/domain/pdf/text";

/**
 * Parse a textbook vocabulary-index page into entries — layout only, no book data in code.
 *
 * The index is laid out in columns; each entry is one row of a column: a Korean headword (one or
 * more Hangul items in the headword font size), an English gloss (Latin items), and the page
 * number(s) where the word is taught. A gloss may wrap onto the next row, and a long headword may
 * have its gloss/page on the following row. Section letters (ㄱ, ㄴ…), running headers, footers
 * and page titles are skipped. Nothing is guessed: rows that don't fit the pattern are reported.
 */

export interface IndexEntry {
  hangul: string;
  glossEn: string | null;
  /** Printed page numbers referenced by the entry. */
  pages: number[];
  /** Column index (0 = leftmost) and row order, for stable keys and review. */
  column: number;
  row: number;
}

export interface IndexParseResult {
  entries: IndexEntry[];
  /** Rows with text that matched no entry pattern (counted for the review report). */
  unparsedRows: number;
}

type Kind = "hangul" | "latin" | "digits" | "mixed" | "other";

const HANGUL = /[가-힣]/;
const LATIN = /[A-Za-z]/;
const DIGITS = /^[0-9]+(?:\s*[,~-]\s*[0-9]+)*$/;

function kindOf(s: string): Kind {
  const t = s.trim();
  if (DIGITS.test(t)) return "digits";
  const h = HANGUL.test(t);
  const l = LATIN.test(t);
  if (h && l) return "mixed";
  if (h) return "hangul";
  if (l) return "latin";
  return "other";
}

/** "12", "12, 45", "12-13" → [12], [12, 45], [12, 13]. */
export function parsePageNumbers(s: string): number[] {
  const out = new Set<number>();
  for (const part of s.split(",")) {
    const range = /^\s*(\d+)\s*[~-]\s*(\d+)\s*$/.exec(part);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      if (b >= a && b - a <= 20) for (let n = a; n <= b; n++) out.add(n);
      continue;
    }
    const n = Number(part.trim());
    if (Number.isInteger(n) && n > 0) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

/** Most common rounded font size among Hangul items: the headword size. */
function headwordSize(items: readonly TextItem[]): number | null {
  const counts = new Map<number, number>();
  for (const i of items) {
    if (kindOf(i.s) !== "hangul" && kindOf(i.s) !== "mixed") continue;
    const size = Math.round(i.size * 2) / 2;
    counts.set(size, (counts.get(size) ?? 0) + 1);
  }
  let best: number | null = null;
  let bestCount = 0;
  for (const [size, n] of counts) if (n > bestCount) [best, bestCount] = [size, n];
  return best;
}

function columnSplits(items: readonly TextItem[], pageWidth: number): number[] {
  // Two-column indexes are the norm; findColumnSplit confirms a real gutter.
  const split = findColumnSplit(items, pageWidth);
  return split === null ? [] : [split];
}

interface Row {
  y: number;
  items: TextItem[];
}

function rowsOf(items: readonly TextItem[]): Row[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Row[] = [];
  for (const item of sorted) {
    const row = rows.at(-1);
    if (row && Math.abs(row.y - item.y) <= Math.max(2, item.size * 0.35)) row.items.push(item);
    else rows.push({ y: item.y, items: [item] });
  }
  for (const r of rows) r.items.sort((a, b) => a.x - b.x);
  return rows;
}

const join = (items: readonly TextItem[]) =>
  items
    .map((i) => i.s.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .normalize("NFC");

export function parseVocabularyIndexPage(items: readonly TextItem[], pageWidth: number, pageHeight: number): IndexParseResult {
  // Classify composed text: some PDFs emit decomposed (NFD) Hangul that /[가-힣]/ would miss.
  const real = items.filter((i) => i.s.trim()).map((i) => ({ ...i, s: i.s.normalize("NFC") }));
  const size = headwordSize(real);
  if (size === null) return { entries: [], unparsedRows: 0 };
  const tolerance = 1;
  // Body only: running headers/footers sit in the outer 6% of the page.
  const body = real.filter((i) => i.y > pageHeight * 0.06 && i.y < pageHeight * 0.94 && i.size < size * 1.6);
  const splits = columnSplits(body, pageWidth);
  const columnOf = (x: number) => splits.filter((s) => x >= s).length;

  const entries: IndexEntry[] = [];
  let unparsedRows = 0;
  const columns = splits.length + 1;

  for (let c = 0; c < columns; c++) {
    const colItems = body.filter((i) => columnOf(i.x) === c);
    let pending: IndexEntry | null = null; // entry still waiting for its page number
    let last: IndexEntry | null = null; // most recent entry (gloss may wrap under it)
    let row = 0;

    for (const r of rowsOf(colItems)) {
      const kinds = r.items.map((i) => kindOf(i.s));
      const isHead = (i: TextItem, k: Kind) => (k === "hangul" || k === "mixed") && Math.abs(i.size - size) <= tolerance;
      const firstLatin = kinds.findIndex((k) => k === "latin");
      const headItems = r.items.filter((i, idx) => isHead(i, kinds[idx]) && (firstLatin === -1 || idx < firstLatin));
      const glossItems = r.items.filter((_, idx) => kinds[idx] === "latin");
      const digitItems = r.items.filter((_, idx) => kinds[idx] === "digits");
      const pages = digitItems.flatMap((i) => parsePageNumbers(i.s));

      if (headItems.length) {
        const entry: IndexEntry = { hangul: join(headItems), glossEn: glossItems.length ? join(glossItems) : null, pages, column: c, row: row++ };
        if (pages.length) {
          entries.push(entry);
          pending = null;
        } else {
          pending = entry;
        }
        last = entry;
        continue;
      }
      if (pending && (glossItems.length || pages.length)) {
        if (glossItems.length) pending.glossEn = [pending.glossEn, join(glossItems)].filter(Boolean).join(" ");
        if (pages.length) {
          pending.pages = pages;
          entries.push(pending);
          pending = null;
        }
        continue;
      }
      if (last && glossItems.length && !pages.length && kinds.every((k) => k === "latin")) {
        last.glossEn = [last.glossEn, join(glossItems)].filter(Boolean).join(" ");
        continue;
      }
      if (kinds.every((k) => k === "other")) continue; // section letters such as ㄱ, ㄴ
      unparsedRows++;
    }
    if (pending) unparsedRows++;
  }
  return { entries, unparsedRows };
}
