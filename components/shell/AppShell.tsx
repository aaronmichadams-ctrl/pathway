"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, CheckCircle2, ChevronDown, Info, LayoutDashboard, TriangleAlert, X } from "lucide-react";
import { TEAMS, type RoleKey } from "@/data/types";
import { fmtDate, relDay } from "@/lib/dates";
import { canOpen, isKnownRoute, navGroupsFor, ROLES, type NavItem } from "@/lib/permissions";
import { notificationsFor } from "@/lib/selectors";
import { useApp, type TeamFilter } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Avatar, NoAccess } from "../common";
import { BottomTabBar } from "./BottomTabBar";
import { BrandLockup } from "./Brand";
import { CommandPalette } from "./CommandPalette";
import { isActiveNav, NAV_ICONS } from "./navIcons";
import { TourOverlay } from "./TourOverlay";

export const DEMO_BANNER = "Demo build. Every player and every number is invented sample data. Not affiliated with or endorsed by Atlanta United FC.";

// Sections the viewer has opened. Every section starts collapsed on a first visit.
const NAV_STATE_KEY = "promesa.nav.open";

function readOpen(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(NAV_STATE_KEY);
    const value = raw ? JSON.parse(raw) : {};
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const Icon = NAV_ICONS[item.icon] ?? LayoutDashboard;
  const active = isActiveNav(item.href, pathname);
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-lg px-3 py-[5px] text-sm font-medium",
          active ? "bg-raised text-ink shadow-[inset_2px_0_0_0_#ff7a3d]" : "text-muted hover:bg-raised hover:text-ink",
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
        {item.label}
      </Link>
    </li>
  );
}

