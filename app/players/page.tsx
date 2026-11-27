"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, TrendingUp } from "lucide-react";
import { POSITIONS, TEAMS } from "@/data/types";
import { STATUS_LABEL } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { Empty, PageHeader, PlayerCell, PositionChip, StatusPill } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";

export default function PlayersPage() {
  const { visiblePlayers, team, teamLock, setTeam, role } = useApp();
  const [q, setQ] = useState("");
  const [position, setPosition] = useState("all");
  const [status, setStatus] = useState("all");
  const [quarter, setQuarter] = useState("all");

  const term = q.trim().toLowerCase();
  const rows = visiblePlayers.filter(
    (p) =>
      (!term || p.name.toLowerCase().includes(term) || String(p.number) === term) &&
      (position === "all" || p.position === position) &&
      (status === "all" || (status === "growth" ? p.growthPhase : status === "up" ? !!p.playingUpTo : p.status === status)) &&
      (quarter === "all" || p.birthQuarter === Number(quarter)),
  );
  const scope =
    role === "gkCoach" ? "Goalkeepers across all teams" : role === "idp" ? "Players assigned to your individual program" : team === "All" ? "All teams" : `${team} squad`;

  return (
    <div>
      <PageHeader title="Players" subtitle={`${scope}. Showing ${rows.length} of ${visiblePlayers.length} players. All players are fictional.`} />
      <div className="mb-4 grid gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Search" htmlFor="pl-q">
          <Input id="pl-q" type="search" placeholder="Name or shirt number" value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        <Field label="Team" htmlFor="pl-team">
          <Select id="pl-team" value={team} disabled={!!teamLock} onChange={(e) => setTeam(e.target.value as typeof team)}>
            <option value="All">All teams</option>
            {TEAMS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
        <Field label="Position" htmlFor="pl-pos">
          <Select id="pl-pos" value={position} onChange={(e) => setPosition(e.target.value)}>
            <option value="all">All positions</option>
            {POSITIONS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
        </Field>
        <Field label="Status" htmlFor="pl-status">
          <Select id="pl-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
            <option value="growth">Growth phase</option>
            <option value="up">Playing up</option>
          </Select>
        </Field>
        <Field label="Birth quarter" htmlFor="pl-q4">
          <Select id="pl-q4" value={quarter} onChange={(e) => setQuarter(e.target.value)}>
            <option value="all">All quarters</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                Q{n}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Card>
        {rows.length === 0 ? (
          <Empty>
            No players match these filters.{" "}
            <button
              type="button"
              className="font-medium text-accent-text hover:underline"
              onClick={() => {
                setQ("");
                setPosition("all");
                setStatus("all");
                setQuarter("all");
              }}
            >
              Clear filters
            </button>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">No.</th>
                  <th scope="col">Player</th>
                  <th scope="col">Team</th>
                  <th scope="col">Pos</th>
                  <th scope="col">Foot</th>
                  <th scope="col">Birth Q</th>
                  <th scope="col">Status</th>
                  <th scope="col">Flags</th>
                  <th scope="col">Last logged</th>
                  <th scope="col">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td className="font-display font-semibold text-muted">{p.number}</td>
                    <td>
                      <PlayerCell player={p} href={`/players/${p.id}`} sub={`${p.school}, grade ${p.grade}`} />
                    </td>
                    <td>{p.team}</td>
                    <td>
                      <PositionChip position={p.position} />
                    </td>
                    <td>{p.foot}</td>
                    <td>Q{p.birthQuarter}</td>
                    <td>
                      <StatusPill player={p} />
                    </td>
                    <td>
                      <span className="flex flex-wrap gap-1">
                        {p.growthPhase ? (
                          <Badge tone="accent">
                            <TrendingUp aria-hidden="true" /> Growth phase
                          </Badge>
                        ) : null}
                        {p.playingUpTo ? <Badge tone="info">Playing up with {p.playingUpTo}</Badge> : null}
                        {!p.growthPhase && !p.playingUpTo ? <span className="text-muted">None</span> : null}
                      </span>
                    </td>
                    <td className={p.lastLoggedDaysAgo > 7 ? "text-warning" : "text-muted"}>
                      {p.lastLoggedDaysAgo === 0 ? "Today" : p.lastLoggedDaysAgo === 1 ? "Yesterday" : `${p.lastLoggedDaysAgo} days ago`}
                      {p.lastLoggedDaysAgo > 7 ? " (overdue)" : ""}
                    </td>
                    <td>
                      <Link href={`/players/${p.id}`} aria-label={`Open profile of ${p.name}`} className="inline-flex rounded p-1 text-muted hover:text-ink">
                        <ArrowUpRight className="size-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
