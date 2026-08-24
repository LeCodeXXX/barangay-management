"use client";

import { X } from "lucide-react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import { formatDateTime, shortId, titleFromCode } from "../format";
import type { AuditEvent, PaginatedResponse } from "../types";
import { EmptyState, ErrorMessage, LoadingState, PageHeading, Pagination, Panel, StatusBadge, inputClassName, labelClassName, primaryButtonClassName, secondaryButtonClassName } from "../ui";

export interface AuditFilters {
  targetType?: string;
  targetId?: string;
  subjectPersonId?: string;
}

export function AuditPage({ initialFilters = {}, initialPage = 1 }: { initialFilters?: AuditFilters; initialPage?: number }) {
  const [filters, setFilters] = useState<AuditFilters>(initialFilters);
  const [page, setPage] = useState(initialPage);
  const [data, setData] = useState<PaginatedResponse<AuditEvent> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await administrationApi.listAuditEvents({ ...filters, page }));
    } catch (caughtError) {
      setError(caughtError);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFilters({
      targetType: optional(form.get("targetType")),
      targetId: optional(form.get("targetId")),
      subjectPersonId: optional(form.get("subjectPersonId")),
    });
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Audit log" description="Review security and workflow events. Select an entry to view its complete audit details." />
      <Panel className="p-4 sm:p-5">
        <form key={JSON.stringify(filters)} className="grid gap-4 md:grid-cols-3" onSubmit={applyFilters}>
          <Field label="Target type"><input name="targetType" className={inputClassName} maxLength={100} placeholder="OfficialAssignment" defaultValue={filters.targetType} /></Field>
          <Field label="Target ID"><input name="targetId" className={inputClassName} maxLength={100} placeholder="UUID or record identifier" defaultValue={filters.targetId} /></Field>
          <Field label="Subject person ID"><input name="subjectPersonId" className={inputClassName} type="text" pattern="[0-9a-fA-F-]{36}" placeholder="Person UUID" defaultValue={filters.subjectPersonId} /></Field>
          <div className="flex flex-wrap gap-2 md:col-span-3"><button type="submit" className={primaryButtonClassName}>Apply filters</button><button type="button" className={secondaryButtonClassName} onClick={() => { setFilters({}); setPage(1); }}>Clear</button></div>
        </form>
      </Panel>
      {error ? <ErrorMessage error={error} /> : null}
      <Panel className="overflow-hidden">
        {loading ? <LoadingState label="Loading audit events…" /> : null}
        {!loading && data?.items.length === 0 ? <EmptyState title="No audit events found" description="No events match the selected target or subject filters." /> : null}
        {!loading && data?.items.length ? <AuditEventTable events={data.items} onSelect={setSelectedEvent} /> : null}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} /> : null}
      </Panel>
      {selectedEvent ? <AuditDetailsDialog event={selectedEvent} onClose={() => setSelectedEvent(null)} /> : null}
    </div>
  );
}

