import {
  Activity, Bell, BookOpen, Bus, CalendarDays, ClipboardList, FileText, Film, GitBranch, GraduationCap, HeartPulse,
  LayoutDashboard, Mic, Network, Rocket, Settings, ShieldCheck, TrendingUp, Trophy, Users, type LucideIcon,
} from "lucide-react";

export const NAV_ICONS: Record<string, LucideIcon> = {
  LayoutDashboard, Users, Mic, ClipboardList, Film, Network, Bus, HeartPulse, ShieldCheck, GraduationCap, GitBranch, FileText, Bell, Activity, Settings,
  BookOpen, CalendarDays, Trophy, TrendingUp, Rocket,
};

export function isActiveNav(href: string, pathname: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}
