import { describe, expect, it } from "vitest";
import { BOOK_PROFILES, getBookProfile, type BookProfile } from "@/config/book-profiles";
import { PAGE_KINDS } from "@/domain/model/enums";
import { QUALITY_THRESHOLDS, classifyPage, needsAttention } from "@/domain/pdf/quality";
import { findColumnSplit, normalizeText, pageStats, readingOrderText, trackNumberCandidates, type TextItem } from "@/domain/pdf/text";
import { matchesProfile, proposeStructure, titleLines, type ProposalPage } from "@/domain/structure/propose";
import { sourceMetadataSchema, safeFilename } from "@/domain/schemas/source";
import { parseRange } from "@/server/http/range";

/** All strings below are original test text, not textbook content. */
const item = (s: string, x: number, y: number, size = 12, w = s.length * size * 0.6): TextItem => ({ s, x, y, w, h: size, size });

describe("normalizeText / pageStats", () => {
  it("composes decomposed Hangul (NFC) and tidies whitespace but keeps line breaks", () => {
    const decomposed = "한국어".normalize("NFD");
    expect(decomposed.length).toBeGreaterThan(3);
    expect(normalizeText(`  ${decomposed}\t  공부  \n\n\n\n다음 줄 `)).toBe("한국어 공부\n\n다음 줄");
  });

  it("counts scripts and broken characters", () => {
    const s = pageStats("안녕 abc नमस्ते \uFFFD\uE000 ㄱㅏ");
    expect(s.hangulCount).toBe(2);
    expect(s.latinCount).toBe(3);
    expect(s.devanagariCount).toBeGreaterThan(0);
    expect(s.replacementCount).toBe(1);
    expect(s.puaCount).toBe(1);
    expect(s.jamoCount).toBe(2);
    expect(s.charCount).toBe("안녕abcनमस्ते\uFFFD\uE000ㄱㅏ".length);
  });
});

describe("reading order", () => {
  it("reads lines top to bottom and left to right, inserting spaces at gaps", () => {
    const items = [item("둘째", 72, 700), item("첫째", 72, 760), item("줄", 160, 760)];
    expect(readingOrderText(items, 595)).toBe("첫째 줄\n둘째");
  });

  it("reads a two-column page column by column", () => {
    const items: TextItem[] = [];
    for (let i = 0; i < 8; i++) {
      items.push(item(`왼쪽${i}`, 60, 760 - i * 20, 12, 120));
      items.push(item(`오른쪽${i}`, 340, 760 - i * 20, 12, 120));
    }
    expect(findColumnSplit(items, 595)).not.toBeNull();
    const text = readingOrderText(items, 595);
    expect(text.indexOf("왼쪽7")).toBeLessThan(text.indexOf("오른쪽0"));
  });

  it("does not split single-column pages", () => {
    const items = Array.from({ length: 15 }, (_, i) => item(`가로지르는 긴 문장 ${i}`, 60, 760 - i * 20, 12, 450));
    expect(findColumnSplit(items, 595)).toBeNull();
  });

  it("finds small digit-only track markers near the top only", () => {
    const items = [item("12", 540, 800, 8), item("3", 540, 790, 8), item("45", 300, 100, 8), item("7", 540, 800, 14), item("1a", 540, 800, 8)];
    expect(trackNumberCandidates(items, 842)).toEqual([3, 12]);
  });
});

