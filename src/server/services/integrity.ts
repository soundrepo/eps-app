import "server-only";
import { INTEGRITY_LIST_LIMIT, emptyIntegrityCounts, type IntegrityFinding, type IntegrityKind, type IntegrityReport } from "@/domain/content/integrity";
import { SOURCE_BASED_ORIGINS } from "@/domain/model/enums";
import type { ContentEditType } from "@/domain/schemas/content";
import type { DbHandle } from "../db/client";

/**
 * Read-only audit of published content (see domain/content/integrity). Table and column names are
 * code constants, never user input.
 */
const TABLES: { type: ContentEditType; table: string; entity: string; title: string }[] = [
  { type: "vocabulary", table: "vocabulary_entries", entity: "vocabulary", title: "hangul" },
  { type: "grammar", table: "grammar_patterns", entity: "grammar", title: "pattern" },
  { type: "dialogue", table: "dialogues", entity: "dialogue", title: "title_ko" },
  { type: "info", table: "info_topics", entity: "info", title: "coalesce(title_ko, title_ne)" },
  { type: "lesson", table: "lessons", entity: "lesson", title: "title_ko" },
  { type: "question", table: "questions", entity: "question", title: "stem_ko" },
];

const SOURCE_ORIGINS = SOURCE_BASED_ORIGINS.map((o) => `'${o}'`).join(", ");

type Row = { id: string; titleKo: string };

export function auditContentIntegrity(handle: DbHandle): IntegrityReport {
  const { sqlite } = handle;
  const counts = emptyIntegrityCounts();
  const findings: IntegrityFinding[] = [];
  const add = (kind: IntegrityKind, type: ContentEditType, rows: Row[]) => {
    counts[kind] += rows.length;
    for (const r of rows) if (findings.length < INTEGRITY_LIST_LIMIT) findings.push({ kind, type, id: r.id, titleKo: r.titleKo });
  };

  let checked = 0;
  for (const t of TABLES) {
    checked += (sqlite.prepare(`select count(*) as n from "${t.table}" where status = 'published'`).get() as { n: number }).n;

    add(
      "untraceable",
      t.type,
      sqlite
        .prepare(
          `select c.id, ${t.title} as titleKo from "${t.table}" c
           where c.status = 'published' and c.origin in (${SOURCE_ORIGINS})
             and not exists (select 1 from content_source_refs r where r.entity_type = ? and r.entity_id = c.id)
           order by c.id`,
        )
        .all(t.entity) as Row[],
    );

    add(
      "page_out_of_range",
      t.type,
      sqlite
        .prepare(
          `select distinct c.id, ${t.title} as titleKo from "${t.table}" c
           join content_source_refs r on r.entity_type = ? and r.entity_id = c.id
           join source_documents d on d.id = r.document_id
           where c.status = 'published' and d.page_count is not null
             and (r.page_from > d.page_count or coalesce(r.page_to, r.page_from) > d.page_count)
           order by c.id`,
        )
        .all(t.entity) as Row[],
    );
  }

  add(
    "options_invalid",
    "question",
    sqlite
      .prepare(
        `select q.id, q.stem_ko as titleKo from questions q
         where q.status = 'published' and (
           (select count(*) from question_options o where o.question_id = q.id) <> 4
           or (select count(distinct o.position) from question_options o where o.question_id = q.id and o.position between 1 and 4) <> 4
           or not exists (select 1 from question_options o where o.question_id = q.id and o.position = q.correct_option))
         order by q.id`,
      )
      .all() as Row[],
  );

  add(
    "listening_no_audio",
    "question",
    sqlite.prepare(`select id, stem_ko as titleKo from questions where status = 'published' and section = 'listening' and audio_asset_id is null order by id`).all() as Row[],
  );

  return { checked, counts, findings };
}
