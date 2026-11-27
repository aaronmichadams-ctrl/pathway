import { ExternalLink, Play } from "lucide-react";
import type { Clip, ClipSource, Dataset } from "@/data/types";
import { fmtDate } from "@/lib/dates";
import { Badge, type Tone } from "@/components/ui/badge";

const SOURCE_TONE: Record<ClipSource, Tone> = { Hudl: "accent", Veo: "teal", "Sport Session Planner": "info", Upload: "neutral" };

export function SourceBadge({ source }: { source: ClipSource }) {
  return <Badge tone={SOURCE_TONE[source]}>{source}</Badge>;
}

export function ClipCard({ clip, db, showPlayers = true }: { clip: Clip; db: Dataset; showPlayers?: boolean }) {
  const names = clip.playerIds.map((id) => db.players.find((p) => p.id === id)?.name).filter(Boolean) as string[];
  const focus = clip.focusAreaId ? db.focusAreas.find((f) => f.id === clip.focusAreaId) : undefined;
  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="relative flex aspect-video items-center justify-center bg-gradient-to-br from-[#2a3646] to-[#1a2430]">
        <span className="flex size-11 items-center justify-center rounded-full bg-black/45 text-ink" aria-hidden="true">
          <Play className="size-5 translate-x-0.5" />
        </span>
        <span className="absolute left-2 top-2">
          <SourceBadge source={clip.source} />
        </span>
        <span className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-ink">Match time {clip.timestamp}</span>
        <span className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-ink">{clip.duration}</span>
      </div>
      <div className="p-3">
        <h3 className="text-sm font-semibold leading-snug text-ink">{clip.title}</h3>
        <p className="mt-0.5 text-xs text-muted">
          {clip.team} · {fmtDate(clip.date)}
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {clip.tags.map((t) => (
            <Badge key={t}>{t}</Badge>
          ))}
        </div>
        {showPlayers && names.length ? <p className="mt-2 text-xs text-muted">Tagged: {names.join(", ")}</p> : null}
        {focus ? <p className="mt-1 text-xs text-muted">Focus area: {focus.title}</p> : null}
        {clip.url ? (
          <a href={clip.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline">
            <ExternalLink className="size-3" aria-hidden="true" /> Open link
          </a>
        ) : null}
      </div>
    </article>
  );
}
