"use client";

import Link from "next/link";
import { Check, Clock, Film, MapPin, Mic } from "lucide-react";
import type { AttendanceMark, Player, Session } from "@/data/types";
import { fmtDateLong } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { ATTENDANCE_LABEL, attendanceStatus, squadOf, type AttendanceStatus } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Avatar, Notice, PositionChip } from "@/components/common";
import { SourceBadge } from "@/components/film/ClipCard";
import { PrincipleChip } from "@/components/methodology/PrincipleChip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SHEET_CLASS } from "./sheet";
import { SESSION_TYPE } from "./types";

const OPTIONS: { value: Exclude<AttendanceStatus, "rehab">; short: string; on: string }[] = [
  { value: "present", short: "Present", on: "border-teal bg-teal/20 text-ink" },
  { value: "late", short: "Late", on: "border-warning bg-warning/20 text-ink" },
  { value: "excused", short: "Excused", on: "border-info bg-info/20 text-ink" },
  { value: "unexcused", short: "Unexcused", on: "border-danger bg-danger/20 text-ink" },
];

const HAS_ATTENDANCE: Session["type"][] = ["training", "match", "gym"];

function AttendanceRow({ player, status, editable, onSet }: { player: Player; status: AttendanceStatus; editable: boolean; onSet: (s: Exclude<AttendanceStatus, "rehab">) => void }) {
  return (
    <li className="px-1 py-2.5">
      <div className="flex items-center gap-2.5">
        <Avatar name={player.name} size={28} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
          <span className="text-muted">#{player.number}</span> {player.name}
        </span>
        <PositionChip position={player.position} />
        {status === "rehab" ? <Badge tone="danger">Rehab</Badge> : !editable ? <Badge tone={status === "present" ? "success" : status === "late" ? "warning" : status === "excused" ? "info" : "danger"}>{ATTENDANCE_LABEL[status]}</Badge> : null}
      </div>
      {status === "rehab" ? (
        <p className="mt-1 pl-[38px] text-xs text-muted">Injured. Marked as rehab automatically from the medical room.</p>
      ) : editable ? (
        <div role="group" aria-label={`Attendance for ${player.name}`} className="mt-2 grid grid-cols-4 gap-1.5">
          {OPTIONS.map((o) => {
            const active = status === o.value;
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={active}
                aria-label={`${ATTENDANCE_LABEL[o.value]}: ${player.name}`}
                onClick={() => onSet(o.value)}
                className={cn(
                  "flex h-11 items-center justify-center gap-1 rounded-lg border text-[12px] font-medium",
                  active ? o.on : "border-line bg-bg text-muted hover:bg-raised hover:text-ink",
                )}
              >
                {active ? <Check className="size-3.5 shrink-0" aria-hidden="true" /> : null}
                {o.short}
              </button>
            );
          })}
        </div>
      ) : null}
    </li>
  );
}

