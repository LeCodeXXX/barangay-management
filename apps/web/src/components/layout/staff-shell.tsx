"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronRight, Menu } from "lucide-react";
import { HeaderClock } from "./header-clock";
import { StaffAccountActions } from "./staff-account-actions";

interface NavigationItem {
  label: string;
  href: string;
  exact?: boolean;
}

const navigation: Array<{ label: string; items: NavigationItem[] }> = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", exact: true },
    ],
  },
  {
    label: "People",
    items: [
      { label: "People directory", href: "/people", exact: true },
      { label: "Registration requests", href: "/people/registrations" },
      { label: "Resident updates", href: "/people/resident-updates" },
      { label: "Identity verification", href: "/identity/verifications" },
      { label: "Classification definitions", href: "/people/classifications" },
      { label: "Duplicate review", href: "/people/duplicates" },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Accounts", href: "/accounts" },
      { label: "Access control", href: "/access-control" },
      { label: "Audit log", href: "/audit" },
    ],
  },
];

function isActive(pathname: string, item: NavigationItem): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function Navigation({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const activeGroup = navigation.find((group) => group.items.some((item) => isActive(pathname, item)))?.label;
  const [openGroups, setOpenGroups] = useState<Set<string>>(
    () => new Set(activeGroup ? [activeGroup] : ["Workspace"]),
  );

  return (
    <nav aria-label="Staff navigation" className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
      {navigation.map((group) => (
        <NavigationGroup
          key={group.label}
          group={group}
          pathname={pathname}
          open={openGroups.has(group.label)}
          onToggle={() => setOpenGroups((current) => {
            const next = new Set(current);
            if (next.has(group.label)) next.delete(group.label);
            else next.add(group.label);
            return next;
          })}
          onNavigate={onNavigate}
        />
      ))}
    </nav>
  );
}

function NavigationGroup({
  group,
  pathname,
  open,
  onToggle,
  onNavigate,
}: {
  group: { label: string; items: NavigationItem[] };
  pathname: string;
  open: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  return (
    <section className="mb-3">
      <button type="button" aria-expanded={open} className={`group flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${open ? "bg-green-800/70 text-white" : "text-green-200 hover:bg-green-800/70"}`} onClick={onToggle}>
        <span>{group.label}</span>
        <ChevronRight aria-hidden="true" className={`size-4 transition-transform duration-150 ${open ? "rotate-90" : ""}`} strokeWidth={1.8} />
      </button>
      {open ? (
        <ul className="mt-1.5 ml-4 grid gap-1 border-l border-green-700/80 pl-3">
          {group.items.map((item) => {
            const itemActive = isActive(pathname, item);
            return <li key={item.href}><Link href={item.href} onClick={onNavigate} aria-current={itemActive ? "page" : undefined} className={`flex min-h-10 items-center rounded-md px-3 py-2 text-sm leading-5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${itemActive ? "bg-white font-medium text-green-950 shadow-sm" : "text-green-50 hover:bg-green-800/70"}`}>{item.label}</Link></li>;
          })}
        </ul>
      ) : null}
    </section>
  );
}

export function StaffShell({ children, accountActions }: { children: React.ReactNode; accountActions?: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const renderedAccountActions = accountActions ?? <StaffAccountActions onNavigate={() => setMobileOpen(false)} />;

  return (
    <div className="min-h-screen bg-slate-50 lg:pl-[248px]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden h-screen w-[248px] flex-col bg-green-900 text-white lg:flex">
        <Brand />
        <Navigation key={pathname} pathname={pathname} />
        <div className="border-t border-green-800 p-3">
          {renderedAccountActions}
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-slate-950/40" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-[min(82vw,280px)] flex-col bg-green-900 text-white shadow-xl">
            <Brand />
            <Navigation key={pathname} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
            <div className="border-t border-green-800 p-3">
              {renderedAccountActions}
            </div>
          </aside>
        </div>
      ) : null}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-md border border-slate-300 text-xl text-slate-700 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
            >
              <Menu aria-hidden="true" className="size-5" strokeWidth={1.8} />
            </button>
            <HeaderClock />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex min-h-16 items-center gap-3 border-b border-green-800 px-5">
      <div aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-md bg-white text-sm font-semibold text-green-900">BM</div>
      <div>
        <p className="text-sm font-semibold">Barangay System</p>
        <p className="text-xs text-green-200">Staff portal</p>
      </div>
    </div>
  );
}
