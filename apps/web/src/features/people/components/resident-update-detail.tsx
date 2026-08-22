"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { PersonDetail, ResidentUpdateDetail as ResidentUpdateRecord } from "../types";
import { formatDateTime, humanize, personDisplayName } from "../utils";
import {
  ActionPanel,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  StatusBadge,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";

export function ResidentUpdateDetail({ requestId }: { requestId: string }) {
  const [record, setRecord] = useState<ResidentUpdateRecord | null>(null);
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const detail = await peopleApi.getResidentUpdate(requestId);
      setRecord(detail);
      try { setPerson(await peopleApi.getPerson(detail.personId)); }
      catch { setPerson(null); }
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [requestId]);
  useEffect(() => { void load(); }, [load]);

  async function startReview() {
    if (!window.confirm("Start reviewing this request? The request submitter cannot be its reviewer.")) return;
    setBusy(true); setError(null); setMessage("");
    try { await peopleApi.startResidentUpdateReview(requestId); setMessage("Review started. You are now the assigned reviewer."); await load(); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function decide(decision: "approve" | "reject", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm(`${decision === "approve" ? "Approve and apply" : "Reject"} this resident update request?`)) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.decideResidentUpdate(requestId, decision, {
        reasonCode: String(form.get("reasonCode") ?? "").trim(),
        notes: String(form.get("notes") ?? "").trim() || undefined,
      });
      setMessage(decision === "approve" ? "Request approved and corrections applied." : "Request rejected.");
      await load();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  const changes = useMemo(() => record ? flattenChanges(record.requestedChanges) : [], [record]);
  if (loading) return <LoadingState label="Loading resident update request" />;
  if (error && !record) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!record) return null;
  return (
    <div>
      <PageHeader
        title="Resident update review"
        description={`Request ${record.id}`}
        backHref="/people/resident-updates"
        actions={<><StatusBadge status={record.status} /><Link className={secondaryButtonClass} href={`/people/${record.personId}`}>Open person</Link></>}
      />
      {message ? <div className="mb-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} compact /></div> : null}
      {error?.status === 409 ? <div className="mb-4"><Notice kind="warning" title={error.code === "STALE_RESIDENT_UPDATE" ? "Resident record changed" : "Review conflict"}>{error.code === "SEPARATION_OF_DUTIES" ? "A different staff member must perform this review." : "Reload the request and resident record before deciding what to do next."}</Notice></div> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <section className="rounded-lg border border-slate-200 p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-slate-950">Requested corrections</h2>
          <p className="mt-1 text-sm text-slate-600">{person ? personDisplayName(person) : record.personId}</p>
          {changes.length ? (
            <div className="mt-4 overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600"><tr><th className="px-3 py-2">Field</th><th className="px-3 py-2">Current value</th><th className="px-3 py-2">Requested value</th></tr></thead><tbody className="divide-y divide-slate-200">{changes.map((change) => <tr key={change.path}><th className="px-3 py-3 font-medium text-slate-800">{humanize(change.path.replaceAll(".", " "))}</th><td className="px-3 py-3 text-slate-600">{currentValue(person, change.path)}</td><td className="px-3 py-3 text-slate-900">{displayValue(change.value)}</td></tr>)}</tbody></table></div>
          ) : <div className="mt-4"><EmptyState title="No structured changes" description="The request payload did not contain displayable correction fields." /></div>}
        </section>
        <aside className="space-y-4">
          <section className="rounded-lg border border-slate-200 p-4"><h2 className="font-semibold text-slate-950">Request details</h2><dl className="mt-3 space-y-3 text-sm"><Detail label="Reason" value={record.reason} /><Detail label="Channel" value={humanize(record.submissionChannel)} /><Detail label="Submitted" value={formatDateTime(record.submittedAt)} /><Detail label="Reviewed" value={formatDateTime(record.reviewedAt)} /><Detail label="Decision reason" value={record.decisionReasonCode} /><Detail label="Review notes" value={record.reviewNotes} /></dl></section>
          <section className="rounded-lg border border-slate-200 p-4"><h2 className="font-semibold text-slate-950">Evidence metadata</h2>{record.evidence.length ? <ul className="mt-2 divide-y divide-slate-200">{record.evidence.map((item) => <li className="py-2 text-sm" key={item.id}><p className="font-medium text-slate-900">{item.evidenceType}</p><p className="break-all text-slate-600">{item.originalFileName} · {Math.ceil(item.fileSize / 1024)} KB</p><p className="text-xs text-slate-500">{item.maskedDocumentNumber ?? "No document number"} · {item.status}</p></li>)}</ul> : <p className="mt-2 text-sm text-slate-600">No evidence attached.</p>}</section>
        </aside>
      </div>

      {record.status === "SUBMITTED" ? <div className="mt-5"><button className={primaryButtonClass} disabled={busy} type="button" onClick={() => void startReview()}>{busy ? "Starting…" : "Start review"}</button></div> : null}
      {record.status === "UNDER_REVIEW" ? (
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          <DecisionForm decision="approve" busy={busy} onSubmit={decide} />
          <DecisionForm decision="reject" busy={busy} onSubmit={decide} />
        </div>
      ) : null}
    </div>
  );
}

function flattenChanges(value: unknown, prefix = ""): Array<{ path: string; value: unknown }> {
  if (Array.isArray(value)) return value.flatMap((item, index) => flattenChanges(item, `${prefix}[${index}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => flattenChanges(item, prefix ? `${prefix}.${key}` : key));
  return prefix ? [{ path: prefix, value }] : [];
}

function currentValue(person: PersonDetail | null, path: string): string {
  if (!person || !path.startsWith("person.")) return "Review current record";
  const key = path.slice("person.".length) as keyof PersonDetail;
  return displayValue(person[key]);
}

function displayValue(value: unknown): string {
  if (value === null) return "Clear value";
  if (value === undefined || value === "") return "Not recorded";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function Detail({ label, value }: { label: string; value?: string | null }) { return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-slate-800">{value || "Not recorded"}</dd></div>; }

function DecisionForm({ decision, busy, onSubmit }: { decision: "approve" | "reject"; busy: boolean; onSubmit: (decision: "approve" | "reject", event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary={decision === "approve" ? "Approve and apply corrections" : "Reject request"} danger={decision === "reject"}><form className="space-y-3" onSubmit={(event) => void onSubmit(decision, event)}><label><span className={labelClass}>Decision reason code</span><input className={inputClass} name="reasonCode" minLength={2} maxLength={80} required placeholder={decision === "approve" ? "VERIFIED_CORRECTION" : "INSUFFICIENT_EVIDENCE"} /></label><label><span className={labelClass}>Review notes</span><textarea className={inputClass} name="notes" maxLength={1000} rows={3} /></label><Notice kind="warning">Approval is atomic and will fail if the resident state changed after submission.</Notice><button className={decision === "approve" ? primaryButtonClass : "inline-flex min-h-10 items-center rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"} disabled={busy}>{busy ? "Processing…" : decision === "approve" ? "Approve request" : "Reject request"}</button></form></ActionPanel>;
}