describe("page quality classifier", () => {
  const classify = (text: string, imageOps = 0) => classifyPage({ text, stats: pageStats(text), imageOps });

  it("classifies empty and filler pages as blank", () => {
    expect(classify("")).toEqual({ quality: "blank", reasons: ["empty"] });
    expect(classify("MEMO")).toEqual({ quality: "blank", reasons: ["filler_memo"] });
  });

  it("flags image-only pages as no_text (possible scans) and never invents text", () => {
    expect(classify("", 3)).toEqual({ quality: "no_text", reasons: ["image_only"] });
    expect(classify("12", 1).quality).toBe("no_text");
  });

  it("flags broken encodings as garbled", () => {
    expect(classify("가나다 ".repeat(10) + "\uFFFD".repeat(QUALITY_THRESHOLDS.brokenChars)).reasons).toContain("replacement_chars");
    expect(classify("가나다 ".repeat(10) + "\uE000".repeat(5)).reasons).toContain("private_use_chars");
    expect(classify("ㄱㅏㄴㅏ".repeat(12)).reasons).toContain("decomposed_jamo");
    const mojibake = Buffer.from("한국어 공부를 합니다", "utf8").toString("latin1");
    expect(classify(`${mojibake} ${mojibake}`).quality).toBe("garbled");
  });

  it("separates low-text pages from normal pages", () => {
    expect(classify("짧은 표지 글")).toEqual({ quality: "low_text", reasons: ["little_text"] });
    const long = "이 문장은 시험을 위해 새로 쓴 한국어 문장입니다. ".repeat(3);
    expect(pageStats(long).letterCount).toBeGreaterThanOrEqual(QUALITY_THRESHOLDS.lowTextLetters);
    expect(classify(long).quality).toBe("ok");
  });

  it("only asks for attention where a person must act", () => {
    expect(needsAttention("no_text")).toBe(true);
    expect(needsAttention("garbled")).toBe(true);
    expect(needsAttention("error")).toBe(true);
    expect(needsAttention("ok")).toBe(false);
    expect(needsAttention("blank")).toBe(false);
  });
});

/** A tiny synthetic profile: 2 preliminary units + 2 chapters of 3 pages. */
const tiny: BookProfile = {
  key: "tiny-test",
  labelNe: "परीक्षण पुस्तक",
  match: { pageCount: 12, identifier: "TEST-ISBN-1", identifierPages: [1, 2] },
  preliminary: { range: [2, 5], unitStarts: [2, 4] },
  chapters: { count: 2, firstPage: 6, pagesPerChapter: 3, template: ["chapter_opener", "vocabulary", "listening_practice"] },
  fixedRanges: [
    { from: 1, to: 1, kind: "front_matter" },
    { from: 12, to: 12, kind: "answers" },
  ],
  headingLabels: { chapter_opener: "CHAPTER", vocabulary: "VOCABULARY" },
  trackPageKinds: ["listening_practice", "hangul"],
};

function tinyPages(): ProposalPage[] {
  return Array.from({ length: 12 }, (_, i) => {
    const n = i + 1;
    const opener = n === 6 || n === 9;
    return {
      pageNumber: n,
      text: n === 1 ? "TEST-ISBN-1" : opener ? "C H A P T E R 1" : n === 7 ? "VOCABULARY" : n === 11 ? "" : "본문",
      items: opener ? [item("새로운 단원", 72, 760, 28), item("New Unit", 72, 730, 16), item("본문", 72, 600, 10)] : null,
      audioTracks: n === 8 ? [5, 6] : n === 3 ? [1] : n === 7 ? [9] : [],
      quality: n === 11 ? "blank" : "ok",
    };
  });
}

