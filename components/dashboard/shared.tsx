"use client";

import Link from "next/link";
import { ArrowRight, PlayCircle } from "lucide-react";
import type { Player, Session } from "@/data/types";
import { fmtDateLong, relDay } from "@/lib/dates";
import { useApp } from "@/lib/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, PlayerCell, PositionChip, StatusPill } from "@/components/common";

export function TourButton() {
  const { setTourStep } = useApp();
  return (
    <Button onClick={() => setTourStep(0)}>
      <PlayCircle /> Start demo tour
    </Button>
  );
}

export function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline">
      {children} <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

const SESSION_LABEL: Record<Session["type"], string> = {
  training: "Training",
  match: "Match",
  gym: "Gym",
  studyHall: "Study hall",
  recovery: "Recovery",
  travel: "Travel",
};

export function SessionList({ sessions, showTeam }: { sessions: Session[]; showTeam?: boolean }) {
  if (sessions.length === 0) return <Empty>No sessions scheduled in the next 10 days.</Empty>;
  return (
    <ul className="divide-y divide-line">
      {sessions.map((s) => (
        <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
          <div className="w-24 shrink-0">
            <span className="block text-sm font-medium text-ink">{fmtDateLong(s.date)}</span>
            <span className="block text-xs text-muted">{s.time}</span>
          </div>
          <div className="min-w-0 flex-1">
            <span className="block truncate text-sm text-ink">{s.title}</span>
            <span className="block truncate text-xs text-muted">
              {showTeam ? `${s.team} · ` : ""}
              {s.location} · {relDay(s.date)}
            </span>
          </div>
          <Badge tone={s.type === "match" ? "accent" : s.type === "studyHall" ? "info" : "neutral"}>{SESSION_LABEL[s.type]}</Badge>
        </li>
      ))}
    </ul>
  );
}

export function PlayerStatusList({ players, note, linkProfiles = true }: { players: Player[]; note: (p: Player) => string; linkProfiles?: boolean }) {
  if (players.length === 0) return <Empty>No players with active flags. Full group available.</Empty>;
  return (
    <ul className="divide-y divide-line">
      {players.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <PlayerCell player={p} href={linkProfiles ? `/players/${p.id}` : undefined} sub={note(p)} />
          </div>
          <PositionChip position={p.position} />
          <StatusPill player={p} />
          {p.growthPhase ? <Badge tone="warning">Growth phase</Badge> : null}
        </li>
      ))}
    </ul>
  );
}

export function Panel({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {action}
      </CardHeader>
      {children}
    </Card>
  );
}

export { CardContent };
