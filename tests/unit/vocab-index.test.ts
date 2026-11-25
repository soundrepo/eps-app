import { describe, expect, it } from "vitest";
import { largestHangulLines } from "@/domain/content/headings";
import { parsePageNumbers, parseVocabularyIndexPage } from "@/domain/content/vocab-index";
import type { TextItem } from "@/domain/pdf/text";

/** Synthetic index rows with generic dictionary words chosen for the test (not textbook text). */
const W = 595;
const H = 842;
const item = (s: string, x: number, y: number, size: number): TextItem => ({ s, x, y, w: s.length * size * 0.55, h: size, size });

function row(col: 0 | 1, y: number, ko: string | string[] | null, en: string | null, page: string | null): TextItem[] {
  const [kx, ex, px] = col === 0 ? [60, 120, 260] : [310, 370, 510];
  const out: TextItem[] = [];
  if (ko) (Array.isArray(ko) ? ko : [ko]).forEach((k, i) => out.push(item(k, kx + i * 22, y, 10)));
  if (en) out.push(item(en, ex, y, 8));
  if (page) out.push(item(page, px, y, 8));
  return out;
}

function page(rows: TextItem[][]): TextItem[] {
  return [
    item("단어 찾아보기", 60, 800, 20), // page title (large)
    item("ㄱ", 60, 780, 11), // section letter
    ...rows.flat(),
    item("371", 290, 30, 9), // footer page number
  ];
}

describe("parsePageNumbers", () => {
  it("reads single pages, lists and short ranges", () => {
    expect(parsePageNumbers("52")).toEqual([52]);
    expect(parsePageNumbers("52, 118")).toEqual([52, 118]);
    expect(parsePageNumbers("60-62")).toEqual([60, 61, 62]);
    expect(parsePageNumbers("60~61")).toEqual([60, 61]);
    expect(parsePageNumbers("0")).toEqual([]);
  });
});

describe("parseVocabularyIndexPage", () => {
  const rows = [
    row(0, 760, "사과", "apple", "52"),
    row(0, 744, "기차", "train", "60"),
    row(0, 728, ["책상", "위"], "on the desk", "61"), // multi-item headword
    row(0, 712, "도서관", "library,", "70"),
    row(0, 696, null, "reading room", null), // wrapped gloss
    row(0, 680, "자동차", null, null), // gloss and page on the next row
    row(0, 664, null, "car", "75"),
    row(0, 648, "우산", "umbrella", "80"),
    row(0, 632, "의자", "chair", "81"),
    row(0, 616, "시계", "clock", "82"),
    row(1, 760, "바다", "sea", "90"),
    row(1, 744, "하늘", "sky", "91, 140"),
    row(1, 728, "구름", "cloud", "92"),
    row(1, 712, "나무", "tree", "93"),
    row(1, 696, "꽃", "flower", "94"),
    row(1, 680, "강", "river", "95"),
    row(1, 664, "산", "mountain", "96"),
    row(1, 648, "비", "rain", "97"),
  ];

  it("reads every entry with gloss and pages, column by column, skipping titles and footers", () => {
    const { entries, unparsedRows } = parseVocabularyIndexPage(page(rows), W, H);
    expect(unparsedRows).toBe(0);
    expect(entries).toHaveLength(16);
    expect(entries.slice(0, 3).map((e) => [e.hangul, e.glossEn, e.pages])).toEqual([
      ["사과", "apple", [52]],
      ["기차", "train", [60]],
      ["책상 위", "on the desk", [61]],
    ]);
    expect(entries.find((e) => e.hangul === "도서관")).toMatchObject({ glossEn: "library, reading room", pages: [70] });
    expect(entries.find((e) => e.hangul === "자동차")).toMatchObject({ glossEn: "car", pages: [75] });
    expect(entries.find((e) => e.hangul === "하늘")).toMatchObject({ pages: [91, 140], column: 1 });
    expect(entries.every((e) => !/단어 찾아보기|ㄱ/.test(e.hangul))).toBe(true);
  });

  it("keeps Hangul NFC-composed", () => {
    const decomposed = [row(0, 760, "사과".normalize("NFD"), "apple", "52"), ...rows.slice(1)];
    const { entries } = parseVocabularyIndexPage(page(decomposed), W, H);
    expect(entries[0].hangul).toBe("사과");
  });

  it("reports rows it cannot read instead of guessing", () => {
    const odd = [...rows, [item("12", 120, 600, 8)]]; // a stray number in the gloss column
    expect(parseVocabularyIndexPage(page(odd), W, H).unparsedRows).toBe(1);
    expect(parseVocabularyIndexPage([], W, H)).toEqual({ entries: [], unparsedRows: 0 });
  });
});

describe("largestHangulLines", () => {
  it("returns the lines in the page's largest Hangul size, top to bottom, ignoring Latin labels", () => {
    const items = [
      item("GRAMMAR", 60, 800, 24), // Latin section label is bigger but not Hangul
      item("-아서/어서", 60, 760, 16),
      item("설명 문장", 60, 740, 10),
      item("-(으)니까", 60, 500, 16),
      item("예문", 60, 480, 10),
    ];
    expect(largestHangulLines(items)).toEqual(["-아서/어서", "-(으)니까"]);
    expect(largestHangulLines(null)).toEqual([]);
    // A single big decorative syllable is not the heading.
    expect(largestHangulLines([item("가", 20, 300, 40), ...items])).toEqual(["-아서/어서", "-(으)니까"]);
    expect(largestHangulLines([item("Only English", 0, 100, 20)])).toEqual([]);
  });
});
