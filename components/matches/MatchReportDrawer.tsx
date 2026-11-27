"use client";

import Link from "next/link";
import { Film } from "lucide-react";
import type { MatchAppearance } from "@/data/types";
import { fmtDateLong } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { PositionChip } from "@/components/common";
import { SHEET_CLASS } from "@/components/calendar/sheet";
import { SourceBadge } from "@/components/film/ClipCard";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";

export function MatchReportDrawer({ matchId, onClose }: { matchId: string | null; onClose: () => void }) {
  const { db, update, role, teamLock } = useApp();
  const match = matchId ? db.matches.find((m) => m.id === matchId) : undefined;
  if (!match) return null;

  const editable = can(role, "editMatchReport") && (!teamLock || teamLock === match.team);
  const clips = db.clips.filter((c) => match.clipIds.includes(c.id));
  const patch = (playerId: string, p: Partial<MatchAppearance>) =>
    update((d) => ({
      ...d,
      matches: d.matches.map((m) => (m.id === match.id ? { ...m, appearances: m.appearances.map((a) => (a.playerId === playerId ? { ...a, ...p } : a)) } : m)),
    }));

  const rows = (list: MatchAppearance[]) =>
    list.map((a) => {
      const p = db.players.find((x) => x.id === a.playerId);
      if (!p) return null;
      return (
        <tr key={a.playerId}>
          <td className="text-muted">{p.number}</td>
          <td>
            <span className="flex items-center gap-2">
              <span className="font-medium text-ink">{p.name}</span>
              {p.team !== match.team ? <Badge tone="info">Playing up from {p.team}</Badge> : null}
            </span>
          </td>
          <td>
            <PositionChip position={p.position} />
          </td>
          <td>{a.minutes}</td>
          <td>{a.goals || ""}</td>
          <td>{a.assists || ""}</td>
          <td>
            {editable ? (
              <Select aria-label={`Coach rating for ${p.name}`} value={a.rating} onChange={(e) => patch(a.playerId, { rating: Number(e.target.value) })} className="h-8 w-16">
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            ) : (
              <span>{a.rating} of 5</span>
            )}
          </td>
          <td className="min-w-48">
            {editable ? (
              <Input
                aria-label={`One-line note for ${p.name}`}
                value={a.note ?? ""}
                maxLength={90}
                placeholder="Optional note"
                onChange={(e) => patch(a.playerId, { note: e.target.value || undefined })}
                className="h-8"
              />
            ) : (
              <span className="text-muted">{a.note ?? ""}</span>
            )}
          </td>
        </tr>
      );
    });

  const starters = match.appearances.filter((a) => a.started);
  const subs = match.appearances.filter((a) => !a.started);
  const scorers = match.appearances.filter((a) => a.goals > 0 || a.assists > 0);
  const head = (
    <thead>
      <tr>
        <th>#</th>
        <th>Player</th>
        <th>Pos</th>
        <th>Min</th>
        <th>Goals</th>
        <th>Assists</th>
        <th>Rating</th>
        <th>Note</th>
      </tr>
    </thead>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={`${match.team} ${match.home ? "vs" : "at"} ${match.opponent}`}
        description={`${fmtDateLong(match.date)} · ${match.competition} · ${match.home ? "Home" : "Away"}`}
        className={`${SHEET_CLASS} max-w-3xl`}
      >
        <div className="space-y-5 pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display text-3xl font-semibold text-ink">
              {match.scoreFor} : {match.scoreAgainst}
            </span>
            <Badge tone={match.scoreFor > match.scoreAgainst ? "success" : match.scoreFor < match.scoreAgainst ? "danger" : "neutral"}>
              {match.scoreFor > match.scoreAgainst ? "Win" : match.scoreFor < match.scoreAgainst ? "Loss" : "Draw"}
            </Badge>
            <span className="text-xs text-muted">{editable ? "Ratings and notes save as you type." : "View only. The Head Coach rates players after each match."}</span>
          </div>

          <section aria-labelledby="ga-h">
            <h3 id="ga-h" className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Goals and assists
            </h3>
            {scorers.length === 0 ? (
              <p className="text-sm text-muted">No goals for {match.team} in this match.</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {scorers.map((a) => (
                  <li key={a.playerId}>
                    <Badge tone="teal">
                      {db.players.find((p) => p.id === a.playerId)?.name}
                      {a.goals ? ` · ${a.goals} ${a.goals === 1 ? "goal" : "goals"}` : ""}
                      {a.assists ? ` · ${a.assists} ${a.assists === 1 ? "assist" : "assists"}` : ""}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="xi-h">
            <h3 id="xi-h" className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Starting lineup
            </h3>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="tbl">
                {head}
                <tbody>{rows(starters)}</tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="subs-h">
            <h3 id="subs-h" className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Substitutes used
            </h3>
            {subs.length === 0 ? (
              <p className="text-sm text-muted">No substitutes were used.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="tbl">
                  {head}
                  <tbody>{rows(subs)}</tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="mclips-h">
            <h3 id="mclips-h" className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Linked clips
            </h3>
            {clips.length === 0 ? (
              <p className="text-sm text-muted">
                No clips linked to this match yet.{" "}
                <Link href="/film" className="font-medium text-accent-text hover:underline">
                  Link a clip in Film
                </Link>
              </p>
            ) : (
              <ul className="space-y-1.5">
                {clips.map((c) => (
                  <li key={c.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-bg px-3 py-2">
                    <Film className="size-4 shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{c.title}</span>
                      <span className="block text-xs text-muted">Match time {c.timestamp} · {c.duration}</span>
                    </span>
                    <SourceBadge source={c.source} />
                  </li>
                ))}
                <li>
                  <Link href="/film" className="text-xs font-medium text-accent-text hover:underline">
                    Open the clip library
                  </Link>
                </li>
              </ul>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
