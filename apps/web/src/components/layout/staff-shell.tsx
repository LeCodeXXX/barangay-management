"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronRight, Menu } from "lucide-react";
import {
  ACCESS_CONTROL_PAGE_PERMISSIONS,
  PERMISSIONS,
  permissionsForStaffPath,
  usePermissions,
  type PermissionCode,
} from "@/features/auth";
import { HeaderClock } from "./header-clock";
import { ReauthenticationDialog } from "./reauthentication-dialog";
import { StaffAccountActions } from "./staff-account-actions";

interface NavigationItem {
  label: string;
  href: string;
  exact?: boolean;
  anyOf?: readonly PermissionCode[];
}

interface NavigationGroupDefinition {
  label: string;
  items: NavigationItem[];
}

const navigation: NavigationGroupDefinition[] = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", exact: true },
    ],
  },
  {
    label: "People",
    items: [
      { label: "People directory", href: "/people", exact: true, anyOf: [PERMISSIONS.PEOPLE_SEARCH_BASIC] },
      { label: "Registration requests", href: "/people/registrations", anyOf: [PERMISSIONS.RESIDENT_REGISTRATION_REVIEW] },
      { label: "Resident updates", href: "/people/resident-updates", anyOf: [PERMISSIONS.RESIDENT_UPDATE_REQUEST_REVIEW] },
      { label: "Identity verification", href: "/identity/verifications", anyOf: [PERMISSIONS.IDENTITY_VERIFICATION_REVIEW] },
      { label: "Resident categories", href: "/people/classifications", anyOf: [PERMISSIONS.CLASSIFICATION_MANAGE_DEFINITIONS] },
      { label: "Duplicate review", href: "/people/duplicates", anyOf: [PERMISSIONS.PEOPLE_MERGE] },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Staff accounts", href: "/accounts", anyOf: [PERMISSIONS.IDENTITY_ACCOUNT_ADMIN] },
      { label: "Access control", href: "/access-control", anyOf: ACCESS_CONTROL_PAGE_PERMISSIONS },
      { label: "Audit log", href: "/audit", anyOf: [PERMISSIONS.AUDIT_VIEW] },
    ],
  },
];

function isActive(pathname: string, item: NavigationItem): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function Navigation({ groups, pathname, onNavigate }: { groups: NavigationGroupDefinition[]; pathname: string; onNavigate?: () => void }) {
  const activeGroup = groups.find((group) => group.items.some((item) => isActive(pathname, item)))?.label;
  const [openGroups, setOpenGroups] = useState<Set<string>>(
    () => new Set(activeGroup ? [activeGroup] : ["Workspace"]),
  );

  return (
    <nav aria-label="Staff navigation" className="sidebar-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-5">
      {groups.map((group) => (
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
  group: NavigationGroupDefinition;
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
  const permissions = usePermissions();
  const [mobileOpen, setMobileOpen] = useState(false);
  const renderedAccountActions = accountActions ?? <StaffAccountActions onNavigate={() => setMobileOpen(false)} />;
  const visibleNavigation = navigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.anyOf || permissions.hasAnyPermission(item.anyOf)),
    }))
    .filter((group) => group.items.length > 0);
  const requiredPermissions = permissionsForStaffPath(pathname);
  const pageAllowed = !requiredPermissions || permissions.hasAnyPermission(requiredPermissions);

  return (
    <div className="min-h-screen bg-slate-50 lg:pl-[248px]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden h-screen w-[248px] flex-col bg-green-900 text-white lg:flex">
        <Brand />
        {permissions.status === "ready" ? <Navigation groups={visibleNavigation} pathname={pathname} /> : <div className="flex-1" />}
        <div className="border-t border-green-800 p-3">
          {renderedAccountActions}
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-slate-950/40" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-[min(82vw,280px)] flex-col bg-green-900 text-white shadow-xl">
            <Brand />
            {permissions.status === "ready" ? <Navigation groups={visibleNavigation} pathname={pathname} onNavigate={() => setMobileOpen(false)} /> : <div className="flex-1" />}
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
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {requiredPermissions && permissions.status === "loading" ? (
            <p role="status" className="text-sm text-slate-600">Checking page access…</p>
          ) : requiredPermissions && (permissions.status === "unavailable" || !pageAllowed) ? (
            <NoPageAccess unavailable={permissions.status === "unavailable"} />
          ) : children}
        </main>
      </div>
      <ReauthenticationDialog />
    </div>
  );
}

function NoPageAccess({ unavailable }: { unavailable: boolean }) {
  return (
    <section className="max-w-xl border-l-4 border-amber-400 bg-white px-4 py-3">
      <h1 className="text-lg font-semibold text-slate-950">Access unavailable</h1>
      <p className="mt-1 text-sm leading-6 text-slate-600">
        {unavailable ? "Your page access could not be checked." : "You do not have access to this page."}
      </p>
    </section>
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