/** Sidebar: Dashboard pinned on top, then collapsible sections. They start collapsed, and the ones a viewer opens are remembered in this browser. */
function NavLinks() {
  const { role, db } = useApp();
  const pathname = usePathname();
  const [opened, setOpened] = useState<Record<string, boolean>>(readOpen);
  const { pinned, groups } = navGroupsFor(role, db);
  const toggle = (id: string) =>
    setOpened((c) => {
      const next = { ...c, [id]: !c[id] };
      try {
        window.localStorage.setItem(NAV_STATE_KEY, JSON.stringify(next));
      } catch {
        // Storage can be unavailable (private mode). The choice still applies until the page is reloaded.
      }
      return next;
    });
  return (
    <div className="space-y-1">
      <ul className="space-y-0.5">
        {pinned.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} />
        ))}
      </ul>
      {groups.map((g) => {
        const open = !!opened[g.id];
        const holdsCurrent = g.items.some((i) => isActiveNav(i.href, pathname));
        return (
          <div key={g.id}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`nav-${g.id}`}
              onClick={() => toggle(g.id)}
              className="flex w-full items-center justify-between gap-2 rounded-md px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-faint hover:text-ink"
            >
              <span className="flex items-center gap-1.5">
                {g.label}
                {!open && holdsCurrent ? <span className="size-1.5 rounded-full bg-ink" aria-label="Contains the current page" role="img" /> : null}
              </span>
              <ChevronDown className={cn("size-3.5 transition-transform", !open && "-rotate-90")} aria-hidden="true" />
            </button>
            <ul id={`nav-${g.id}`} hidden={!open} className="space-y-0.5">
              {g.items.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center px-1">
      <BrandLockup />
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

function NotificationBell() {
  const { db, role, reminderSettings, teamLock, readNotifications, markNotificationsRead } = useApp();
  const { open, setOpen, ref } = usePopover();
  const items = notificationsFor(db, role, reminderSettings, teamLock);
  const unread = items.filter((n) => !readNotifications.includes(n.id));
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Notifications, ${unread.length} unread`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="relative flex size-9 items-center justify-center rounded-lg border border-line bg-bg text-muted hover:text-ink"
      >
        <Bell className="size-4" aria-hidden="true" />
        {unread.length ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-bg">
            {unread.length}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border border-line bg-surface shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <span className="font-display text-sm font-semibold">
              Notifications <span className="font-sans text-xs font-normal text-muted">· {unread.length} unread</span>
            </span>
            <button
              type="button"
              disabled={unread.length === 0}
              onClick={() => markNotificationsRead(items.map((n) => n.id))}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-accent-text hover:bg-raised disabled:text-muted disabled:opacity-60"
            >
              <CheckCheck className="size-3.5" aria-hidden="true" /> Mark all as read
            </button>
          </div>
          <ul className="max-h-80 overflow-y-auto p-1.5">
            {items.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted">You are all caught up. Nothing needs you right now.</li> : null}
            {items.map((n) => {
              const read = readNotifications.includes(n.id);
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => {
                      markNotificationsRead([n.id]);
                      setOpen(false);
                    }}
                    className={cn("block rounded-lg px-2.5 py-2 hover:bg-raised", read && "opacity-60")}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium text-ink">{n.title}</span>
                      {read ? (
                        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-muted">Read</span>
                      ) : (
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" role="img" />
                      )}
                    </span>
                    <span className="block text-xs text-muted">{n.detail}</span>
                    <span className="mt-0.5 block text-[11px] text-muted">
                      {relDay(n.due)} · {fmtDate(n.due)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-line p-1.5">
            <Link href="/reminders" onClick={() => setOpen(false)} className="block rounded-lg px-2.5 py-2 text-center text-sm font-medium text-accent-text hover:bg-raised">
              Open the full Reminders page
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
        <label htmlFor="role-switcher" className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
          View as
        </label>
        <select
          id="role-switcher"
          data-tour="role-switcher"
          value={role}
          onChange={(e) => setRole(e.target.value as RoleKey)}
          className="h-7 max-w-[11.5rem] rounded-md border border-line-strong bg-bg px-1.5 text-[13px] font-medium text-ink sm:max-w-none"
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
    <div className="no-print pointer-events-none fixed bottom-20 right-4 z-[70] lg:bottom-4 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" role="status" aria-live="polite">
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
  // Unknown URLs fall through to app/not-found.tsx. "Not available for this role" is only for real pages.
  // A profile or report for an id that is not on the roster shows that page's own "not found" message.
  const playerRoute = /^\/(?:players|report)\/([^/]+)\/?$/.exec(pathname);
  const unknownPlayer = !!playerRoute && !db.players.some((p) => p.id === playerRoute[1]);
  const allowed = !isKnownRoute(pathname) || unknownPlayer || canOpen(role, pathname, db);

  // The private team workspace has its own minimal frame: no sample academy data or personas.
  if (pathname.startsWith("/concordefire")) {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="no-print border-b border-line bg-[#0e1621] px-3 py-1.5 text-center text-xs text-muted" role="note">
          Private team workspace. Your roster and notes stay in this browser only. Not an official Concorde Fire product.
        </div>
        <main id="main" className="min-w-0 flex-1 px-3 py-5 md:px-6 md:py-6">
          <div className="mx-auto max-w-[1100px]">{children}</div>
        </main>
        <Toaster />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[80] focus:rounded-md focus:bg-accent focus:px-3 focus:py-1.5 focus:text-bg">
        Skip to content
      </a>
      <div className="no-print border-b border-line bg-[#0e1621] px-3 py-1.5 text-center text-xs text-muted" role="note">
        {DEMO_BANNER}
      </div>
      <div className="flex min-h-0 flex-1">
        <aside className="no-print sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-surface lg:flex">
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
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 lg:flex-nowrap lg:gap-3 lg:px-5">
              <div className="lg:hidden">
                <Brand />
              </div>
              <div className="ml-auto lg:order-last lg:ml-0">
                <RoleSwitcher />
              </div>
              <div className="flex w-full min-w-0 items-center gap-2 lg:w-auto lg:flex-1">
                <TeamSwitcher />
                <CommandPalette />
                <div className="lg:ml-auto">
                  <NotificationBell />
                </div>
              </div>
            </div>
          </header>

          <main id="main" className="min-w-0 flex-1 px-3 pb-24 pt-5 lg:px-6 lg:py-6">
            <div className="mx-auto max-w-[1320px]">
              {allowed ? <Suspense fallback={<p className="text-sm text-muted">Loading</p>}>{children}</Suspense> : <NoAccess />}
              <footer className="no-print mt-10 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-4 text-xs text-muted">
                <span>Promesa demo. Fictional players, nothing is stored.</span>
                <Link href="/privacy" className="font-medium text-ink/90 underline decoration-line underline-offset-2 hover:decoration-accent">
                  Privacy and data
                </Link>
                <Link href="/pilot" className="font-medium text-ink/90 underline decoration-line underline-offset-2 hover:decoration-accent">
                  Possible pilot
                </Link>
              </footer>
            </div>
          </main>
        </div>
      </div>
      <BottomTabBar />
      <Toaster />
      <TourOverlay />
    </div>
  );
}
