import { QUESTION_FAMILIES } from "@/domain/model/enums";
import type { DbHandle } from "@/server/db/client";

/** Families by section, as in the UBT preset (reading families first). */
const READING = QUESTION_FAMILIES.slice(0, 4);
const LISTENING = QUESTION_FAMILIES.slice(4);

/**
 * Inserts a large synthetic question bank for performance tests: `count` questions split evenly
 * between reading and listening, each with four options. The text is generated placeholder text
 * ("합성 문제 123"), never book content, and lives only in the temporary test database.
 */
export function insertSyntheticBank(handle: DbHandle, opts: { count: number; status?: "published" | "draft"; prefix?: string; now: number }) {
  const { sqlite } = handle;
  const status = opts.status ?? "published";
  const prefix = opts.prefix ?? "syn";
  const q = sqlite.prepare(
    `insert into questions (id, section, family, stem_ko, stem_ne, correct_option, explanation_ne, difficulty, status, origin, version, external_key, created_at, updated_at, published_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual_original', 1, ?, ?, ?, ?)`,
  );
  const o = sqlite.prepare(`insert into question_options (id, question_id, position, text_ko, text_ne) values (?, ?, ?, ?, ?)`);
  sqlite.transaction(() => {
    for (let i = 0; i < opts.count; i++) {
      const listening = i % 2 === 1;
      const families = listening ? LISTENING : READING;
      const id = `${prefix}-q-${i}`;
      const at = opts.now - (opts.count - i) * 1000;
      q.run(
        id,
        listening ? "listening" : "reading",
        families[i % families.length],
        `합성 문제 ${i}: 다음 중 알맞은 것을 고르십시오.`,
        `कृत्रिम प्रश्न ${i}`,
        (i % 4) + 1,
        `कृत्रिम व्याख्या ${i}`,
        (i % 5) + 1,
        status,
        `${prefix}:${i}`,
        at,
        at,
        status === "published" ? at : null,
      );
      for (let p = 1; p <= 4; p++) o.run(`${id}-o${p}`, id, p, `보기 ${i}-${p}`, `विकल्प ${p}`);
    }
  })();
}
