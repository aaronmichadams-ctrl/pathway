"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { buildDataset } from "@/data/generate";
import type { Dataset, ImportedRow, Player, ReminderType, RoleKey, TeamKey } from "@/data/types";
import { REMINDER_LABEL } from "@/data/types";
import { startOfToday } from "./dates";
import { ShellSkeleton } from "@/components/shell/ShellSkeleton";
import { lockedTeam, playersForRole, ROLE_BY_KEY } from "./permissions";

export type TeamFilter = TeamKey | "All";
export interface Toast {
  id: number;
  message: string;
  kind: "success" | "info" | "warning";
}
export interface Persona {
  name: string;
  title: string;
  staffId?: string;
  playerId?: string;
}

interface AppState {
  db: Dataset;
  /** Immutable update of the in-memory dataset. All demo actions go through this. */
  update: (fn: (d: Dataset) => Dataset) => void;
  role: RoleKey;
  setRole: (r: RoleKey) => void;
  persona: Persona;
  /** Team selected in the top bar. Use `team` for the effective filter. */
  team: TeamFilter;
  setTeam: (t: TeamFilter) => void;
  /** Team the current role is locked to, if any */
  teamLock: TeamKey | null;
  /** Players the role may see, with the team switcher applied */
  visiblePlayers: Player[];
  toast: (message: string, kind?: Toast["kind"]) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  reminderSettings: Record<ReminderType, boolean>;
  setReminderSetting: (t: ReminderType, on: boolean) => void;
  tourStep: number | null;
  setTourStep: (n: number | null) => void;
  importRoster: (rows: ImportedRow[]) => void;
  resetRoster: () => void;
  /** Restore the seeded state: data, role, team, reminders and read notifications. */
  resetDemo: () => void;
  /** Notification ids the viewer has marked as read */
  readNotifications: string[];
  markNotificationsRead: (ids: string[]) => void;
}

const Ctx = createContext<AppState | null>(null);
let nextToastId = 1;
const ROSTER_KEY = "pathway.roster.v1";

function readRoster(): ImportedRow[] | undefined {
  try {
    const raw = window.localStorage.getItem(ROSTER_KEY);
    if (!raw) return undefined;
    const rows = JSON.parse(raw);
    return Array.isArray(rows) && rows.length ? (rows as ImportedRow[]) : undefined;
  } catch {
    return undefined;
  }
}

const DEFAULT_REMINDERS = Object.fromEntries(Object.keys(REMINDER_LABEL).map((k) => [k, true])) as Record<ReminderType, boolean>;

export function AppProvider({ children }: { children: React.ReactNode }) {
  // The dataset is built in the browser so every date is relative to the viewer's "today".
  const [db, setDb] = useState<Dataset | null>(null);
  const [role, setRoleState] = useState<RoleKey>("director");
  const [team, setTeam] = useState<TeamFilter>("All");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [reminderSettings, setReminderSettings] = useState(DEFAULT_REMINDERS);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [readNotifications, setReadNotifications] = useState<string[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only initialisation
    setDb(buildDataset(startOfToday(), readRoster()));
  }, []);

  const update = useCallback((fn: (d: Dataset) => Dataset) => setDb((d) => (d ? fn(d) : d)), []);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (message: string, kind: Toast["kind"] = "success") => {
      const id = nextToastId++;
      setToasts((t) => [...t.slice(-3), { id, message, kind }]);
      window.setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast],
  );

  const importRoster = useCallback(
    (rows: ImportedRow[]) => {
      try {
        window.localStorage.setItem(ROSTER_KEY, JSON.stringify(rows));
      } catch {
        // Storage can be unavailable (private mode). The roster still applies for this session.
      }
      setDb(buildDataset(startOfToday(), rows));
    },
    [],
  );
  const resetRoster = useCallback(() => {
    try {
      window.localStorage.removeItem(ROSTER_KEY);
    } catch {
      // ignore
    }
    setDb(buildDataset(startOfToday()));
  }, []);

  const resetDemo = useCallback(() => {
    setDb(buildDataset(startOfToday(), readRoster()));
    setRoleState("director");
    setTeam("All");
    setReminderSettings(DEFAULT_REMINDERS);
    setReadNotifications([]);
    setTourStep(null);
  }, []);
  const markNotificationsRead = useCallback((ids: string[]) => setReadNotifications((r) => [...new Set([...r, ...ids])]), []);
  const setRoleAndClear = useCallback((r: RoleKey) => {
    setRoleState(r);
    setReadNotifications([]);
  }, []);

  const value = useMemo<AppState | null>(() => {
    if (!db) return null;
    const def = ROLE_BY_KEY[role];
    const staff = def.staffId ? db.staff.find((s) => s.id === def.staffId) : undefined;
    const demo = db.players.find((p) => p.id === db.demoPlayerId);
    const persona: Persona = staff
      ? { name: staff.name, title: staff.sample ? `${staff.title} · Sample staff` : staff.title, staffId: staff.id }
      : role === "parent"
        ? { name: demo?.guardianName ?? "Parent", title: `Parent of ${demo?.name ?? "player"}`, playerId: demo?.id }
        : { name: demo?.name ?? "Player", title: `${demo?.team ?? ""} player`, playerId: demo?.id };
    const teamLock = lockedTeam(role, db);
    const allowed = playersForRole(role, db);
    const effective: TeamFilter = teamLock ?? team;
    const visiblePlayers = effective === "All" ? allowed : allowed.filter((p) => p.team === effective || p.playingUpTo === effective);
    return {
      db,
      update,
      role,
      setRole: setRoleAndClear,
      persona,
      team: effective,
      setTeam,
      teamLock,
      visiblePlayers,
      toast,
      toasts,
      dismissToast,
      reminderSettings,
      setReminderSetting: (t, on) => setReminderSettings((s) => ({ ...s, [t]: on })),
      tourStep,
      setTourStep,
      importRoster,
      resetRoster,
      resetDemo,
      readNotifications,
      markNotificationsRead,
    };
  }, [db, role, team, toasts, reminderSettings, tourStep, readNotifications, update, setRoleAndClear, toast, dismissToast, importRoster, resetRoster, resetDemo, markNotificationsRead]);

  if (!value) return <ShellSkeleton />;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
}