function AuditEventTable({ events, onSelect }: { events: AuditEvent[]; onSelect: (event: AuditEvent) => void }) {
  function openOnKeyboard(event: KeyboardEvent<HTMLTableRowElement>, record: AuditEvent) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onSelect(record);
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 font-semibold sm:px-5">Date and time</th><th className="px-4 py-3 font-semibold">Action</th><th className="hidden px-4 py-3 font-semibold sm:table-cell">Affected record</th></tr></thead>
        <tbody className="divide-y divide-slate-200">
          {events.map((event) => (
            <tr key={event.id} tabIndex={0} role="button" className="cursor-pointer outline-none transition hover:bg-slate-50 focus:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600" onClick={() => onSelect(event)} onKeyDown={(keyboardEvent) => openOnKeyboard(keyboardEvent, event)} aria-label={`Open details for ${titleFromCode(event.action)} at ${formatDateTime(event.occurredAt)}`}>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600 sm:px-5"><time dateTime={event.occurredAt}>{formatDateTime(event.occurredAt)}</time></td>
              <td className="px-4 py-3 font-medium text-slate-950">{titleFromCode(event.action)}</td>
              <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{event.targetType} <span className="font-mono text-xs text-slate-500" title={event.targetId}>{shortId(event.targetId)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AuditDetailsDialog({ event, onClose }: { event: AuditEvent; onClose: () => void }) {
  const positions = event.actingPositionCodes.length ? event.actingPositionCodes : event.actingPositionCode ? [event.actingPositionCode] : [];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="audit-details-title" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-xl bg-white shadow-xl sm:rounded-xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
          <div>
            <h2 id="audit-details-title" className="text-lg font-semibold text-slate-950">{titleFromCode(event.action)}</h2>
            <p className="mt-1 text-sm text-slate-600"><time dateTime={event.occurredAt}>{formatDateTime(event.occurredAt)}</time></p>
          </div>
          <button type="button" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500" onClick={onClose} aria-label="Close audit details"><X aria-hidden="true" className="size-5" /></button>
        </header>
        <div className="space-y-6 p-5">
          <section>
            <h3 className="font-semibold text-slate-950">Event details</h3>
            <dl className="mt-3 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <Detail label="Action" value={titleFromCode(event.action)} />
              <Detail label="Intake channel" value={event.intakeChannel ? <StatusBadge value={event.intakeChannel} /> : "Not recorded"} />
              <Detail label="Target type" value={event.targetType} />
              <Detail label="Target ID" value={event.targetId} mono />
              <Detail label="Context" value={event.contextType ? `${event.contextType}${event.contextId ? ` · ${event.contextId}` : ""}` : "Not recorded"} mono={Boolean(event.contextId)} />
              <Detail label="Subject person ID" value={event.subjectPersonId ?? "Not recorded"} mono={Boolean(event.subjectPersonId)} />
              <Detail label="Actor account ID" value={event.actorAccountId ?? "System"} mono={Boolean(event.actorAccountId)} />
              <Detail label="Actor person ID" value={event.actorPersonId ?? "Not recorded"} mono={Boolean(event.actorPersonId)} />
              <Detail label="Official assignment ID" value={event.officialAssignmentId ?? "Not recorded"} mono={Boolean(event.officialAssignmentId)} />
              <Detail label="Authorization permission" value={event.authorizationPermissionCode ?? "Not applicable"} />
              <Detail label="Authorization scope" value={event.authorizationScopeType ? `${titleFromCode(event.authorizationScopeType)}: ${event.authorizationScopeValue ?? "—"}` : "Not applicable"} />
            </dl>
          </section>
          {(event.officialAssignmentIds.length || positions.length || event.actingRoleCodes.length) ? <section className="border-t border-slate-200 pt-5"><h3 className="font-semibold text-slate-950">Authority snapshot</h3><div className="mt-3 flex flex-wrap gap-2">{event.officialAssignmentIds.map((assignmentId) => <Tag key={`assignment-${assignmentId}`} label={`Assignment: ${shortId(assignmentId)}`} />)}{positions.map((position) => <Tag key={`position-${position}`} label={`Position: ${position}`} />)}{event.actingRoleCodes.map((role) => <Tag key={`role-${role}`} label={`Role: ${role}`} highlighted />)}</div></section> : null}
          {event.reason ? <section className="border-t border-slate-200 pt-5"><h3 className="font-semibold text-slate-950">Reason</h3><p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700">{event.reason}</p></section> : null}
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value, mono = false }: { label: string; value: ReactNode; mono?: boolean }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className={`mt-1 break-words text-slate-800 ${mono ? "font-mono text-xs" : ""}`}>{value}</dd></div>;
}

function Tag({ label, highlighted = false }: { label: string; highlighted?: boolean }) {
  return <span className={`rounded-md border px-2 py-1 text-xs ${highlighted ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-700"}`}>{label}</span>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label><span className={labelClassName}>{label}</span>{children}</label>;
}

function optional(value: FormDataEntryValue | null): string | undefined {
  const result = String(value ?? "").trim();
  return result || undefined;
}