describe("structure proposal", () => {
  it("recognises a profile by page count + identifier only", () => {
    expect(matchesProfile(tiny, 12, [{ pageNumber: 1, text: "TEST - ISBN - 1" }].map((p) => ({ ...p, text: p.text.replace(/ /g, "") })))).toBe(true);
    expect(matchesProfile(tiny, 13, [{ pageNumber: 1, text: "TEST-ISBN-1" }])).toBe(false);
    expect(matchesProfile(tiny, 12, [{ pageNumber: 5, text: "TEST-ISBN-1" }])).toBe(false);
  });

  it("reads unit titles from the page's own largest lines", () => {
    expect(titleLines([item("작은 글", 0, 100, 9), item("큰 제목", 0, 200, 30), item("Big Title", 0, 170, 18)])).toEqual({
      titleKo: "큰 제목",
      titleEn: "Big Title",
    });
    expect(titleLines(null)).toEqual({ titleKo: null, titleEn: null });
  });

  it("proposes units, page kinds, tracks and heading mismatches", () => {
    const p = proposeStructure(tiny, tinyPages());
    expect(p.units.map((u) => [u.kind, u.number, u.pageFrom, u.pageTo])).toEqual([
      ["preliminary", 1, 2, 3],
      ["preliminary", 2, 4, 5],
      ["chapter", 1, 6, 8],
      ["chapter", 2, 9, 11],
    ]);
    expect(p.units[2]).toMatchObject({ titleKo: "새로운 단원", titleEn: "New Unit", part: "daily" });
    const kinds = new Map(p.pageKinds);
    expect(kinds.get(1)).toBe("front_matter");
    expect(kinds.get(3)).toBe("hangul");
    expect(kinds.get(6)).toBe("chapter_opener");
    expect(kinds.get(11)).toBe("blank"); // detected blank wins over the template
    expect(kinds.get(12)).toBe("answers");
    expect(p.pageKinds).toHaveLength(12);
    // Tracks only on track-bearing kinds (page 7 is vocabulary → ignored).
    expect(p.tracks).toEqual([
      { pageNumber: 3, tracks: [1] },
      { pageNumber: 8, tracks: [5, 6] },
    ]);
    // Letter-spaced "C H A P T E R" matches; page 10 (vocabulary) lacks its label.
    expect(p.headingMismatches).toEqual([10]);
    expect(Object.values(p.kindCounts).reduce((a, b) => a + (b ?? 0), 0)).toBe(12);
  });

  it("ships a valid profile for the supplied textbook (structure only, no book text)", () => {
    const profile = getBookProfile("eps-topik-new-1-2024");
    expect(profile).toBeDefined();
    for (const p of BOOK_PROFILES) {
      const ch = p.chapters;
      expect(ch.template).toHaveLength(ch.pagesPerChapter);
      for (const k of [...ch.template, ...p.fixedRanges.map((r) => r.kind), ...p.trackPageKinds]) expect(PAGE_KINDS).toContain(k);
      const lastChapterPage = ch.firstPage + ch.count * ch.pagesPerChapter - 1;
      expect(lastChapterPage).toBeLessThanOrEqual(p.match.pageCount);
      expect(p.preliminary.range[1]).toBeLessThan(ch.firstPage);
    }
  });
});

describe("source metadata", () => {
  it("validates metadata and keeps only a file's base name", () => {
    const parsed = sourceMetadataSchema.parse({ title: "  परीक्षण  ", permissionStatus: "permitted", originalFilename: "book.pdf", edition: "" });
    expect(parsed).toMatchObject({ title: "परीक्षण", edition: null, permissionStatus: "permitted" });
    expect(sourceMetadataSchema.safeParse({ title: "", permissionStatus: "permitted", originalFilename: "a.pdf" }).success).toBe(false);
    expect(sourceMetadataSchema.safeParse({ title: "x", permissionStatus: "maybe", originalFilename: "a.pdf" }).success).toBe(false);
    expect(safeFilename("C:\\Users\\someone\\private\\book.pdf")).toBe("book.pdf");
    expect(safeFilename("../../etc/passwd")).toBe("passwd");
  });
});

describe("HTTP Range parsing", () => {
  it("parses single byte ranges and rejects bad ones", () => {
    expect(parseRange(null, 100)).toBeNull();
    expect(parseRange("bytes=0-9", 100)).toEqual({ start: 0, end: 9 });
    expect(parseRange("bytes=90-", 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange("bytes=50-500", 100)).toEqual({ start: 50, end: 99 });
    expect(parseRange("bytes=100-", 100)).toBe("invalid");
    expect(parseRange("bytes=9-0", 100)).toBe("invalid");
    expect(parseRange("bytes=-", 100)).toBe("invalid");
    expect(parseRange("bytes=0-1,5-6", 100)).toBe("invalid");
    expect(parseRange("items=0-1", 100)).toBe("invalid");
  });
});
