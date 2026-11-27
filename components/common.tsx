import Link from "next/link";
import { Check, Contrast, Lock, X, type LucideIcon } from "lucide-react";
import type { Corner, Player, Position } from "@/data/types";
import { LINE_OF } from "@/data/types";
import { STATUS_LABEL } from "@/lib/selectors";
import { cn, initials } from "@/lib/utils";
import { hashString } from "@/lib/rng";
import { Badge, type Tone } from "./ui/badge";

const AVATAR_COLORS = ["#2D6A8F", "#1F6E5A", "#7A5BB0", "#C2502F", "#8A5A2B", "#3F5F9E", "#7B4B6A", "#2F7A7A"];

/** Initials in a colored circle. The demo never shows photos. */
export function Avatar({ name, size = 32, className }: { name: string; size?: number; className?: string }) {
  const color = AVATAR_COLORS[hashString(name) % AVATAR_COLORS.length];
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold text-white", className)}
      style={{ width: size, height: size, background: color, fontSize: Math.max(10, size * 0.38) }}
    >
      {initials(name)}
    </span>
  );
}

const LINE_CLASS = { GK: "bg-pos-gk", DEF: "bg-pos-def", MID: "bg-pos-mid", ATT: "bg-pos-att" } as const;

export function PositionChip({ position, className }: { position: Position; className?: string }) {
  return (
    <span
      className={cn("inline-flex min-w-9 items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-white", LINE_CLASS[LINE_OF[position]], className)}
    >
      {position}
    </span>
  );
}

// Brand status colours, always with a word and an icon. A minutes cap is a load change, so it reads as Modified.
const STATUS_TONE: Record<Player["status"], Tone> = { available: "success", injured: "danger", modified: "warning", capped: "warning" };
const STATUS_ICON: Record<Player["status"], LucideIcon> = { available: Check, injured: X, modified: Contrast, capped: Contrast };

/** Availability pill. Text always carries the meaning, color is secondary. */
export function StatusPill({ player, className }: { player: Pick<Player, "status" | "minutesCap">; className?: string }) {
  const Icon = STATUS_ICON[player.status];
  return (
    <Badge tone={STATUS_TONE[player.status]} className={className}>
      <Icon aria-hidden="true" />
      {player.status === "capped" && player.minutesCap ? `Capped ${player.minutesCap} min` : STATUS_LABEL[player.status]}
    </Badge>
  );
}

const CORNER_TONE: Record<Corner, Tone> = { technical: "info", tactical: "teal", physical: "warning", psychological: "neutral" };
export function CornerTag({ corner }: { corner: Corner }) {
  return <Badge tone={CORNER_TONE[corner]}>{corner[0].toUpperCase() + corner.slice(1)}</Badge>;
}

export function PlayerCell({ player, href, sub }: { player: Player; href?: string; sub?: string }) {
  const body = (
    <span className="flex items-center gap-2.5">
      <Avatar name={player.name} size={28} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-ink">{player.name}</span>
        {sub ? <span className="block truncate text-xs text-muted">{sub}</span> : null}
      </span>
    </span>
  );
  return href ? (
    <Link href={href} className="hover:underline">
      {body}
    </Link>
  ) : (
    body
  );
}

export function Kpi({
  label,
  value,
  hint,
  tone,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "accent" | "teal" | "danger" | "warning" | "success" | "info";
  icon?: React.ReactNode;
}) {
  const color = { accent: "text-accent-text", teal: "text-[#2cc5b0]", danger: "text-danger", warning: "text-warning", success: "text-success", info: "text-info" };
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</span>
        {icon ? <span className="text-muted [&_svg]:size-4">{icon}</span> : null}
      </div>
      <div className={cn("mt-1.5 font-display text-3xl font-semibold", tone ? color[tone] : "text-ink")}>{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-muted">{hint}</div> : null}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-sm text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="no-print flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function ProgressBar({ value, tone = "teal", label, className }: { value: number; tone?: "teal" | "accent" | "danger" | "info"; label: string; className?: string }) {
  const bg = { teal: "bg-teal", accent: "bg-accent", danger: "bg-danger", info: "bg-info" }[tone];
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 w-full overflow-hidden rounded-full bg-raised", className)}>
      <div className={cn("h-full rounded-full", bg)} style={{ width: `${v}%` }} />
    </div>
  );
}

/** Shown when the current role is not allowed to see a page or section. */
export function NoAccess({ title = "Not available for this role", detail }: { title?: string; detail?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-6 py-14 text-center">
      <Lock className="mb-3 size-6 text-muted" aria-hidden="true" />
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-md text-sm text-muted">{detail ?? "Use the View as switcher in the top bar to change role. Access follows the permissions matrix."}</p>
    </div>
  );
}

export function Notice({ children, tone = "info", icon }: { children: React.ReactNode; tone?: "info" | "warning" | "danger" | "teal"; icon?: React.ReactNode }) {
  const cls = {
    info: "border-info/30 bg-info/10 text-ink",
    warning: "border-warning/40 bg-warning/10 text-ink",
    danger: "border-danger/40 bg-danger/10 text-ink",
    teal: "border-teal/40 bg-teal/10 text-ink",
  }[tone];
  return (
    <div className={cn("flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm", cls)}>
      {icon ? <span className="mt-0.5 shrink-0 [&_svg]:size-4">{icon}</span> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-8 text-center text-sm text-muted">{children}</p>;
}
