"use client";

import type { FormEvent, ReactNode } from "react";
import { useId, useState } from "react";
import { AdministrationApiError } from "./api";
import { titleFromCode } from "./format";

export const inputClassName =
  "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100 disabled:text-slate-500";

export const labelClassName = "mb-1.5 block text-sm font-medium text-slate-700";

export function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-slate-200 bg-white ${className}`}>{children}</section>;
}

const statusColors: Record<string, string> = {
  ACTIVE: "border-emerald-200 bg-emerald-50 text-emerald-800",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  VERIFIED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  ENROLLED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  PENDING_VERIFICATION: "border-amber-200 bg-amber-50 text-amber-800",
  SUSPENDED: "border-amber-200 bg-amber-50 text-amber-800",
  RECOVERY_REQUIRED: "border-amber-200 bg-amber-50 text-amber-800",
  DISABLED: "border-slate-300 bg-slate-100 text-slate-700",
  CLOSED: "border-slate-300 bg-slate-100 text-slate-700",
  ENDED: "border-slate-300 bg-slate-100 text-slate-700",
  EXPIRED: "border-slate-300 bg-slate-100 text-slate-700",
  CANCELLED: "border-slate-300 bg-slate-100 text-slate-700",
  REJECTED: "border-red-200 bg-red-50 text-red-800",
  REVOKED: "border-red-200 bg-red-50 text-red-800",
  CRITICAL: "border-red-200 bg-red-50 text-red-800",
  HIGH: "border-orange-200 bg-orange-50 text-orange-800",
  MEDIUM: "border-amber-200 bg-amber-50 text-amber-800",
  LOW: "border-sky-200 bg-sky-50 text-sky-800",
};

export function StatusBadge({ value }: { value: string }) {
  return (
    <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${statusColors[value] ?? "border-slate-200 bg-white text-slate-700"}`}>
      {titleFromCode(value)}
    </span>
  );
}

export function ErrorMessage({ error }: { error: unknown }) {
  const apiError = error instanceof AdministrationApiError ? error : null;
  const title = apiError?.status === 403
    ? "Permission denied"
    : apiError?.status === 409
      ? "The action could not be applied"
      : "Something went wrong";
  const message = apiError?.status === 403
    ? "Your current staff authority does not allow this operation."
    : apiError?.message ?? "Please try again. If the problem continues, contact the system administrator.";
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 leading-5">{message}</p>
      {apiError?.code && <p className="mt-2 text-xs text-red-700">Reference: {apiError.code}</p>}
    </div>
  );
}

export function SuccessMessage({ children }: { children: ReactNode }) {
  return <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{children}</div>;
}

export function LoadingState({ label = "Loading records…" }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-40 items-center justify-center p-6 text-sm text-slate-600">
      <span className="mr-3 size-4 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-700" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="font-medium text-slate-900">{title}</p>
      <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-slate-600">{description}</p>
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPageChange }: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
      <span>{total === 0 ? "No records" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}</span>
      <div className="flex gap-2">
        <button type="button" className={secondaryButtonClassName} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
        <span className="inline-flex min-h-10 items-center px-2">Page {page} of {pageCount}</span>
        <button type="button" className={secondaryButtonClassName} disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>Next</button>
      </div>
    </div>
  );
}

export const primaryButtonClassName =
  "inline-flex min-h-10 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300";

export const secondaryButtonClassName =
  "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:text-slate-400";

export const dangerButtonClassName =
  "inline-flex min-h-10 items-center justify-center rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:text-slate-400";

export interface ReasonAction {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  minimumLength?: number;
  onConfirm: (reason: string) => Promise<void>;
}

export interface ConfirmAction {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

export function ConfirmDialog({ action, onClose }: { action: ConfirmAction | null; onClose: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const titleId = useId();

  if (!action) return null;

  function close() {
    setSubmitting(false);
    setError(null);
    onClose();
  }

  async function confirm() {
    if (!action) return;
    setSubmitting(true);
    setError(null);
    try {
      await action.onConfirm();
      close();
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="w-full max-w-lg rounded-t-xl bg-white p-5 shadow-xl sm:rounded-xl">
        <h2 id={titleId} className="text-lg font-semibold text-slate-950">{action.title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{action.description}</p>
        {error ? <div className="mt-4"><ErrorMessage error={error} /></div> : null}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondaryButtonClassName} onClick={close} disabled={submitting}>Cancel</button>
          <button type="button" className={action.destructive ? dangerButtonClassName : primaryButtonClassName} onClick={() => void confirm()} disabled={submitting}>{submitting ? "Working…" : action.confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function ReasonDialog({ action, onClose }: { action: ReasonAction | null; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const reasonId = useId();

  if (!action) return null;
  const minimumLength = action.minimumLength ?? 5;

  function close() {
    setReason("");
    setError(null);
    setSubmitting(false);
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!action || reason.trim().length < minimumLength) return;
    setSubmitting(true);
    setError(null);
    try {
      await action.onConfirm(reason.trim());
      close();
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby={`${reasonId}-title`} className="w-full max-w-lg rounded-t-xl bg-white p-5 shadow-xl sm:rounded-xl">
        <h2 id={`${reasonId}-title`} className="text-lg font-semibold text-slate-950">{action.title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{action.description}</p>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <div>
            <label htmlFor={reasonId} className={labelClassName}>Reason</label>
            <textarea id={reasonId} className={`${inputClassName} min-h-28 resize-y`} value={reason} maxLength={1000} onChange={(event) => setReason(event.target.value)} required />
            <p className="mt-1 text-xs text-slate-500">Enter at least {minimumLength} characters. This reason is recorded in the audit log.</p>
          </div>
          {error ? <ErrorMessage error={error} /> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className={secondaryButtonClassName} onClick={close} disabled={submitting}>Cancel</button>
            <button type="submit" className={action.destructive ? dangerButtonClassName : primaryButtonClassName} disabled={submitting || reason.trim().length < minimumLength}>
              {submitting ? "Working…" : action.confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
