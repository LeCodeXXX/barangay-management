"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";
import { ArchiveRestore, ArrowRightLeft, Ban, ClipboardCheck, FilePlus2, MapPin, Pencil, Plus, Power, RefreshCw, ShieldCheck, Star, UserCheck, UserCog, UserMinus, X } from "lucide-react";
import { humanize } from "../utils";

export const inputClass =
  "min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100";
export const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";
export const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
export const secondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
export const dangerButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

const modalActionSummaries = new Set([
  "Record a non-resident assessment", "Add a contact", "Verify", "Make primary", "Replace", "Invalidate",
  "Assign a classification", "Add evidence", "Revoke", "Open an identity-verification case", "Provision a staff account",
  "Add a classification definition", "Edit definition", "Reactivate", "Deactivate", "End current residency",
  "Add a member", "Transfer household head", "Relocate household", "Dissolve household", "Correct relationship", "End membership",
  "Archive household", "Restore household",
]);

function ActionIcon({ summary }: { summary: string }) {
  const iconClass = "mr-2 size-4";
  if (summary === "Add a contact" || summary === "Assign a classification") return <Plus aria-hidden="true" className={iconClass} />;
  if (summary === "Verify" || summary === "Open an identity-verification case") return <ShieldCheck aria-hidden="true" className={iconClass} />;
  if (summary === "Make primary") return <Star aria-hidden="true" className={iconClass} />;
  if (summary === "Replace") return <RefreshCw aria-hidden="true" className={iconClass} />;
  if (summary === "Invalidate" || summary === "Revoke") return <Ban aria-hidden="true" className={iconClass} />;
  if (summary === "Add evidence") return <FilePlus2 aria-hidden="true" className={iconClass} />;
  if (summary === "Provision a staff account") return <UserCog aria-hidden="true" className={iconClass} />;
  if (summary === "Record a non-resident assessment") return <ClipboardCheck aria-hidden="true" className={iconClass} />;
  if (summary === "Edit definition") return <Pencil aria-hidden="true" className={iconClass} />;
  if (summary === "Reactivate" || summary === "Deactivate") return <Power aria-hidden="true" className={iconClass} />;
  if (summary === "Add a classification definition") return <Plus aria-hidden="true" className={iconClass} />;
  if (summary === "End current residency") return <Ban aria-hidden="true" className={iconClass} />;
  if (summary === "Add a member") return <Plus aria-hidden="true" className={iconClass} />;
  if (summary === "Transfer household head") return <ArrowRightLeft aria-hidden="true" className={iconClass} />;
  if (summary === "Relocate household") return <MapPin aria-hidden="true" className={iconClass} />;
  if (summary === "Dissolve household") return <Ban aria-hidden="true" className={iconClass} />;
  if (summary === "Correct relationship") return <Pencil aria-hidden="true" className={iconClass} />;
  if (summary === "End membership") return <UserMinus aria-hidden="true" className={iconClass} />;
  if (summary === "Archive household" || summary === "Restore household") return <ArchiveRestore aria-hidden="true" className={iconClass} />;
  return <UserCheck aria-hidden="true" className={iconClass} />;
}

