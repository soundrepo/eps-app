import type { Metadata } from "next";
import { ExamFormatCard } from "@/components/exam/exam-format-card";
import { ComingSoon } from "@/components/shell/coming-soon";
import { Notice } from "@/components/ui/notice";
import { DEFAULT_EXAM_PRESET_KEY, getExamPreset } from "@/config/exam-presets";
import { ne } from "@/i18n";

const copy = ne.sections.exam;

export const metadata: Metadata = { title: copy.title };

export default function ExamPage() {
  const preset = getExamPreset(DEFAULT_EXAM_PRESET_KEY);
  return (
    <ComingSoon
      title={copy.title}
      description={copy.description}
      features={copy.features}
      action={copy.action}
      reason={copy.reason}
      phase={7}
    >
      <div className="flex flex-col gap-4">
        <ExamFormatCard preset={preset} />
        <Notice tone="info">{ne.exam.scoreNote}</Notice>
      </div>
    </ComingSoon>
  );
}
