import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { BOOK_PROFILES, type BookProfile } from "@/config/book-profiles";
import { matchesProfile, proposeStructure, type StructureProposal } from "@/domain/structure/propose";
import type { TextItem } from "@/domain/pdf/text";
import type { Clock } from "../clock";
import type { DbHandle } from "../db/client";
import { chapters, contentSourceRefs, lessons, sourcePages } from "../db/schema";
import { getDocument, setPageKinds, updateDocument } from "../repositories/sources";

/**
 * Structure proposal and application for an imported document. The proposal is computed on
 * demand from the extracted pages; applying writes chapters, lessons (as DRAFTS — they need
 * Nepali titles and review before learners see them), source references and confirmed page kinds.
 */

export function findProfileFor(handle: DbHandle, documentId: string): BookProfile | null {
  const doc = getDocument(handle.db, documentId);
  if (!doc) return null;
  const early = handle.db
    .select({ pageNumber: sourcePages.pageNumber, text: sourcePages.normalizedText })
    .from(sourcePages)
    .where(eq(sourcePages.documentId, documentId))
    .orderBy(asc(sourcePages.pageNumber))
    .limit(8)
    .all()
    .map((p) => ({ pageNumber: p.pageNumber, text: p.text ?? "" }));
  return BOOK_PROFILES.find((profile) => matchesProfile(profile, doc.pageCount, early)) ?? null;
}

export function buildProposal(handle: DbHandle, documentId: string, profile: BookProfile): StructureProposal {
  const pages = handle.db
    .select({
      pageNumber: sourcePages.pageNumber,
      text: sourcePages.normalizedText,
      items: sourcePages.textItems,
      audioTracks: sourcePages.audioTracks,
      quality: sourcePages.quality,
    })
    .from(sourcePages)
    .where(eq(sourcePages.documentId, documentId))
    .orderBy(asc(sourcePages.pageNumber))
    .all()
    .map((p) => ({
      pageNumber: p.pageNumber,
      text: p.text ?? "",
      items: (p.items as TextItem[] | null) ?? null,
      audioTracks: p.audioTracks,
      quality: p.quality,
    }));
  return proposeStructure(profile, pages);
}

const chapterId = (doc: string, part: string) => `src-${doc}-${part}`;
const lessonId = (doc: string, kind: string, n: number) => `src-${doc}-${kind === "preliminary" ? "u" : "c"}${n}`;

export interface AppliedStructure {
  lessons: number;
  pageKinds: number;
}

export function applyStructure(handle: DbHandle, documentId: string, proposal: StructureProposal, clock: Clock): AppliedStructure {
  const now = clock.now();
  const { db } = handle;
  db.transaction((tx) => {
    const t = tx as unknown as typeof db;
    const parts = [
      { key: "basics" as const, titleKo: "예비편", sort: 1 },
      { key: "daily" as const, titleKo: "본편", sort: 2 },
    ];
    for (const part of parts) {
      const units = proposal.units.filter((u) => u.part === part.key);
      if (!units.length) continue;
      t.insert(chapters)
        .values({
          id: chapterId(documentId, part.key),
          documentId,
          part: part.key,
          titleKo: part.titleKo,
          titleNe: "",
          pageFrom: units[0].pageFrom,
          pageTo: units.at(-1)!.pageTo,
          sortOrder: 100 + part.sort,
          origin: "source_extracted",
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: chapters.id,
          set: { pageFrom: units[0].pageFrom, pageTo: units.at(-1)!.pageTo, updatedAt: now },
        })
        .run();
    }

    const ids = proposal.units.map((u) => lessonId(documentId, u.kind, u.number));
    t.delete(contentSourceRefs).where(and(eq(contentSourceRefs.entityType, "lesson"), inArray(contentSourceRefs.entityId, ids))).run();
    proposal.units.forEach((u, i) => {
      const id = lessonId(documentId, u.kind, u.number);
      t.insert(lessons)
        .values({
          id,
          chapterId: chapterId(documentId, u.part),
          number: u.number,
          titleKo: u.titleKo ?? `${u.number}`,
          titleNe: "",
          pageFrom: u.pageFrom,
          pageTo: u.pageTo,
          sortOrder: 1000 + i,
          status: "draft",
          origin: "source_extracted",
          externalKey: id,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: lessons.id,
          set: { titleKo: u.titleKo ?? `${u.number}`, pageFrom: u.pageFrom, pageTo: u.pageTo, updatedAt: now },
        })
        .run();
      t.insert(contentSourceRefs)
        .values({ id: `${id}-ref`, entityType: "lesson", entityId: id, documentId, pageFrom: u.pageFrom, pageTo: u.pageTo, lessonId: id })
        .run();
    });

    setPageKinds(t, documentId, new Map(proposal.pageKinds));
    updateDocument(t, documentId, { bookProfileKey: proposal.profileKey });
  });
  return { lessons: proposal.units.length, pageKinds: proposal.pageKinds.length };
}
