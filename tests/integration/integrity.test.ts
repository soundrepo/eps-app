import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { integrityIssueTotal } from "@/domain/content/integrity";
import { fixedClock } from "@/server/clock";
import { auditContentIntegrity } from "@/server/services/integrity";
import { ensureBaseData } from "@/server/services/seed";
import { makeTestDb } from "../helpers/test-db";

/** Rows are inserted directly (bypassing the workflow), as an old backup or hand-edited package could. */
let t: ReturnType<typeof makeTestDb>;
const NOW = Date.UTC(2026, 10, 26, 3, 15);

beforeEach(() => {
  t = makeTestDb();
  ensureBaseData(t.db, fixedClock(NOW));
});
afterEach(() => t.close());

const run = (sql: string, ...params: unknown[]) => t.sqlite.prepare(sql).run(...params);

function addDocument(pageCount: number) {
  run(
    `insert into source_documents (id, title, original_filename, storage_key, sha256, byte_size, page_count) values ('doc1', 'Test book', 'book.pdf', 'sources/doc1.pdf', 'abc', 100, ?)`,
    pageCount,
  );
}

function addWord(id: string, origin: string, status = "published") {
  run(`insert into vocabulary_entries (id, hangul, hangul_search, meaning_ne, status, origin) values (?, ?, ?, 'शब्द', ?, ?)`, id, `단어${id}`, `단어${id}`, status, origin);
}

function addQuestion(id: string, opts: { section?: string; options?: number[]; correct?: number; audio?: boolean } = {}) {
  const section = opts.section ?? "reading";
  run(
    `insert into questions (id, section, family, stem_ko, correct_option, status, origin) values (?, ?, ?, ?, ?, 'published', 'manual_original')`,
    id,
    section,
    section === "reading" ? "vocab_grammar" : "conversation",
    `문제 ${id}`,
    opts.correct ?? 1,
  );
  for (const p of opts.options ?? [1, 2, 3, 4]) run(`insert into question_options (id, question_id, position, text_ko) values (?, ?, ?, ?)`, `${id}-${p}`, id, p, `보기 ${p}`);
}

describe("content integrity audit", () => {
  it("finds nothing wrong in the seeded demo content", () => {
    const report = auditContentIntegrity(t);
    expect(report.checked).toBeGreaterThan(60); // 22 words + 40 questions + grammar, dialogues, lesson…
    expect(report.counts).toEqual({ untraceable: 0, page_out_of_range: 0, options_invalid: 0, listening_no_audio: 0 });
    expect(integrityIssueTotal(report)).toBe(0);
  });

  it("flags published book-based content without a page reference, but not drafts or original content", () => {
    addWord("w1", "source_extracted");
    addWord("w2", "source_extracted", "draft");
    addWord("w3", "manual_original");
    const report = auditContentIntegrity(t);
    expect(report.counts.untraceable).toBe(1);
    expect(report.findings).toEqual([{ kind: "untraceable", type: "vocabulary", id: "w1", titleKo: "단어w1" }]);
  });

  it("flags page references beyond the document's pages", () => {
    addDocument(10);
    addWord("w1", "source_authored");
    addWord("w2", "source_authored");
    run(`insert into content_source_refs (id, entity_type, entity_id, document_id, page_from, page_to) values ('r1', 'vocabulary', 'w1', 'doc1', 3, 4)`);
    run(`insert into content_source_refs (id, entity_type, entity_id, document_id, page_from, page_to) values ('r2', 'vocabulary', 'w2', 'doc1', 9, 12)`);
    const report = auditContentIntegrity(t);
    expect(report.counts).toMatchObject({ untraceable: 0, page_out_of_range: 1 });
    expect(report.findings.map((f) => f.id)).toEqual(["w2"]);
  });

  it("flags questions without exactly four options, and listening questions without audio", () => {
    addQuestion("ok");
    addQuestion("three", { options: [1, 2, 3] });
    addQuestion("empty", { options: [] });
    addQuestion("silent", { section: "listening" });
    const report = auditContentIntegrity(t);
    expect(report.findings.filter((f) => f.kind === "options_invalid").map((f) => f.id)).toEqual(["empty", "three"]);
    expect(report.findings.filter((f) => f.kind === "listening_no_audio").map((f) => f.id)).toEqual(["silent"]);
    expect(report.findings.some((f) => f.id === "ok")).toBe(false);
  });
});
