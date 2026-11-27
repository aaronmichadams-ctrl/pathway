"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { LayoutDashboard, MoreHorizontal, X } from "lucide-react";
import { navFor, tabBarFor } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { isActiveNav, NAV_ICONS } from "./navIcons";

/** Short labels so five tabs plus "More" fit at 390px. */
const SHORT: Record<string, string> = {
  "Voice note": "Log",
  "Health and load": "Health",
  "Daily check-in": "Check-in",
  "Monthly report": "Report",
  "Staff board": "Board",
  "Depth chart": "Depth",
};

/** Mobile navigation: the most used items as tabs, everything else under "More". */
export function BottomTabBar() {
  const { role, db } = useApp();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const tabs = tabBarFor(role, db);
  const rest = navFor(role, db).filter((n) => !tabs.some((t) => t.href === n.href));
  const restActive = rest.some((n) => isActiveNav(n.href, pathname));
  const tabCls = (active: boolean) =>
    cn(
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 pb-1.5 pt-2 text-[10px] font-medium leading-tight",
      active ? "text-ink shadow-[inset_0_2px_0_0_#ff7a3d]" : "text-muted",
    );

  return (
    <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="flex">
        {tabs.map((item) => {
          const Icon = NAV_ICONS[item.icon] ?? LayoutDashboard;
          const active = isActiveNav(item.href, pathname);
          return (
            <li key={item.href} className="flex min-w-0 flex-1">
              <Link href={item.href} aria-current={active ? "page" : undefined} className={tabCls(active)}>
                <Icon className={cn("size-5", active && "text-accent-text")} aria-hidden="true" />
                <span className="max-w-full truncate">{SHORT[item.label] ?? item.label}</span>
              </Link>
            </li>
          );
        })}
        {rest.length ? (
          <li className="flex min-w-0 flex-1">
            <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
              <DialogPrimitive.Trigger asChild>
                <button type="button" className={tabCls(restActive)} aria-label="More pages">
                  <MoreHorizontal className={cn("size-5", restActive && "text-accent-text")} aria-hidden="true" />
                  <span>More</span>
                </button>
              </DialogPrimitive.Trigger>
              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 lg:hidden" />
                <DialogPrimitive.Content
                  aria-describedby={undefined}
                  className="fixed inset-x-0 bottom-0 z-50 max-h-[80dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-2xl lg:hidden"
                >
                  <div className="mb-2 flex items-center justify-between px-1">
                    <DialogPrimitive.Title className="font-display text-base font-semibold text-ink">More</DialogPrimitive.Title>
                    <DialogPrimitive.Close aria-label="Close menu" className="rounded-md p-1.5 text-muted hover:bg-raised hover:text-ink">
                      <X className="size-4" />
                    </DialogPrimitive.Close>
                  </div>
                  <ul className="grid grid-cols-2 gap-1.5">
                    {rest.map((item) => {
                      const Icon = NAV_ICONS[item.icon] ?? LayoutDashboard;
                      const active = isActiveNav(item.href, pathname);
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={() => setOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex items-center gap-2.5 rounded-lg border border-line px-3 py-3 text-sm font-medium",
                              active ? "bg-raised text-ink" : "text-ink/90 hover:bg-raised",
                            )}
                          >
                            <Icon className={cn("size-4 shrink-0", active ? "text-accent-text" : "text-muted")} aria-hidden="true" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </DialogPrimitive.Content>
              </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
