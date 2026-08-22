"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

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
      { label: "Account security", href: "/security/mfa" },
    ],
  },
  {
    label: "People",
    items: [
      { label: "People directory", href: "/people", exact: true },
      { label: "Registration requests", href: "/people/registrations" },
      { label: "Resident updates", href: "/people/resident-updates" },
      { label: "Classification definitions", href: "/people/classifications" },
      { label: "Duplicate review", href: "/people/duplicates" },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Accounts", href: "/accounts" },
      { label: "Official assignments", href: "/access-control/assignments" },
      { label: "Access-change requests", href: "/access-control/change-requests" },
      { label: "Roles and permissions", href: "/access-control/roles" },
      { label: "Positions", href: "/access-control/positions" },
      { label: "Conflict policies", href: "/access-control/conflict-policies" },
      { label: "Bootstrap governance", href: "/access-control/bootstrap-governance" },
      { label: "Audit log", href: "/audit" },
    ],
  },
];

function isActive(pathname: string, item: NavigationItem): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function Navigation({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Staff navigation" className="flex-1 overflow-y-auto px-3 py-5">
      {navigation.map((group) => (
        <section key={group.label} className="mb-6">
          <h2 className="px-3 text-xs font-semibold uppercase tracking-wide text-green-200">{group.label}</h2>
          <ul className="mt-2 grid gap-1">
            {group.items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`block min-h-10 rounded-md px-3 py-2 text-sm transition-colors duration-150 ${active ? "bg-white text-green-900" : "text-green-50 hover:bg-green-800"}`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

export function StaffShell({ children, accountActions }: { children: React.ReactNode; accountActions?: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="hidden min-h-screen flex-col bg-green-900 text-white lg:flex">
        <Brand />
        <Navigation pathname={pathname} />
        <div className="border-t border-green-800 p-4 text-xs leading-5 text-green-200">
          Staff operations portal
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-slate-950/40" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-[min(82vw,280px)] flex-col bg-green-900 text-white shadow-xl">
            <Brand />
            <Navigation pathname={pathname} onNavigate={() => setMobileOpen(false)} />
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
              <span aria-hidden="true">☰</span>
            </button>
            <p className="truncate text-sm font-medium text-slate-800">Barangay Management System</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/security/mfa" className="hidden rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:block">Security</Link>
            {accountActions ?? <span className="text-sm text-slate-600">Staff account</span>}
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
