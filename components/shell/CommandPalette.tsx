"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowRight, CornerDownLeft, Search, Sparkles, X } from "lucide-react";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Avatar, PositionChip } from "../common";
import { answerQuestion, ASK_FALLBACK, ASK_QUESTIONS, matchQuestion } from "./askPathway";

type Asked = { kind: "answer"; id: string } | { kind: "fallback"; text: string } | null;

/** Top bar search. Opens a command palette with "Ask Pathway" first and player and staff search below. */
export function CommandPalette() {
  const { db, role, visiblePlayers } = useApp();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState<Asked>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQ("");
      setAsked(null);
    }
  };
  const close = () => onOpenChange(false);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return { players: [], staff: [] };
    const staffAllowed = role !== "parent" && role !== "player";
    return {
      players: visiblePlayers.filter((p) => p.name.toLowerCase().includes(term)).slice(0, 6),
      staff: staffAllowed ? db.staff.filter((s) => s.name.toLowerCase().includes(term) || s.title.toLowerCase().includes(term)).slice(0, 5) : [],
    };
  }, [q, db, visiblePlayers, role]);
  const hasResults = results.players.length + results.staff.length > 0;

  const answer = asked?.kind === "answer" ? answerQuestion(asked.id, db, role) : null;
  const askedQuestion = asked?.kind === "answer" ? ASK_QUESTIONS.find((x) => x.id === asked.id)?.question : null;
  const term = q.trim().toLowerCase();
  const suggestions = asked || term.length < 2 ? ASK_QUESTIONS : ASK_QUESTIONS.filter((s) => s.question.toLowerCase().includes(term));

  const submit = () => {
    const text = q.trim();
    if (!text) return;
    const id = matchQuestion(text);
    setAsked(id ? { kind: "answer", id } : { kind: "fallback", text });
  };

  const sectionLabel = "px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Search or ask Pathway"
          className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-bg px-2.5 text-left text-sm text-muted hover:border-[#33455c] hover:text-ink md:max-w-xs"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">Search or ask Pathway</span>
          <kbd className="hidden shrink-0 rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted lg:inline">Ctrl K</kbd>
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-3 z-50 flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-2xl -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl sm:top-[10vh] sm:max-h-[78vh]"
        >
          <DialogPrimitive.Title className="sr-only">Search and Ask Pathway</DialogPrimitive.Title>
          <form
            className="flex items-center gap-2 border-b border-line px-3"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
            <label htmlFor="palette-input" className="sr-only">
              Search players and staff, or ask a question
            </label>
            <input
              id="palette-input"
              autoFocus
              autoComplete="off"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setAsked(null);
              }}
              placeholder="Search players and staff, or ask a question"
              className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted/80 focus-visible:outline-none"
            />
            <span className="hidden items-center gap-1 text-[11px] text-muted sm:flex">
              <CornerDownLeft className="size-3" aria-hidden="true" /> to ask
            </span>
            <DialogPrimitive.Close aria-label="Close search" className="rounded-md p-1.5 text-muted hover:bg-raised hover:text-ink">
              <X className="size-4" />
            </DialogPrimitive.Close>
          </form>

          <div className="min-h-0 flex-1 overflow-y-auto p-1.5" aria-live="polite">
            <p className={cn(sectionLabel, "flex items-center gap-1.5 text-accent")}>
              <Sparkles className="size-3.5" aria-hidden="true" /> Ask Pathway
            </p>

            {answer ? (
              <div className="mx-1 mb-2 rounded-lg border border-line bg-raised p-3">
                <p className="text-xs text-muted">{askedQuestion}</p>
                <p className="mt-1 text-sm font-medium text-ink">{answer.sentence}</p>
                {answer.rows.length ? (
                  <div className="mt-2.5 overflow-x-auto rounded-lg border border-line bg-surface">
                    <table className="tbl">
                      <thead>
                        <tr>
                          {answer.columns.map((c) => (
                            <th key={c}>{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {answer.rows.map((r, i) => (
                          <tr key={i}>
                            {r.cells.map((cell, j) => (
                              <td key={j} className={cn(j === r.cells.length - 1 && r.cells.length > 3 ? "min-w-56 text-muted" : "whitespace-nowrap")}>
                                {j === 0 && r.href ? (
                                  <Link href={r.href} onClick={close} className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-accent">
                                    {cell}
                                  </Link>
                                ) : (
                                  cell
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-muted">Computed from the sample data. No external AI call.</span>
                  {answer.more ? (
                    <Link href={answer.more.href} onClick={close} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
                      {answer.more.label} <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}

            {asked?.kind === "fallback" ? <p className="mx-1 mb-1 rounded-lg border border-line bg-raised px-3 py-2.5 text-sm text-ink">{ASK_FALLBACK}</p> : null}

            {answer ? <p className={sectionLabel}>Ask something else</p> : null}
            <ul>
              {suggestions.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setAsked({ kind: "answer", id: s.id })}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-raised",
                      asked?.kind === "answer" && asked.id === s.id ? "text-muted" : "text-ink",
                    )}
                  >
                    <Sparkles className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                    <span className="min-w-0 flex-1">{s.question}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!asked && term.length >= 2 && suggestions.length === 0 && !hasResults ? (
              <p className="px-2 py-2 text-sm text-muted">Press Enter to ask Pathway.</p>
            ) : null}

            {term.length >= 2 ? (
              <>
                <p className={sectionLabel}>Players</p>
                {results.players.length === 0 ? <p className="px-2 py-1.5 text-sm text-muted">No players match for this role.</p> : null}
                {results.players.map((p) => (
                  <Link key={p.id} href={`/players/${p.id}`} onClick={close} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-raised">
                    <Avatar name={p.name} size={26} />
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">{p.name}</span>
                    <span className="text-xs text-muted">{p.team}</span>
                    <PositionChip position={p.position} />
                  </Link>
                ))}
                {role !== "parent" && role !== "player" ? (
                  <>
                    <p className={sectionLabel}>Staff</p>
                    {results.staff.length === 0 ? <p className="px-2 py-1.5 text-sm text-muted">No staff match.</p> : null}
                    {results.staff.map((s) => (
                      <Link key={s.id} href="/settings#staff" onClick={close} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-raised">
                        <Avatar name={s.name} size={26} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-ink">{s.name}</span>
                          <span className="block truncate text-xs text-muted">{s.sample ? `${s.title} · Sample staff` : s.title}</span>
                        </span>
                      </Link>
                    ))}
                  </>
                ) : null}
              </>
            ) : (
              <p className="px-2 pb-2 pt-3 text-xs text-muted">Type a name to search players and staff.</p>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