export function PageHeader({
  title,
  description,
  backHref,
  actions,
}: {
  title: string;
  description?: string;
  backHref?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 border-b border-slate-200 pb-5">
      {backHref ? (
        <Link href={backHref} className="mb-3 inline-flex text-sm font-medium text-emerald-700 hover:text-emerald-900">
          ← Back
        </Link>
      ) : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
          {description ? <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export function Section({ title, description, actions, children, featured = false }: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  featured?: boolean;
}) {
  return (
    <section className={featured ? "relative mb-7 rounded-md border-2 border-slate-200 bg-white px-5 pb-6 pt-6" : "border-t-2 border-slate-200 py-7 first:border-t-0 first:pt-0"}>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
          {description ? <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone = status === "ACTIVE" || status === "APPROVED" || status === "VERIFIED"
    ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20"
    : status === "REJECTED" || status === "DECEASED" || status === "REVOKED"
      ? "bg-red-50 text-red-800 ring-red-600/20"
      : status === "SUBMITTED" || status === "UNDER_REVIEW" || status === "PENDING"
        ? "bg-amber-50 text-amber-800 ring-amber-600/20"
        : "bg-slate-100 text-slate-700 ring-slate-500/20";
  return <span className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ring-1 ring-inset ${tone}`}>{humanize(status)}</span>;
}

export function Notice({ kind = "info", title, children }: { kind?: "info" | "error" | "success" | "warning"; title?: string; children: ReactNode }) {
  const tone = kind === "error"
    ? "border-red-200 bg-red-50 text-red-900"
    : kind === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : kind === "warning"
        ? "border-amber-200 bg-amber-50 text-amber-950"
        : "border-blue-200 bg-blue-50 text-blue-950";
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${tone}`}>
      {title ? <p className="font-semibold">{title}</p> : null}
      <div className={title ? "mt-1" : ""}>{children}</div>
    </div>
  );
}

export function ErrorState({ error, onRetry, compact = false }: { error: { status: number; message: string; code?: string }; onRetry?: () => void; compact?: boolean }) {
  const denied = error.status === 403;
  return (
    <div className={`rounded-lg border border-slate-200 bg-slate-50 ${compact ? "p-4" : "p-6"}`} role="alert">
      <h2 className="font-semibold text-slate-900">{denied ? "No access" : error.status === 409 ? "Record conflict" : "Unable to load this information"}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">{denied ? "You do not have access to this feature." : error.message}</p>
      {error.status === 409 ? <p className="mt-1 text-sm text-slate-600">Refresh the record before trying the action again.</p> : null}
      {onRetry && !denied ? <button className={`${secondaryButtonClass} mt-3`} type="button" onClick={onRetry}>Try again</button> : null}
    </div>
  );
}

export function LoadingState({ label = "Loading records…" }: { label?: string }) {
  return (
    <div className="space-y-3" role="status" aria-label={label}>
      <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
      <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 px-5 py-8 text-center">
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-xl text-sm leading-6 text-slate-600">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPageChange }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  return (
    <nav aria-label="Pagination" className="mt-5 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
      <p className="text-sm text-slate-600">Page {page} of {pages} · {total} records</p>
      <div className="flex gap-2">
        <button type="button" className={secondaryButtonClass} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
        <button type="button" className={secondaryButtonClass} disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Next</button>
      </div>
    </nav>
  );
}

export function DefinitionList({ items, highlighted = false, className = "" }: { items: Array<{ label: string; value?: ReactNode }>; highlighted?: boolean; className?: string }) {
  return (
    <dl className={`grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {items.map((item) => (
        <div key={item.label} className={highlighted ? "relative mt-2 min-w-0 border border-slate-200 bg-white px-3 pb-3 pt-4" : "min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2.5"}>
          <dt className={highlighted ? "absolute -top-2 left-2 bg-white px-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500" : "text-[11px] font-semibold uppercase tracking-wide text-slate-500"}>{item.label}</dt>
          <dd className="break-words text-base font-semibold text-slate-950">{item.value ?? "Not recorded"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ActionPanel({ summary, children, danger = false, modal = false }: { summary: string; children: ReactNode; danger?: boolean; modal?: boolean }) {
  const [open, setOpen] = useState(false);
  if (modal || modalActionSummaries.has(summary)) {
    return (
      <>
        <button type="button" className={`inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-md border px-3 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 ${danger ? "border-red-200 bg-red-50 text-red-800 hover:bg-red-100" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`} onClick={() => setOpen(true)}><ActionIcon summary={summary} />{summary}</button>
        {open ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
            <div className="modal-scrollbar max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-5 shadow-2xl sm:p-6" role="dialog" aria-modal="true" aria-label={summary}>
              <div className="mb-4 flex items-start justify-between gap-4 border-b border-slate-200 pb-3"><h3 className="text-lg font-semibold text-slate-950">{summary}</h3><button type="button" className="grid size-9 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Close dialog" onClick={() => setOpen(false)}><X aria-hidden="true" className="size-5" /></button></div>
              {children}
            </div>
          </div>
        ) : null}
      </>
    );
  }
  return (
    <details className={`rounded-lg border ${danger ? "border-red-200 bg-red-50/40" : "border-slate-200 bg-slate-50/60"}`}>
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-emerald-500">
        {summary}
      </summary>
      <div className="border-t border-inherit p-4">{children}</div>
    </details>
  );
}
