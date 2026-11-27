"use client";

import Link from "next/link";
import { useState } from "react";
import { FileText, Film } from "lucide-react";
import { TEAMS, type TeamKey } from "@/data/types";
import { fmtDate } from "@/lib/dates";
import { minutesByTeam } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { pct } from "@/lib/utils";
import { Empty, Kpi, PageHeader, PlayerCell, PositionChip, StatusPill } from "@/components/common";
import { MatchReportDrawer } from "@/components/matches/MatchReportDrawer";
import { MinutesChart } from "@/components/matches/MinutesChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";

export default function MatchesPage() {
  const { db, team, visiblePlayers, role } = useApp();
  const [localTeam, setLocalTeam] = useState<TeamKey>(db.players.find((p) => p.hero)?.team ?? "U15");
  const [openId, setOpenId] = useState<string | null>(null);
  const current: TeamKey = team === "All" ? localTeam : team;

  const matches = db.matches.filter((m) => m.team === current);
  const available = matches.length * 90;
  const visibleIds = new Set(visiblePlayers.map((p) => p.id));
  const canOpenProfiles = role !== "admin" && role !== "scout";

  // Everyone who belongs to the team, plus anyone who has played for it this season.
  const squad = db.players.filter((p) => (p.team === current || matches.some((m) => m.appearances.some((a) => a.playerId === p.id))) && visibleIds.has(p.id));
  const stats = squad
    .map((p) => {
      const mine = matches.map((m) => m.appearances.find((a) => a.playerId === p.id)).filter((a) => !!a);
      const minutes = mine.reduce((sum, a) => sum + a.minutes, 0);
      return {
        player: p,
        minutes,
        apps: mine.length,
        starts: mine.filter((a) => a.started).length,
        goals: mine.reduce((sum, a) => sum + a.goals, 0),
        assists: mine.reduce((sum, a) => sum + a.assists, 0),
        rating: mine.length ? mine.reduce((sum, a) => sum + a.rating, 0) / mine.length : 0,
        share: pct(minutes, available),
        guest: p.team !== current,
      };
    })
    .sort((a, b) => b.minutes - a.minutes);
  const own = stats.filter((s) => !s.guest);
  const under = own.filter((s) => s.share < 40);
  const playingUp = db.players.filter((p) => p.playingUpTo && visibleIds.has(p.id) && (p.team === current || p.playingUpTo === current));
  const wins = matches.filter((m) => m.scoreFor > m.scoreAgainst).length;
  const draws = matches.filter((m) => m.scoreFor === m.scoreAgainst).length;

  return (
    <>
      <PageHeader
        title="Matches"
        subtitle={`${current} · season results, match reports and minutes played`}
        actions={
          team === "All" ? (
            <>
              <label htmlFor="match-team" className="sr-only">
                Team
              </label>
              <Select id="match-team" value={localTeam} onChange={(e) => setLocalTeam(e.target.value as TeamKey)} className="w-28">
                {TEAMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </>
          ) : null
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Matches played" value={matches.length} hint="MLS NEXT this season" />
        <Kpi label="Record" value={`${wins}-${draws}-${matches.length - wins - draws}`} hint="Wins, draws, losses" tone="teal" />
        <Kpi label="Goals" value={`${matches.reduce((s, m) => s + m.scoreFor, 0)} : ${matches.reduce((s, m) => s + m.scoreAgainst, 0)}`} hint="For and against" />
        <Kpi label="Under-played" value={under.length} hint="Below 40% of available minutes" tone={under.length ? "warning" : "success"} />
      </div>

      <Card className="mb-5">
        <CardHeader>
          <div>
            <CardTitle>Season matches</CardTitle>
            <CardDescription>Open a match for the lineup, minutes, goals, coach ratings and clips.</CardDescription>
          </div>
        </CardHeader>
        {matches.length === 0 ? (
          <Empty>
            No matches played yet this season.{" "}
            <Link href="/calendar" className="font-medium text-accent-text hover:underline">
              See upcoming fixtures in the calendar
            </Link>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Opponent</th>
                  <th>Venue</th>
                  <th>Score</th>
                  <th>Competition</th>
                  <th>Film</th>
                  <th>
                    <span className="sr-only">Report</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {matches.map((m) => {
                  const result = m.scoreFor > m.scoreAgainst ? "Win" : m.scoreFor < m.scoreAgainst ? "Loss" : "Draw";
                  return (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap">{fmtDate(m.date)}</td>
                      <td className="font-medium text-ink">{m.opponent}</td>
                      <td>{m.home ? "Home" : "Away"}</td>
                      <td className="whitespace-nowrap">
                        <span className="font-display font-semibold text-ink">
                          {m.scoreFor} : {m.scoreAgainst}
                        </span>{" "}
                        <Badge tone={result === "Win" ? "success" : result === "Loss" ? "danger" : "neutral"}>{result}</Badge>
                      </td>
                      <td>{m.competition}</td>
                      <td>
                        {m.clipIds.length ? (
                          <Link href="/film" className="inline-flex items-center gap-1 whitespace-nowrap text-accent-text hover:underline">
                            <Film className="size-3.5" aria-hidden="true" /> {m.clipIds.length} {m.clipIds.length === 1 ? "clip" : "clips"}
                          </Link>
                        ) : (
                          <span className="text-muted">None linked</span>
                        )}
                      </td>
                      <td className="text-right">
                        <Button size="sm" variant="secondary" onClick={() => setOpenId(m.id)} aria-label={`Open match report: ${m.opponent}, ${fmtDate(m.date)}`}>
                          <FileText /> Report
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Minutes distribution</CardTitle>
              <CardDescription>
                Minutes played this season out of {available} available. The shaded band is the target range, 40 to 80 percent. Red bars are below 40 percent.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {own.length === 0 || available === 0 ? (
              <Empty>No minutes recorded yet. Minutes appear here after the first match report.</Empty>
            ) : (
              <MinutesChart rows={own.map((s) => ({ name: s.player.name, minutes: s.minutes, under: s.share < 40 }))} available={available} />
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Under 40% of available minutes</CardTitle>
                <CardDescription>Players the staff may want to find minutes for.</CardDescription>
              </div>
              <Badge tone={under.length ? "warning" : "success"}>{under.length} flagged</Badge>
            </CardHeader>
            {under.length === 0 ? (
              <Empty>Every player is above 40 percent of available minutes. No action needed.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Pos</th>
                      <th>Minutes</th>
                      <th>Share</th>
                      <th>Starts</th>
                      <th>Status</th>
                      <th>Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {under.map((s) => (
                      <tr key={s.player.id}>
                        <td>
                          <PlayerCell player={s.player} href={canOpenProfiles ? `/players/${s.player.id}` : undefined} />
                        </td>
                        <td>
                          <PositionChip position={s.player.position} />
                        </td>
                        <td>{s.minutes}</td>
                        <td>{s.share}%</td>
                        <td>
                          {s.starts} of {matches.length}
                        </td>
                        <td>
                          <StatusPill player={s.player} />
                        </td>
                        <td>
                          <Badge tone="danger">Under-played</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Playing up</CardTitle>
                <CardDescription>Minutes in both age groups for players training and playing with an older team.</CardDescription>
              </div>
            </CardHeader>
            {playingUp.length === 0 ? (
              <Empty>
                No {current} players are playing up right now.{" "}
                <Link href="/progression" className="font-medium text-accent-text hover:underline">
                  See the progression page
                </Link>
              </Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Own age group</th>
                      <th>Playing up</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {playingUp.map((p) => {
                      const mins = minutesByTeam(db, p.id);
                      const ownMin = mins[p.team] ?? 0;
                      const upMin = p.playingUpTo ? (mins[p.playingUpTo] ?? 0) : 0;
                      return (
                        <tr key={p.id}>
                          <td>
                            <PlayerCell player={p} href={canOpenProfiles ? `/players/${p.id}` : undefined} sub={`${p.position} · #${p.number}`} />
                          </td>
                          <td>
                            {p.team}: {ownMin} min
                          </td>
                          <td>
                            <Badge tone="info">
                              {p.playingUpTo}: {upMin} min
                            </Badge>
                          </td>
                          <td className="font-medium text-ink">{ownMin + upMin} min</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card className="mt-5">
        <CardHeader>
          <div>
            <CardTitle>Season totals</CardTitle>
            <CardDescription>Appearances, goals, assists and average coach rating.</CardDescription>
          </div>
        </CardHeader>
        {stats.length === 0 ? (
          <Empty>No players in view for {current}. Pick another team in the top bar.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Pos</th>
                  <th>Apps</th>
                  <th>Starts</th>
                  <th>Minutes</th>
                  <th>Share</th>
                  <th>Goals</th>
                  <th>Assists</th>
                  <th>Avg rating</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((s) => (
                  <tr key={s.player.id}>
                    <td>
                      <span className="flex flex-wrap items-center gap-2">
                        <PlayerCell player={s.player} href={canOpenProfiles ? `/players/${s.player.id}` : undefined} />
                        {s.guest ? <Badge tone="info">Playing up from {s.player.team}</Badge> : null}
                      </span>
                    </td>
                    <td>
                      <PositionChip position={s.player.position} />
                    </td>
                    <td>{s.apps}</td>
                    <td>{s.starts}</td>
                    <td>{s.minutes}</td>
                    <td>
                      {s.share}% {!s.guest && s.share < 40 ? <span className="sr-only">Under-played</span> : null}
                    </td>
                    <td>{s.goals}</td>
                    <td>{s.assists}</td>
                    <td>{s.apps ? `${s.rating.toFixed(1)} of 5` : "No minutes yet"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <MatchReportDrawer matchId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
