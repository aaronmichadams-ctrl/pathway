"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BookOpen, Eye, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Empty, Notice, PageHeader } from "@/components/common";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { CURRICULUM_LEVELS, MOMENT_LABEL, MOMENTS, TEAMS, type CurriculumLevel, type Principle, type TeamKey } from "@/data/types";
import { can } from "@/lib/permissions";
import { principleCoverage } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const LEVEL_TONE: Record<CurriculumLevel, Tone> = { Introduce: "info", Develop: "teal", Master: "accent" };
type ListKey = "subPrinciples" | "coachingPoints" | "drills";
const LISTS: { key: ListKey; title: string; add: string }[] = [
  { key: "subPrinciples", title: "Sub-principles", add: "Add a sub-principle" },
  { key: "coachingPoints", title: "Key coaching points", add: "Add a coaching point" },
  { key: "drills", title: "Linked drills", add: "Add a drill" },
];

function EditableList({ principle, list, editable, onChange }: { principle: Principle; list: (typeof LISTS)[number]; editable: boolean; onChange: (items: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const items = principle[list.key];
  const inputId = `${principle.id}-${list.key}-new`;
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{list.title}</h3>
      {items.length === 0 ? <p className="mt-1.5 text-sm text-muted">Nothing listed yet.</p> : null}
      <ul className="mt-1.5 space-y-1.5">
        {items.map((item, i) => (
          <li key={`${item}-${i}`} className="flex items-start gap-2 rounded-lg bg-raised px-2.5 py-1.5 text-sm text-ink">
            <span className="min-w-0 flex-1">{item}</span>
            {editable ? (
              <button
                type="button"
                aria-label={`Remove: ${item}`}
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                className="rounded p-0.5 text-muted hover:text-danger"
              >
                <Trash2 className="size-3.5" />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {editable ? (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onChange([...items, draft.trim()]);
            setDraft("");
          }}
        >
          <label htmlFor={inputId} className="sr-only">
            {list.add}
          </label>
          <Input id={inputId} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={list.add} className="h-8" />
          <Button type="submit" size="sm" variant="secondary" aria-label={list.add}>
            <Plus />
          </Button>
        </form>
      ) : null}
    </div>
  );
}

function PrincipleDetail({ principle, editable }: { principle: Principle; editable: boolean }) {
  const { update, toast } = useApp();
  const [editing, setEditing] = useState(false);
  const patch = (p: Partial<Principle>) => update((d) => ({ ...d, principles: d.principles.map((x) => (x.id === principle.id ? { ...x, ...p } : x)) }));
  return (
    <Card data-tour="methodology-principle" className="scroll-mt-24">
      <CardHeader>
        <div className="min-w-0">
          <Badge tone="teal">{MOMENT_LABEL[principle.moment]}</Badge>
          <CardTitle className="mt-1.5 text-lg">{principle.name}</CardTitle>
        </div>
        {editable ? (
          <Button size="sm" variant="outline" onClick={() => setEditing(!editing)}>
            <Pencil /> {editing ? "Close editor" : "Edit principle"}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {editing ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              patch({
                name: String(f.get("name") || principle.name).trim(),
                statement: String(f.get("statement") || principle.statement).trim(),
                description: String(f.get("description") || "").trim(),
              });
              setEditing(false);
              toast("Principle updated. Coaches see the change straight away.");
            }}
          >
            <Field label="Short name" htmlFor="pr-name">
              <Input id="pr-name" name="name" defaultValue={principle.name} required />
            </Field>
            <Field label="Game model statement" htmlFor="pr-statement">
              <Input id="pr-statement" name="statement" defaultValue={principle.statement} required />
            </Field>
            <Field label="Description" htmlFor="pr-description">
              <Textarea id="pr-description" name="description" defaultValue={principle.description} />
            </Field>
            <Button type="submit" size="sm">
              Save principle
            </Button>
          </form>
        ) : (
          <>
            <p className="font-display text-base font-medium text-ink">{principle.statement}</p>
            <p className="text-sm text-ink/90">{principle.description || "No description yet."}</p>
          </>
        )}
        <div className="grid gap-4 md:grid-cols-3">
          {LISTS.map((list) => (
            <EditableList key={list.key} principle={principle} list={list} editable={editable} onChange={(items) => patch({ [list.key]: items })} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function MethodologyPage() {
  const { db, role, update, team } = useApp();
  const params = useSearchParams();
  const router = useRouter();
  const editable = can(role, "editMethodology");
  const selectedId = params.get("principle");
  const selected = db.principles.find((p) => p.id === selectedId) ?? db.principles[0];
  const coverage = principleCoverage(db);
  const teams = TEAMS.filter((t) => team === "All" || t === team);
  const select = (id: string) => router.replace(`/methodology?principle=${id}`, { scroll: false });

  const setLevel = (principleId: string, t: TeamKey, level: string) =>
    update((d) => {
      const row = { ...(d.curriculum[principleId] ?? {}) };
      if (level) row[t] = level as CurriculumLevel;
      else delete row[t];
      return { ...d, curriculum: { ...d.curriculum, [principleId]: row } };
    });

  if (db.principles.length === 0) {
    return (
      <>
        <PageHeader title="Methodology" subtitle="The academy game model" />
        <Empty>No principles yet. Reset the demo in Settings to restore the sample game model.</Empty>
      </>
    );
  }

  const gaps = db.principles.flatMap((p) =>
    teams.filter((t) => db.curriculum[p.id]?.[t] && !coverage[p.id]?.byTeam[t]).map((t) => ({ p, t, level: db.curriculum[p.id]![t]! })),
  );

  return (
    <>
      <PageHeader
        title="Methodology"
        subtitle="The academy game model, curriculum by age group and what is actually being coached. Owned by Javier Perez, Director of Methodology."
      />
      <div className="space-y-5">
        {!editable ? (
          <Notice icon={<Eye />}>View only. The Academy Director edits the game model and the curriculum.</Notice>
        ) : (
          <Notice tone="teal" icon={<Pencil />}>
            You can edit principles and the curriculum grid. Changes apply to this demo session.
          </Notice>
        )}

        <Card data-tour="methodology-model">
          <CardHeader>
            <div>
              <CardTitle>Game model</CardTitle>
              <CardDescription>How we play, by the 4 moments of the game. Select a principle to open it.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {MOMENTS.map((m) => (
              <section key={m} aria-label={MOMENT_LABEL[m]}>
                <h3 className="mb-2 font-display text-sm font-semibold text-accent-text">{MOMENT_LABEL[m]}</h3>
                <ul className="space-y-1.5">
                  {db.principles
                    .filter((p) => p.moment === m)
                    .map((p) => {
                      const active = p.id === selected.id;
                      return (
                        <li key={p.id}>
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => select(p.id)}
                            className={cn(
                              "w-full rounded-lg border px-2.5 py-2 text-left text-sm",
                              active ? "border-accent bg-accent/10 text-ink" : "border-line bg-raised text-ink/90 hover:border-muted",
                            )}
                          >
                            {p.statement}
                            {active ? <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wider text-accent-text">Open below</span> : null}
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </section>
            ))}
          </CardContent>
        </Card>

        <PrincipleDetail key={selected.id} principle={selected} editable={editable} />

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Curriculum by age group</CardTitle>
              <CardDescription>When each principle is introduced, developed and mastered. Blank means not yet taught.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CURRICULUM_LEVELS.map((l) => (
                <Badge key={l} tone={LEVEL_TONE[l]}>
                  {l}
                </Badge>
              ))}
            </div>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Principle</th>
                  {TEAMS.map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              {MOMENTS.map((m) => (
                <tbody key={m}>
                  <tr>
                    <th colSpan={TEAMS.length + 1} scope="colgroup" className="!bg-raised !text-accent-text">
                      {MOMENT_LABEL[m]}
                    </th>
                  </tr>
                  {db.principles
                    .filter((p) => p.moment === m)
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="min-w-44">
                          <button type="button" onClick={() => select(p.id)} className="text-left font-medium text-ink hover:underline">
                            {p.name}
                          </button>
                        </td>
                        {TEAMS.map((t) => {
                          const level = db.curriculum[p.id]?.[t];
                          return (
                            <td key={t}>
                              {editable ? (
                                <select
                                  aria-label={`${p.name}, ${t}`}
                                  value={level ?? ""}
                                  onChange={(e) => setLevel(p.id, t, e.target.value)}
                                  className="h-8 rounded-md border border-line bg-bg px-1.5 text-[13px] text-ink"
                                >
                                  <option value="">Blank</option>
                                  {CURRICULUM_LEVELS.map((l) => (
                                    <option key={l} value={l}>
                                      {l}
                                    </option>
                                  ))}
                                </select>
                              ) : level ? (
                                <Badge tone={LEVEL_TONE[level]}>{level}</Badge>
                              ) : (
                                <span className="text-muted">Blank</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                </tbody>
              ))}
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Coverage</CardTitle>
              <CardDescription>
                Observations from the last 30 days and focus areas that reference each principle{team === "All" ? ", by team" : ` for ${team}`}.
              </CardDescription>
            </div>
            <Link href="/players" className="text-sm font-medium text-accent-text hover:underline">
              Open players
            </Link>
          </CardHeader>
          {gaps.length ? (
            <div className="px-4 pt-4">
              <Notice tone="warning" icon={<TriangleAlert />}>
                {gaps.length} curriculum {gaps.length === 1 ? "gap" : "gaps"}: the curriculum says a team should be working on a principle, but no note or focus area references it. Rows are marked
                &quot;No coverage&quot; below.
              </Notice>
            </div>
          ) : (
            <div className="px-4 pt-4">
              <Notice tone="teal" icon={<BookOpen />}>
                Every principle in the curriculum has at least one note or focus area for each team that should be working on it.
              </Notice>
            </div>
          )}
          <div className="overflow-x-auto pt-2">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Principle</th>
                  <th>Moment</th>
                  <th>Observations (30 days)</th>
                  <th>Focus areas</th>
                  {teams.map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {db.principles.map((p) => {
                  const c = coverage[p.id] ?? { observations: 0, focusAreas: 0, byTeam: {} };
                  return (
                    <tr key={p.id}>
                      <td className="min-w-44">
                        <button type="button" onClick={() => select(p.id)} className="text-left font-medium text-ink hover:underline">
                          {p.name}
                        </button>
                      </td>
                      <td className="whitespace-nowrap text-muted">{MOMENT_LABEL[p.moment]}</td>
                      <td>{c.observations}</td>
                      <td>{c.focusAreas}</td>
                      {teams.map((t) => {
                        const n = c.byTeam[t] ?? 0;
                        const expected = db.curriculum[p.id]?.[t];
                        return (
                          <td key={t} className="whitespace-nowrap">
                            {n > 0 ? (
                              <span className="text-ink">{n}</span>
                            ) : expected ? (
                              <Badge tone="warning">
                                <TriangleAlert aria-hidden="true" /> No coverage
                              </Badge>
                            ) : (
                              <span className="text-muted">Not in curriculum</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
