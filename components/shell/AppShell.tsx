"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, Bell, BookOpen, Bus, CalendarDays, Rocket, TrendingUp, Trophy, CheckCircle2, ClipboardList, FileText, Film, GitBranch, GraduationCap, HeartPulse, Info,
  LayoutDashboard, Menu, Mic, Network, Search, Settings, ShieldCheck, TriangleAlert, Users, X, type LucideIcon,
} from "lucide-react";
import { TEAMS, type RoleKey } from "@/data/types";
import { fmtDate, relDay } from "@/lib/dates";
import { canOpen, navFor, ROLES } from "@/lib/permissions";
import { remindersFor } from "@/lib/selectors";
import { useApp, type TeamFilter } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Avatar, NoAccess, PositionChip } from "../common";
import { TourOverlay } from "./TourOverlay";

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard, Users, Mic, ClipboardList, Film, Network, Bus, HeartPulse, ShieldCheck, GraduationCap, GitBranch, FileText, Bell, Activity, Settings,
  BookOpen, CalendarDays, Trophy, TrendingUp, Rocket,
};

export const DEMO_BANNER = "Demo build. Sample data. Not affiliated with or endorsed by Atlanta United FC.";

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { role, db } = useApp();
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {navFor(role, db).map((item) => {
        const Icon = ICONS[item.icon] ?? LayoutDashboard;
        const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium",
                active ? "bg-raised text-ink shadow-[inset_2px_0_0_0_#F08A3C]" : "text-muted hover:bg-raised hover:text-ink",
              )}
            >
              <Icon className={cn("size-4", active && "text-accent")} aria-hidden="true" />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-1">
      <span className="flex size-8 items-center justify-center rounded-lg bg-accent font-display text-base font-bold text-bg" aria-hidden="true">
        P
      </span>
      <span>
        <span className="block font-display text-base font-semibold leading-tight text-ink">Pathway</span>
        <span className="block text-[11px] leading-tight text-muted">Atlanta United Academy</span>
      </span>
    </Link>
  );
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function GlobalSearch() {
  const { db, visiblePlayers, role } = useApp();
  const [q, setQ] = useState("");
  const { open, setOpen, ref } = usePopover();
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

  return (
    <div ref={ref} className="relative min-w-0 flex-1 md:max-w-xs">
      <label htmlFor="global-search" className="sr-only">
        Search players and staff
      </label>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        id="global-search"
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search players and staff"
        className="h-9 w-full rounded-lg border border-line bg-bg pl-8 pr-3 text-sm text-ink placeholder:text-muted/80"
      />
      {open && q.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 top-11 z-40 max-h-96 min-w-64 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-2xl">
          {!hasResults ? <p className="px-3 py-4 text-sm text-muted">No matches for this role.</p> : null}
          {results.players.length ? <p className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Players</p> : null}
          {results.players.map((p) => (
            <Link
              key={p.id}
              href={`/players/${p.id}`}
              onClick={() => {
                setOpen(false);
                setQ("");
              }}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-raised"
            >
              <Avatar name={p.name} size={26} />
              <span className="min-w-0 flex-1 truncate text-sm text-ink">{p.name}</span>
              <span className="text-xs text-muted">{p.team}</span>
              <PositionChip position={p.position} />
            </Link>
          ))}
          {results.staff.length ? <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Staff</p> : null}
          {results.staff.map((s) => (
            <Link
              key={s.id}
              href="/settings#staff"
              onClick={() => {
                setOpen(false);
                setQ("");
              }}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-raised"
            >
              <Avatar name={s.name} size={26} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-ink">{s.name}</span>
                <span className="block truncate text-xs text-muted">{s.sample ? `${s.title} · Sample staff` : s.title}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function NotificationBell() {
  const { db, role, reminderSettings, teamLock } = useApp();
  const { open, setOpen, ref } = usePopover();
  const items = remindersFor(db, role, reminderSettings, teamLock).filter((r) => !r.done);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Reminders, ${items.length} open`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="relative flex size-9 items-center justify-center rounded-lg border border-line bg-bg text-muted hover:text-ink"
      >
        <Bell className="size-4" aria-hidden="true" />
        {items.length ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-bg">
            {items.length > 99 ? "99+" : items.length}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface shadow-2xl">
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
            <span className="font-display text-sm font-semibold">Reminders</span>
            <span className="text-xs text-muted">{items.length} open</span>
          </div>
          <ul className="max-h-80 overflow-y-auto p-1.5">
            {items.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted">You are all caught up.</li> : null}
            {items.slice(0, 7).map((r) => (
              <li key={r.id}>
                <Link href={r.href} onClick={() => setOpen(false)} className="block rounded-lg px-2.5 py-2 hover:bg-raised">
                  <span className="block text-sm font-medium text-ink">{r.title}</span>
                  <span className="block text-xs text-muted">{r.detail}</span>
                  <span className="mt-0.5 block text-[11px] text-muted">
                    {relDay(r.due)} · {fmtDate(r.due)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-line p-1.5">
            <Link href="/reminders" onClick={() => setOpen(false)} className="block rounded-lg px-2.5 py-2 text-center text-sm font-medium text-accent hover:bg-raised">
              View all reminders
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RoleSwitcher() {
  const { role, setRole, persona } = useApp();
  return (
    <div className="flex items-center gap-2.5">
      <div className="hidden min-w-0 text-right lg:block">
        <span className="block max-w-44 truncate text-sm font-medium leading-tight text-ink">{persona.name}</span>
        <span className="block max-w-44 truncate text-[11px] leading-tight text-muted">{persona.title}</span>
      </div>
      <Avatar name={persona.name} size={32} className="hidden sm:inline-flex" />
      <div>
        <label htmlFor="role-switcher" className="block text-[10px] font-semibold uppercase tracking-wider text-accent">
          View as
        </label>
        <select
          id="role-switcher"
          data-tour="role-switcher"
          value={role}
          onChange={(e) => setRole(e.target.value as RoleKey)}
          className="h-7 max-w-40 rounded-md border border-accent/50 bg-bg px-1.5 text-[13px] font-medium text-ink sm:max-w-none"
        >
          {ROLES.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function TeamSwitcher() {
  const { team, setTeam, teamLock } = useApp();
  return (
    <div>
      <label htmlFor="team-switcher" className="sr-only">
        Team
      </label>
      <select
        id="team-switcher"
        value={team}
        disabled={!!teamLock}
        title={teamLock ? "This role works with one team" : undefined}
        onChange={(e) => setTeam(e.target.value as TeamFilter)}
        className="h-9 rounded-lg border border-line bg-bg px-2 text-sm font-medium text-ink disabled:opacity-70"
      >
        <option value="All">All teams</option>
        {TEAMS.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
    </div>
  );
}

function Toaster() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="no-print pointer-events-none fixed bottom-4 right-4 z-[70] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.kind === "success" ? CheckCircle2 : t.kind === "warning" ? TriangleAlert : Info;
        return (
          <div key={t.id} className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-line bg-raised px-3 py-2.5 shadow-2xl">
            <Icon className={cn("mt-0.5 size-4 shrink-0", t.kind === "success" ? "text-success" : t.kind === "warning" ? "text-warning" : "text-info")} aria-hidden="true" />
            <p className="min-w-0 flex-1 text-sm text-ink">{t.message}</p>
            <button type="button" aria-label="Dismiss" onClick={() => dismissToast(t.id)} className="rounded p-0.5 text-muted hover:text-ink">
              <X className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { role, db } = useApp();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const allowed = canOpen(role, pathname, db);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[80] focus:rounded-md focus:bg-accent focus:px-3 focus:py-1.5 focus:text-bg">
        Skip to content
      </a>
      <div className="no-print border-b border-line bg-[#0a111a] px-3 py-1.5 text-center text-xs text-muted" role="note">
        {DEMO_BANNER}
      </div>
      <div className="flex min-h-0 flex-1">
        <aside className="no-print sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-surface md:flex">
          <div className="px-3 py-4">
            <Brand />
          </div>
          <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 pb-4">
            <NavLinks />
          </nav>
          <p className="border-t border-line px-4 py-3 text-[11px] leading-snug text-muted">Sample data, rebuilt relative to today on every visit.</p>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 md:flex-nowrap md:gap-3 md:px-5">
              <button
                type="button"
                className="flex size-9 items-center justify-center rounded-lg border border-line text-ink md:hidden"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
              </button>
              <div className="md:hidden">
                <Brand />
              </div>
              <div className="ml-auto md:order-last md:ml-0">
                <RoleSwitcher />
              </div>
              <div className="flex w-full min-w-0 items-center gap-2 md:w-auto md:flex-1">
                <TeamSwitcher />
                <GlobalSearch />
                <div className="md:ml-auto">
                  <NotificationBell />
                </div>
              </div>
            </div>
            {menuOpen ? (
              <nav aria-label="Main" className="border-t border-line px-2 py-2 md:hidden">
                <NavLinks onNavigate={() => setMenuOpen(false)} />
              </nav>
            ) : null}
          </header>

          <main id="main" className="min-w-0 flex-1 px-3 py-5 md:px-6 md:py-6">
            <div className="mx-auto max-w-[1320px]">
              {allowed ? <Suspense fallback={<p className="text-sm text-muted">Loading</p>}>{children}</Suspense> : <NoAccess />}
            </div>
          </main>
        </div>
      </div>
      <Toaster />
      <TourOverlay />
    </div>
  );
}
