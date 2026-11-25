"use client";

import { ListPlus, Plus, Repeat, Search, Trash2, X } from "lucide-react";
import { useState, useTransition } from "react";
import {
  addWordToListAction,
  createListAction,
  deleteListAction,
  removeWordFromListAction,
  searchWordsAction,
  sendListToReviewAction,
} from "@/app/(shell)/revision/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { fill, ne } from "@/i18n";

type Word = { id: string; hangul: string; meaningNe: string };
type List = { id: string; name: string; words: Word[] };

const errorText = (e: string) => (e === "duplicate" ? ne.lists.duplicate : e === "invalid" ? ne.lists.nameRequired : ne.lists.failed);

/** Personal word lists: create, add words by search, remove, send to review, delete. */
export function WordLists({ lists }: { lists: List[] }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setError(ne.lists.nameRequired);
          start(async () => {
            const res = await createListAction(name);
            if (res.ok) {
              setName("");
              setError(null);
            } else setError(errorText(res.error));
          });
        }}
      >
        <Field id="new-list-name" label={ne.lists.newListLabel} error={error} className="min-w-0 flex-1">
          <Input id="new-list-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? "new-list-name-error" : undefined} />
        </Field>
        <Button type="submit" disabled={pending}>
          <ListPlus aria-hidden="true" />
          {ne.lists.newListAction}
        </Button>
      </form>
      {lists.length === 0 ? <p className="text-ink-muted">{ne.lists.noLists}</p> : null}
      <ul className="flex flex-col gap-5" data-testid="word-lists">
        {lists.map((l) => (
          <li key={l.id}>
            <ListCard list={l} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListCard({ list }: { list: List }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Word[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inList = new Set(list.words.map((w) => w.id));
  const searchId = `search-${list.id}`;

  return (
    <section aria-labelledby={`list-${list.id}`} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`list-${list.id}`} className="text-lg font-semibold">
          {list.name} <span className="text-sm font-normal text-ink-muted">· {fill(ne.lists.wordCount, { n: list.words.length })}</span>
        </h3>
        <div className="flex flex-wrap gap-2">
          {list.words.length ? (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await sendListToReviewAction(list.id);
                  setMessage(res.ok ? fill(ne.lists.toReviewDone, { n: res.added ?? 0 }) : ne.lists.failed);
                })
              }
            >
              <Repeat aria-hidden="true" />
              {ne.lists.toReview}
            </Button>
          ) : null}
          <ConfirmDialog
            trigger={
              <Button size="sm" variant="ghost">
                <Trash2 aria-hidden="true" />
                {ne.lists.deleteList}
              </Button>
            }
            title={ne.lists.deleteTitle}
            description={ne.lists.deleteBody}
            confirmLabel={ne.lists.deleteConfirm}
            tone="danger"
            onConfirm={async () => void (await deleteListAction(list.id))}
          />
        </div>
      </header>

      {list.words.length ? (
        <ul className="flex flex-wrap gap-2">
          {list.words.map((w) => (
            <li key={w.id} className="flex items-center gap-1 rounded-full border border-line bg-canvas py-1 pl-3 pr-1 text-sm">
              <span lang="ko" className="font-semibold">{w.hangul}</span>
              <span className="text-ink-muted">{w.meaningNe}</span>
              <button
                type="button"
                className="grid size-7 place-items-center rounded-full hover:bg-surface-sunken"
                aria-label={fill(ne.lists.removeLabel, { word: w.hangul })}
                onClick={() => start(async () => void (await removeWordFromListAction({ listId: list.id, wordId: w.id })))}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">{ne.lists.emptyList}</p>
      )}

      <form
        role="search"
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => setResults(await searchWordsAction(query)));
        }}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label htmlFor={searchId} className="text-sm font-medium">{ne.lists.searchLabel}</label>
          <Input id={searchId} type="search" value={query} maxLength={40} placeholder={ne.lists.searchPlaceholder} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          <Search aria-hidden="true" />
          {ne.lists.searchLabel.split(" ").slice(-1)[0]}
        </Button>
      </form>
      {results ? (
        results.length ? (
          <ul className="flex flex-col divide-y divide-line rounded-[var(--radius-control)] border border-line" data-testid={`search-results-${list.id}`}>
            {results.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span>
                  <span lang="ko" className="font-semibold">{w.hangul}</span> <span className="text-ink-muted">{w.meaningNe}</span>
                </span>
                {inList.has(w.id) ? null : (
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={fill(ne.lists.addLabel, { word: w.hangul })}
                    disabled={pending}
                    onClick={() => start(async () => void (await addWordToListAction({ listId: list.id, wordId: w.id })))}
                  >
                    <Plus aria-hidden="true" />
                    {ne.lists.add}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">{ne.lists.searchNone}</p>
        )
      ) : null}
      <div aria-live="polite">{message ? <p className="text-sm font-medium text-success">{message}</p> : null}</div>
    </section>
  );
}