export function SessionDrawer({ sessionId, onClose }: { sessionId: string | null; onClose: () => void }) {
  const { db, update, role, teamLock, toast } = useApp();
  const session = sessionId ? db.sessions.find((s) => s.id === sessionId) : undefined;
  if (!session) return null;

  const type = SESSION_TYPE[session.type];
  const squad = squadOf(db, session.team).sort((a, b) => a.number - b.number);
  const trackable = HAS_ATTENDANCE.includes(session.type);
  const started = session.date <= db.generatedFor;
  const editable = trackable && started && can(role, "markAttendance") && (!teamLock || teamLock === session.team);
  const statuses = squad.map((p) => ({ player: p, status: attendanceStatus(db, session, p) }));
  const count = (s: AttendanceStatus) => statuses.filter((x) => x.status === s).length;
  const summary = [
    `${count("present")} present`,
    count("late") ? `${count("late")} late` : "",
    count("excused") ? `${count("excused")} excused` : "",
    count("unexcused") ? `${count("unexcused")} unexcused` : "",
    count("rehab") ? `${count("rehab")} rehab` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const match = session.matchId ? db.matches.find((m) => m.id === session.matchId) : undefined;
  const clips = (match ? db.clips.filter((c) => match.clipIds.includes(c.id)) : db.clips.filter((c) => c.team === session.team)).slice(0, 3);
  const canLog = can(role, "addObservation") && (session.type === "training" || session.type === "match");

  const setMark = (playerId: string, status: Exclude<AttendanceStatus, "rehab">) =>
    update((d) => {
      const row: Record<string, AttendanceMark> = { ...(d.attendance[session.id] ?? {}) };
      if (status === "present") delete row[playerId];
      else row[playerId] = status;
      const attendance = { ...d.attendance };
      if (Object.keys(row).length) attendance[session.id] = row;
      else delete attendance[session.id];
      return { ...d, attendance };
    });
  const allPresent = () => {
    update((d) => {
      const attendance = { ...d.attendance };
      delete attendance[session.id];
      return { ...d, attendance };
    });
    toast("Everyone marked present");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={session.title} description={`${session.team} · ${fmtDateLong(session.date)}`} className={SHEET_CLASS}>
        <div className="space-y-5 pb-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <Badge tone={type.tone}>{type.label}</Badge>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden="true" /> {session.time} · {session.durationMin} min
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden="true" /> {session.location}
            </span>
          </div>

          <section aria-labelledby="plan-h">
            <h3 id="plan-h" className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Session plan
            </h3>
            {session.theme || session.drills?.length ? (
              <div className="space-y-2.5 rounded-lg border border-line bg-bg p-3">
                {session.theme ? (
                  <div>
                    <p className="text-xs text-muted">Theme</p>
                    <p className="text-sm font-medium text-ink">{session.theme}</p>
                  </div>
                ) : null}
                {session.principleId ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    Methodology principle <PrincipleChip principleId={session.principleId} />
                  </div>
                ) : null}
                {session.drills?.length ? (
                  <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
                    {session.drills.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ol>
                ) : null}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-line px-3 py-4 text-sm text-muted">
                {session.type === "match"
                  ? match
                    ? `Final score ${match.scoreFor} to ${match.scoreAgainst}. The match report has lineups, minutes and ratings.`
                    : "Match day. The lineup comes from the published depth chart."
                  : "No session plan is needed for this block."}{" "}
                {session.type === "match" ? (
                  <Link href={match ? "/matches" : "/depth-chart"} className="font-medium text-accent-text hover:underline">
                    {match ? "Open match reports" : "Open the depth chart"}
                  </Link>
                ) : null}
              </p>
            )}
          </section>

          {canLog ? (
            <Button asChild size="lg" className="w-full">
              <Link href={`/log?team=${session.team}`}>
                <Mic /> Record voice note
              </Link>
            </Button>
          ) : null}

          {trackable ? (
            <section aria-labelledby="att-h">
              <div className="mb-1 flex flex-wrap items-end justify-between gap-2">
                <h3 id="att-h" className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Attendance
                </h3>
                {editable && statuses.some((x) => x.status !== "present" && x.status !== "rehab") ? (
                  <Button size="sm" variant="ghost" onClick={allPresent}>
                    Mark everyone present
                  </Button>
                ) : null}
              </div>
              {!started ? (
                <p className="rounded-lg border border-dashed border-line px-3 py-4 text-sm text-muted">
                  Attendance opens on the day of the session. {squad.length} players are expected, and injured players will show as rehab.
                </p>
              ) : (
                <>
                  <p className="text-sm text-ink" aria-live="polite">
                    {summary}
                  </p>
                  <p className="mb-1 text-xs text-muted">
                    {editable ? "Everyone starts as present. Tap only the exceptions." : "View only. The team's coaches mark attendance."}
                  </p>
                  {squad.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line px-3 py-4 text-sm text-muted">No players on this team yet. Import a roster in Settings.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {statuses.map(({ player, status }) => (
                        <AttendanceRow key={player.id} player={player} status={status} editable={editable} onSet={(s) => setMark(player.id, s)} />
                      ))}
                    </ul>
                  )}
                </>
              )}
            </section>
          ) : (
            <Notice tone="info">Attendance is tracked for training, matches and gym sessions.</Notice>
          )}

          <section aria-labelledby="film-h">
            <h3 id="film-h" className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Linked film
            </h3>
            {clips.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line px-3 py-4 text-sm text-muted">
                No clips linked yet.{" "}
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
                      <span className="block text-xs text-muted">{c.duration} · {c.tags.join(", ")}</span>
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
