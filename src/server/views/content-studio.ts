import "server-only";
import { and, asc, count, eq, inArray, like, ne as notEq, or, sql, type SQL } from "drizzle-orm";
import { allowedActions, type WorkflowAction } from "@/domain/content/workflow";
import { CONTENT_STATUSES, type ContentStatus } from "@/domain/model/enums";
import type { ContentEditType } from "@/domain/schemas/content";
import { getDb, type DbHandle } from "../db/client";
import { contentSourceRefs, dialogues, grammarPatterns, infoTopics, lessons, questions, vocabularyEntries } from "../db/schema";
import { listAudioChoices, listRevisions, loadItem, type LoadedItem, type RevisionView } from "../services/content-editor";

/** View models for the Content Studio list and editor screens. */

export const CONTENT_PAGE_SIZE = 50;

export interface ContentListRow {
  id: string;
  titleKo: string;
  titleNe: string;
  glossEn: string | null;
  status: ContentStatus;
  nepaliPending: boolean;
  source: { documentId: string; page: number } | null;
}

export interface ContentListView {
  type: ContentEditType;
  status: ContentStatus | null;
  q: string;
  page: number;
  pageCount: number;
  total: number;
  counts: Record<ContentStatus, number>;
  rows: ContentListRow[];
}

const ENTITY = { vocabulary: "vocabulary", grammar: "grammar", dialogue: "dialogue", info: "info", lesson: "lesson", question: "question" } as const;

function columns(type: ContentEditType) {
  switch (type) {
    case "vocabulary":
      return { t: vocabularyEntries, ko: vocabularyEntries.hangul, ne: vocabularyEntries.meaningNe, en: vocabularyEntries.glossEn, sort: vocabularyEntries.sortOrder };
    case "grammar":
      return { t: grammarPatterns, ko: grammarPatterns.pattern, ne: grammarPatterns.titleNe, en: sql<string | null>`null`, sort: grammarPatterns.sortOrder };
    case "dialogue":
      return { t: dialogues, ko: dialogues.titleKo, ne: dialogues.titleNe, en: sql<string | null>`null`, sort: dialogues.sortOrder };
    case "info":
      return { t: infoTopics, ko: sql<string>`coalesce(${infoTopics.titleKo}, '')`, ne: infoTopics.titleNe, en: sql<string | null>`null`, sort: infoTopics.sortOrder };
    case "lesson":
      return { t: lessons, ko: lessons.titleKo, ne: lessons.titleNe, en: sql<string | null>`null`, sort: lessons.sortOrder };
    case "question":
      return { t: questions, ko: sql<string>`coalesce(nullif(${questions.passageKo}, ''), ${questions.stemKo})`, ne: sql<string>`coalesce(${questions.stemNe}, '')`, en: sql<string | null>`null`, sort: questions.createdAt };
  }
}

export function getContentList(params: { type: ContentEditType; status?: ContentStatus | null; q?: string; page?: number }, handle: DbHandle = getDb()): ContentListView {
  const { db } = handle;
  const c = columns(params.type);
  const table = c.t as unknown as typeof vocabularyEntries;
  const q = (params.q ?? "").normalize("NFC").trim().slice(0, 100); // stored text is NFC
  const status = params.status ?? null;

  const filters: SQL[] = [notEq(table.origin, "demo")];
  if (q) filters.push(or(like(c.ko as never, `%${q}%`), like(c.ne as never, `%${q}%`))!);
  const base = and(...filters)!;

  const counts = Object.fromEntries(CONTENT_STATUSES.map((s) => [s, 0])) as Record<ContentStatus, number>;
  for (const r of db.select({ status: table.status, n: count() }).from(table).where(base).groupBy(table.status).all()) counts[r.status] = r.n;
  const where = status ? and(base, eq(table.status, status))! : base;
  const total = status ? counts[status] : Object.values(counts).reduce((a, b) => a + b, 0);
  const pageCount = Math.max(1, Math.ceil(total / CONTENT_PAGE_SIZE));
  const page = Math.min(Math.max(1, params.page ?? 1), pageCount);

  const rows = db
    .select({ id: table.id, titleKo: c.ko, titleNe: c.ne, glossEn: c.en, status: table.status })
    .from(table)
    .where(where)
    .orderBy(asc(c.sort), asc(table.id))
    .limit(CONTENT_PAGE_SIZE)
    .offset((page - 1) * CONTENT_PAGE_SIZE)
    .all();

  const ids = rows.map((r) => r.id);
  const sources = new Map<string, { documentId: string; page: number }>();
  if (ids.length) {
    for (const r of db
      .select({ id: contentSourceRefs.entityId, documentId: contentSourceRefs.documentId, page: sql<number>`min(${contentSourceRefs.pageFrom})` })
      .from(contentSourceRefs)
      .where(and(eq(contentSourceRefs.entityType, ENTITY[params.type]), inArray(contentSourceRefs.entityId, ids), sql`coalesce(${contentSourceRefs.note}, '') <> 'vocab_index'`))
      .groupBy(contentSourceRefs.entityId)
      .all()) {
      sources.set(r.id, { documentId: r.documentId, page: r.page });
    }
  }

  return {
    type: params.type,
    status,
    q,
    page,
    pageCount,
    total,
    counts,
    rows: rows.map((r) => ({ ...r, titleKo: r.titleKo ?? "", titleNe: r.titleNe ?? "", nepaliPending: !(r.titleNe ?? "").trim(), source: sources.get(r.id) ?? null })),
  };
}

export interface ContentEditorView extends LoadedItem {
  /** Audio files that a listening question can use. */
  audioChoices: { id: string; label: string }[];
  actions: WorkflowAction[];
  canRevise: boolean;
  revisions: RevisionView[];
}

export function getContentEditor(type: ContentEditType, id: string, handle: DbHandle = getDb()): ContentEditorView | null {
  const item = loadItem(handle, type, id);
  if (!item) return null;
  return {
    ...item,
    audioChoices: type === "question" ? listAudioChoices(handle) : [],
    actions: allowedActions(item.common.status),
    canRevise: item.common.status === "published",
    revisions: listRevisions(handle, type, id).reverse(),
  };
}
