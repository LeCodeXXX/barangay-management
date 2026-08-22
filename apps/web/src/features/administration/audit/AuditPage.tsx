"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import { formatDateTime, shortId, titleFromCode } from "../format";
import type { AuditEvent, PaginatedResponse } from "../types";
import { EmptyState, ErrorMessage, LoadingState, PageHeading, Pagination, Panel, StatusBadge, inputClassName, labelClassName, primaryButtonClassName, secondaryButtonClassName } from "../ui";

export interface AuditFilters { targetType?: string; targetId?: string; subjectPersonId?: string }

export function AuditPage({ initialFilters = {}, initialPage = 1 }: { initialFilters?: AuditFilters; initialPage?: number }) {
  const [filters, setFilters] = useState<AuditFilters>(initialFilters);
  const [page, setPage] = useState(initialPage);
  const [data, setData] = useState<PaginatedResponse<AuditEvent> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await administrationApi.listAuditEvents({ ...filters, page })); }
    catch (caughtError) { setError(caughtError); }
    finally { setLoading(false); }
  }, [filters, page]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    setFilters({ targetType: optional(form.get("targetType")), targetId: optional(form.get("targetId")), subjectPersonId: optional(form.get("subjectPersonId")) }); setPage(1);
  }

  return <div className="space-y-6"><PageHeading title="Audit log" description="Review immutable security and workflow events with the authority snapshot recorded when each action occurred." />
    <Panel className="p-4 sm:p-5"><form key={JSON.stringify(filters)} className="grid gap-4 md:grid-cols-3" onSubmit={applyFilters}><Field label="Target type"><input name="targetType" className={inputClassName} maxLength={100} placeholder="OfficialAssignment" defaultValue={filters.targetType} /></Field><Field label="Target ID"><input name="targetId" className={inputClassName} maxLength={100} placeholder="UUID or record identifier" defaultValue={filters.targetId} /></Field><Field label="Subject person ID"><input name="subjectPersonId" className={inputClassName} type="text" pattern="[0-9a-fA-F-]{36}" placeholder="Person UUID" defaultValue={filters.subjectPersonId} /></Field><div className="flex flex-wrap gap-2 md:col-span-3"><button type="submit" className={primaryButtonClassName}>Apply filters</button><button type="button" className={secondaryButtonClassName} onClick={() => { setFilters({}); setPage(1); }}>Clear</button></div></form></Panel>
    {error ? <ErrorMessage error={error} /> : null}<Panel className="overflow-hidden">{loading ? <LoadingState label="Loading audit events…" /> : null}{!loading && data?.items.length === 0 ? <EmptyState title="No audit events found" description="No events match the selected target or subject filters." /> : null}{!loading && data?.items.length ? <div className="divide-y divide-slate-200">{data.items.map((event) => <AuditRecord key={event.id} event={event} />)}</div> : null}{data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} /> : null}</Panel>
  </div>;
}

function AuditRecord({ event }: { event: AuditEvent }) {
  const positions = event.actingPositionCodes.length ? event.actingPositionCodes : event.actingPositionCode ? [event.actingPositionCode] : [];
  return <article className="p-4 sm:p-5"><div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-950">{titleFromCode(event.action)}</h2>{event.intakeChannel ? <StatusBadge value={event.intakeChannel} /> : null}</div><p className="mt-1 text-sm text-slate-600">{event.targetType} · <span className="font-mono text-xs" title={event.targetId}>{shortId(event.targetId)}</span></p></div><time className="shrink-0 text-sm text-slate-500" dateTime={event.occurredAt}>{formatDateTime(event.occurredAt)}</time></div>
    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4"><Detail label="Actor account" value={event.actorAccountId ? shortId(event.actorAccountId) : "System"} /><Detail label="Subject person" value={event.subjectPersonId ? shortId(event.subjectPersonId) : "Not recorded"} /><Detail label="Permission checked" value={event.authorizationPermissionCode ?? "Not applicable"} /><Detail label="Scope" value={event.authorizationScopeType ? `${titleFromCode(event.authorizationScopeType)}: ${event.authorizationScopeValue ?? "—"}` : "Not applicable"} /></dl>
    {(event.actingRoleCodes.length || positions.length) ? <div className="mt-3 flex flex-wrap gap-2">{positions.map((position) => <span key={`position-${position}`} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700">Position: {position}</span>)}{event.actingRoleCodes.map((role) => <span key={`role-${role}`} className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs text-emerald-800">Role: {role}</span>)}</div> : null}
    {event.reason ? <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700"><span className="font-medium">Reason:</span> {event.reason}</p> : null}
    {(event.contextType || event.contextId) ? <p className="mt-2 text-xs text-slate-500">Context: {event.contextType ?? "Record"} {event.contextId ? shortId(event.contextId) : ""}</p> : null}
  </article>;
}
function Detail({ label, value }: { label: string; value: string }) { return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-slate-800">{value}</dd></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label><span className={labelClassName}>{label}</span>{children}</label>; }
function optional(value: FormDataEntryValue | null): string | undefined { const result = String(value ?? "").trim(); return result || undefined; }
