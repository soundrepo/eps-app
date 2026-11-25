import "server-only";
import { getBookProfile } from "@/config/book-profiles";
import type { PageKind, PageQuality, PageReviewStatus, PermissionStatus } from "@/domain/model/enums";
import type { QualityReason } from "@/domain/pdf/quality";
import type { ProposedUnit } from "@/domain/structure/propose";
import { getDb, type DbHandle } from "../db/client";
import { kickExtractionRunner } from "../jobs/runner";
import * as sources from "../repositories/sources";
import { countIndexedVocabulary, vocabularyIndexPages } from "../services/drafts";
import { buildProposal, findProfileFor } from "../services/structure";

/** View models for the Content Studio source screens (document, page, structure). */

export interface SourceDocumentDetail {
  id: string;
  title: string;
  edition: string | null;
  publisher: string | null;
  pageCount: number | null;
  byteSize: number;
  originalFilename: string;
  importedAt: number;
  permissionStatus: PermissionStatus;
  licenceNote: string | null;
  extractionStatus: "pending" | "running" | "completed" | "partial" | "failed";
  job: { status: string; processed: number; total: number; error: string | null } | null;
  quality: Partial<Record<PageQuality, number>>;
  flagged: { pageNumber: number; quality: PageQuality; reasons: QualityReason[]; reviewStatus: PageReviewStatus }[];
  profile: { key: string; labelNe: string } | null;
  structureApplied: boolean;
  search: { query: string; pages: number[] } | null;
  /** Vocabulary-index pages known (confirmed page kinds or the matched profile). */
  vocabIndexPages: number;
  /** Vocabulary items drafted from this document's index so far. */
  vocabularyDrafts: number;
}

const FLAGGED: readonly PageQuality[] = ["no_text", "garbled", "error", "low_text", "blank"];

export function getSourceDocument(id: string, query?: string, handle: DbHandle = getDb()): SourceDocumentDetail | null {
  const { db } = handle;
  const doc = sources.getDocument(db, id);
  if (!doc) return null;
  const job = sources.latestJobFor(db, id);
  if (job && (job.status === "queued" || job.status === "interrupted")) kickExtractionRunner();
  const extracted = doc.extractionStatus === "completed" || doc.extractionStatus === "partial";
  const profile = extracted ? findProfileFor(handle, id) : null;
  const q = query?.trim() ?? "";
  return {
    id: doc.id,
    title: doc.title,
    edition: doc.edition,
    publisher: doc.publisher,
    pageCount: doc.pageCount,
    byteSize: doc.byteSize,
    originalFilename: doc.originalFilename,
    importedAt: doc.importedAt,
    permissionStatus: doc.permissionStatus,
    licenceNote: doc.licenceNote,
    extractionStatus: doc.extractionStatus,
    job: job ? { status: job.status, processed: job.processed, total: job.total, error: job.error } : null,
    quality: sources.qualityCounts(db, id),
    flagged: sources.listPageSummaries(db, id, { qualities: FLAGGED }).map((p) => ({
      pageNumber: p.pageNumber,
      quality: p.quality,
      reasons: p.qualityReasons as QualityReason[],
      reviewStatus: p.reviewStatus,
    })),
    profile: profile ? { key: profile.key, labelNe: profile.labelNe } : null,
    structureApplied: !!doc.bookProfileKey,
    search: q ? { query: q, pages: sources.searchPages(db, id, q).map((r) => r.pageNumber) } : null,
    vocabIndexPages: extracted ? vocabularyIndexPages(handle, id, profile?.key ?? doc.bookProfileKey).length : 0,
    vocabularyDrafts: countIndexedVocabulary(handle, id),
  };
}

export interface SourcePageDetail {
  documentId: string;
  documentTitle: string;
  pageCount: number;
  /** Stored PDF size: the viewer's range transport needs it up front. */
  byteSize: number;
  pageNumber: number;
  printedLabel: string | null;
  text: string;
  manualText: string | null;
  quality: PageQuality;
  reasons: QualityReason[];
  extractionError: string | null;
  reviewStatus: PageReviewStatus;
  pageKind: PageKind | null;
  audioTracks: number[];
}

export function getSourcePage(id: string, pageNumber: number, handle: DbHandle = getDb()): SourcePageDetail | null {
  const { db } = handle;
  const doc = sources.getDocument(db, id);
  if (!doc || !doc.pageCount || pageNumber < 1 || pageNumber > doc.pageCount) return null;
  const page = sources.getPage(db, id, pageNumber);
  return {
    documentId: doc.id,
    documentTitle: doc.title,
    pageCount: doc.pageCount,
    byteSize: doc.byteSize,
    pageNumber,
    printedLabel: page?.printedLabel ?? null,
    text: page?.normalizedText ?? "",
    manualText: page?.manualText ?? null,
    quality: page?.quality ?? "pending",
    reasons: (page?.qualityReasons ?? []) as QualityReason[],
    extractionError: page?.extractionError ?? null,
    reviewStatus: page?.reviewStatus ?? "unreviewed",
    pageKind: page?.pageKind ?? null,
    audioTracks: page?.audioTracks ?? [],
  };
}

export interface StructureView {
  documentId: string;
  documentTitle: string;
  profile: { key: string; labelNe: string } | null;
  ready: boolean;
  applied: boolean;
  units: ProposedUnit[];
  trackPagesByUnit: Record<string, number>;
  kindCounts: Partial<Record<PageKind, number>>;
  headingMismatches: number[];
  pageKindCount: number;
}

export function getStructure(id: string, handle: DbHandle = getDb()): StructureView | null {
  const doc = sources.getDocument(handle.db, id);
  if (!doc) return null;
  const ready = doc.extractionStatus === "completed" || doc.extractionStatus === "partial";
  const profile = ready ? (findProfileFor(handle, id) ?? (doc.bookProfileKey ? getBookProfile(doc.bookProfileKey) ?? null : null)) : null;
  const base = { documentId: doc.id, documentTitle: doc.title, ready, applied: !!doc.bookProfileKey };
  if (!profile) {
    return { ...base, profile: null, units: [], trackPagesByUnit: {}, kindCounts: {}, headingMismatches: [], pageKindCount: 0 };
  }
  const proposal = buildProposal(handle, id, profile);
  const trackPagesByUnit: Record<string, number> = {};
  for (const u of proposal.units) {
    trackPagesByUnit[`${u.kind}-${u.number}`] = proposal.tracks.filter((t) => t.pageNumber >= u.pageFrom && t.pageNumber <= u.pageTo).length;
  }
  return {
    ...base,
    profile: { key: profile.key, labelNe: profile.labelNe },
    units: proposal.units,
    trackPagesByUnit,
    kindCounts: proposal.kindCounts,
    headingMismatches: proposal.headingMismatches,
    pageKindCount: proposal.pageKinds.length,
  };
}
