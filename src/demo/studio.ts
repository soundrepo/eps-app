/**
 * DEMO STUDIO DATA — an invented sample document and review queue that show how the Content
 * Studio looks after an import. It is deliberately NOT the user's textbook (different title,
 * page count and items) and is only shown under the "डेमो पूर्वावलोकन" switch.
 */
import type { StudioView } from "@/domain/views/studio";

const DAY = 24 * 60 * 60 * 1000;

export function buildDemoStudio(now: number): StudioView {
  return {
    origin: "demo",
    integrity: null,
    documents: [
      {
        id: "demo-doc",
        title: "नमुना पाठ्यपुस्तक (डेमो)",
        edition: "डेमो संस्करण",
        pageCount: 120,
        importedAt: now - 3 * DAY,
        permission: "permitted",
        extractionStatus: "completed",
        quality: { ok: 112, blank: 4, low_text: 2, no_text: 1, garbled: 1, error: 0 },
        mappedChapters: 10,
      },
    ],
    reviewQueue: [
      { id: "demo-r1", type: "vocabulary", titleKo: "안전모", titleNe: "सुरक्षा हेलमेट", status: "in_review", sourcePage: 34, issues: 0 },
      { id: "demo-r2", type: "vocabulary", titleKo: "장갑", titleNe: null, status: "draft", sourcePage: 34, issues: 1 },
      { id: "demo-r3", type: "grammar", titleKo: "-(으)세요", titleNe: "विनम्र अनुरोध र निर्देशन", status: "in_review", sourcePage: 36, issues: 0 },
      { id: "demo-r4", type: "dialogue", titleKo: "첫 출근", titleNe: "कामको पहिलो दिन", status: "draft", sourcePage: 37, issues: 2 },
      { id: "demo-r5", type: "question", titleKo: "알맞은 단어 고르기 — 안전모", titleNe: "मिल्ने शब्द छान्ने", status: "draft", sourcePage: 34, issues: 1 },
      { id: "demo-r6", type: "culture", titleKo: "인사 예절", titleNe: "कोरियाली अभिवादन", status: "published", sourcePage: 39, issues: 0 },
      { id: "demo-r7", type: "vocabulary", titleKo: "공장", titleNe: "कारखाना", status: "published", sourcePage: 33, issues: 0 },
      { id: "demo-r8", type: "question", titleKo: "그림 보고 고르기 — 장갑", titleNe: "चित्र हेरेर छान्ने", status: "rejected", sourcePage: 34, issues: 1 },
    ],
  };
}
