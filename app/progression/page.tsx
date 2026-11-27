"use client";

import { ArrowRight, ChevronRight, GraduationCap, Info, TrendingUp } from "lucide-react";
import { TEAMS, type TeamKey } from "@/data/types";
import { fmtDate, relDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { minutesByTeam, playerById } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Empty, Notice, PageHeader, PlayerCell, PositionChip, ProgressBar } from "@/components/common";
import { Badge, type Tone } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const INTEREST_TONE: Record<"High" | "Medium" | "Early", Tone> = { High: "success", Medium: "info", Early: "neutral" };
const PRO_STAGES = ["Atlanta United 2", "First team"] as const;

export default function ProgressionPage() {
  const { db, role, visiblePlayers, team } = useApp();
  const ids = new Set(visiblePlayers.map((p) => p.id));
  const canOpenProfile = role !== "scout";
  const href = (id: string) => (canOpenProfile && ids.has(id) ? `/players/${id}` : undefined);

  // Scouts have no roster scope, so the read-only view falls back to the whole academy.
  const scope = visiblePlayers.length ? visiblePlayers : db.players.filter((p) => team === "All" || p.team === team || p.playingUpTo === team);
  const scopeIds = new Set(scope.map((p) => p.id));

  const promotions = db.promotions.filter((x) => scopeIds.has(x.playerId)).sort((a, b) => (a.reviewDate < b.reviewDate ? -1 : 1));
  const playingUp = scope.filter((p) => p.playingUpTo);
  const college = db.collegePathways
    .filter((c) => scopeIds.has(c.playerId))
    .map((c) => ({ c, p: playerById(db, c.playerId)!, a: db.academics.find((x) => x.playerId === c.playerId) }))
    .filter((x) => x.p)
    .sort((x, y) => (x.p.team === y.p.team ? y.c.contactsLogged - x.c.contactsLogged : x.p.team < y.p.team ? 1 : -1));

  const stageCount = (stage: string) => db.promotions.filter((x) => x.toStage === stage).length;
  const movingUpFrom = (t: TeamKey) => db.promotions.filter((x) => playerById(db, x.playerId)?.team === t).length;
  const readOnly = role === "scout" || role === "education";
  const seesAcademic = can(role, "viewGrades") || can(role, "viewAcademicStatus");

  return (
    <div className="space-y-5">
      <PageHeader title="Pathway progression" subtitle="Every player gets a pathway, whether pro or college." />

      <Notice tone="info" icon={<Info />}>
        All players on this page are fictional. No Atlanta United 2 or first-team players are shown.
        {readOnly ? " Your role sees this page read-only." : ""}
      </Notice>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="size-4 text-accent-text" aria-hidden="true" /> The pathway
            </CardTitle>
            <CardDescription>Players at each academy stage, and how many are being considered for the next step.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-col gap-2 xl:flex-row xl:items-stretch" aria-label="Pathway stages">
            {TEAMS.map((t) => {
              const count = db.players.filter((p) => p.team === t).length;
              const up = movingUpFrom(t);
              return (
                <li key={t} className="flex flex-1 flex-col gap-2 xl:flex-row xl:items-center">
                  <div className={cn("flex-1 rounded-xl border bg-bg p-3.5", team === t ? "border-accent" : "border-line")}>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Academy</p>
                    <p className="font-display text-xl font-semibold text-ink">{t}</p>
                    <p className="mt-1 font-display text-3xl font-semibold text-ink">{count}</p>
                    <p className="text-xs text-muted">players</p>
                    <p className="mt-1.5 text-xs text-[#2cc5b0]">{up} under review for the next step</p>
                  </div>
                  <ChevronRight className="mx-auto size-5 shrink-0 rotate-90 text-muted xl:rotate-0" aria-hidden="true" />
                </li>
              );
            })}
            {PRO_STAGES.map((stage, i) => {
              const n = stageCount(stage);
              return (
                <li key={stage} className="flex flex-1 flex-col gap-2 xl:flex-row xl:items-center">
                  <div className="flex-1 rounded-xl border border-dashed border-accent/60 bg-accent/5 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-text">Professional</p>
                    <p className="font-display text-xl font-semibold text-ink">{stage}</p>
                    <p className="mt-1 font-display text-3xl font-semibold text-ink">{n}</p>
                    <p className="text-xs text-muted">academy {n === 1 ? "player" : "players"} being considered</p>
                    <p className="mt-1.5 text-xs text-muted">{i === 0 ? "Candidates from the U18s, sample data" : "Reached through Atlanta United 2"}</p>
                  </div>
                  {i === 0 ? <ChevronRight className="mx-auto size-5 shrink-0 rotate-90 text-muted xl:rotate-0" aria-hidden="true" /> : null}
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Training and playing up</CardTitle>
              <CardDescription>Minutes this season in both age groups, with the latest staff note.</CardDescription>
            </div>
            <Badge tone="info">{playingUp.length} playing up</Badge>
          </CardHeader>
          {playingUp.length === 0 ? (
            <Empty>No players are playing up in this view. Choose All teams to see every age group.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {playingUp.map((p) => {
                const mins = minutesByTeam(db, p.id);
                const note = db.observations.filter((o) => o.playerId === p.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
                return (
                  <li key={p.id} className="space-y-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <PlayerCell player={p} href={href(p.id)} sub={`${p.team} squad`} />
                      </div>
                      <PositionChip position={p.position} />
                      <Badge tone="info">
                        {p.team} <ArrowRight aria-hidden="true" /> {p.playingUpTo}
                      </Badge>
                    </div>
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <div className="rounded-lg border border-line bg-bg px-3 py-2">
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{p.team} minutes</dt>
                        <dd className="font-display text-lg font-semibold text-ink">{mins[p.team] ?? 0}</dd>
                      </div>
                      <div className="rounded-lg border border-line bg-bg px-3 py-2">
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{p.playingUpTo} minutes</dt>
                        <dd className="font-display text-lg font-semibold text-info">{mins[p.playingUpTo!] ?? 0}</dd>
                      </div>
                    </dl>
                    {note ? (
                      <p className="text-sm text-muted">
                        <span className="text-ink">{note.text}</span> {note.authorName}, {fmtDate(note.date)}
                      </p>
                    ) : (
                      <p className="text-sm text-muted">No staff note yet. Add one after the next session with the older group.</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Next step</CardTitle>
              <CardDescription>Players being considered for promotion, who recommended it and when it is reviewed.</CardDescription>
            </div>
            <Badge tone="teal">{promotions.length} under review</Badge>
          </CardHeader>
          {promotions.length === 0 ? (
            <Empty>No promotions under review in this view. Recommendations appear here after a staff review.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Player</th>
                    <th scope="col">Step</th>
                    <th scope="col">Recommended by</th>
                    <th scope="col">Review</th>
                  </tr>
                </thead>
                <tbody>
                  {promotions.map((x) => {
                    const p = playerById(db, x.playerId);
                    if (!p) return null;
                    return (
                      <tr key={x.id}>
                        <td className="min-w-56">
                          <PlayerCell player={p} href={href(p.id)} sub={x.note} />
                        </td>
                        <td className="whitespace-nowrap">
                          <Badge tone={x.toStage === "Atlanta United 2" ? "accent" : "info"}>
                            {p.team} <ArrowRight aria-hidden="true" /> {x.toStage}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap">{x.recommendedBy}</td>
                        <td className="whitespace-nowrap">
                          {fmtDate(x.reviewDate)} <span className="block text-xs text-muted">{relDay(x.reviewDate)}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="size-4 text-accent-text" aria-hidden="true" /> College pathway, U16 and U18
            </CardTitle>
            <CardDescription>Every player gets a pathway, whether pro or college. NCAA core-course status comes from Academics, owned by Stewart Lathan.</CardDescription>
          </div>
          <Badge>{college.length} players</Badge>
        </CardHeader>
        {college.length === 0 ? (
          <Empty>College pathways start at U16. Choose the U16 or U18 team, or All teams, to see them.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Player</th>
                  <th scope="col">Target schools and interest</th>
                  <th scope="col">NCAA core courses</th>
                  <th scope="col">Recruiting contacts</th>
                </tr>
              </thead>
              <tbody>
                {college.map(({ c, p, a }) => {
                  const core = a?.ncaaCoreCompleted;
                  return (
                    <tr key={c.playerId}>
                      <td className="min-w-48">
                        <PlayerCell player={p} href={href(p.id)} sub={`${p.team} · grade ${p.grade}`} />
                      </td>
                      <td>
                        <div className="flex min-w-56 flex-wrap gap-1.5">
                          {c.targetSchools.map((s) => (
                            <Badge key={s.name} tone={INTEREST_TONE[s.interest]}>
                              {s.name}: {s.interest === "Early" ? "early interest" : `${s.interest.toLowerCase()} interest`}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="min-w-40">
                        {!seesAcademic ? (
                          <span className="text-muted">Visible to Education staff</span>
                        ) : core === undefined ? (
                          <span className="text-muted">Not tracked yet</span>
                        ) : (
                          <>
                            <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                              <span className="text-ink">{core} of 16</span>
                              <span className={a?.status === "needsSupport" ? "text-warning" : "text-muted"}>{a?.status === "needsSupport" ? "Needs support" : "On track"}</span>
                            </div>
                            <ProgressBar value={(core / 16) * 100} tone="info" label={`NCAA core courses completed by ${p.name}`} />
                          </>
                        )}
                      </td>
                      <td className="whitespace-nowrap">{c.contactsLogged === 0 ? <span className="text-muted">None logged yet</span> : `${c.contactsLogged} logged`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
