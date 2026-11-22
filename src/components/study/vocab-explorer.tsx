"use client";

import { Eye, SearchX } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { SearchField } from "@/components/ui/search-field";
import { EmptyState } from "@/components/ui/states";
import { ChoiceChips, ToggleChip } from "@/components/ui/toggle";
import { filterVocabulary } from "@/domain/content/vocab-search";
import { PARTS_OF_SPEECH, type PartOfSpeech, type TopicView, type VocabItemView } from "@/domain/views/content";
import { fill, ne } from "@/i18n";
import { VocabCard } from "./vocab-card";

/**
 * Searchable, filterable dictionary. Everything runs in the browser over the provided items,
 * so it works offline. Romanization is off by default (learn Hangul directly).
 */
export function VocabExplorer({
  items,
  topics,
  initialRomanization = false,
}: {
  items: readonly VocabItemView[];
  topics: readonly TopicView[];
  initialRomanization?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [topicId, setTopicId] = useState<string>("all");
  const [partOfSpeech, setPartOfSpeech] = useState<PartOfSpeech | "all">("all");
  const [romanization, setRomanization] = useState(initialRomanization);
  const [selfTest, setSelfTest] = useState(false);
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const romanHintId = useId();
  const selfTestHintId = useId();

  const results = useMemo(
    () => filterVocabulary(items, { query, topicId, partOfSpeech }),
    [items, query, topicId, partOfSpeech],
  );
  const topicLabel = (id: string) => topics.find((t) => t.id === id)?.labelNe;
  const usedPos = PARTS_OF_SPEECH.filter((p) => items.some((i) => i.partOfSpeech === p));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
        <SearchField
          label={ne.vocab.searchLabel}
          value={query}
          onValueChange={setQuery}
          placeholder={ne.vocab.searchPlaceholder}
        />
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
          <ChoiceChips
            label={ne.vocab.topicLabel}
            value={topicId}
            onValueChange={setTopicId}
            options={[{ value: "all", label: ne.common.all }, ...topics.map((t) => ({ value: t.id, label: t.labelNe }))]}
          />
          <Field id="vocab-pos" label={ne.vocab.posLabel}>
            <Select
              id="vocab-pos"
              value={partOfSpeech}
              onChange={(e) => setPartOfSpeech(e.target.value as PartOfSpeech | "all")}
            >
              <option value="all">{ne.common.all}</option>
              {usedPos.map((p) => (
                <option key={p} value={p}>
                  {ne.vocab.pos[p]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:items-start sm:gap-6">
          <div className="flex flex-col gap-1">
            <ToggleChip pressed={romanization} onPressedChange={setRomanization} describedBy={romanHintId}>
              {ne.common.romanizationToggle}
            </ToggleChip>
            <p id={romanHintId} className="text-xs text-ink-muted">
              {ne.common.romanizationHint}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <ToggleChip
              pressed={selfTest}
              onPressedChange={(on) => {
                setSelfTest(on);
                setRevealed(new Set());
              }}
              describedBy={selfTestHintId}
            >
              {ne.vocab.selfTest}
            </ToggleChip>
            <p id={selfTestHintId} className="text-xs text-ink-muted">
              {ne.vocab.selfTestHint}
            </p>
          </div>
        </div>
      </div>

      <p aria-live="polite" className="text-sm font-medium text-ink-muted">
        {fill(ne.vocab.resultCount, { total: items.length, shown: results.length })}
      </p>

      {results.length === 0 ? (
        <EmptyState icon={<SearchX />} title={ne.vocab.noResults}>
          {ne.vocab.noResultsHint}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {results.map((item) => {
            const hidden = selfTest && !revealed.has(item.id);
            return (
              <li key={item.id}>
                <VocabCard
                  item={item}
                  showRomanization={romanization}
                  topicLabel={topicLabel(item.topicId)}
                  meaningSlot={
                    hidden ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setRevealed((s) => new Set(s).add(item.id))}
                        aria-label={`${ne.vocab.reveal}: ${item.hangul}`}
                      >
                        <Eye aria-hidden="true" />
                        {ne.vocab.reveal}
                      </Button>
                    ) : undefined
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
