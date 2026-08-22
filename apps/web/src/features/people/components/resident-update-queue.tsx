"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { PaginatedResponse, ResidentUpdateListItem } from "../types";
import { formatDateTime, humanize, personDisplayName } from "../utils";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination, StatusBadge, inputClass, labelClass } from "./people-ui";

export function ResidentUpdateQueue({ initialStatus, initialPersonId, initialPage }: { initialStatus: string; initialPersonId: string; initialPage: number }) {
  const router = useRouter();
  const [personId, setPersonId] = useState(initialPersonId);
  const [data, setData] = useState<PaginatedResponse<ResidentUpdateListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await peopleApi.listResidentUpdates(initialStatus, initialPersonId, initialPage)); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [initialPage, initialPersonId, initialStatus]);
  useEffect(() => { void load(); }, [load]);
  function navigate(status = initialStatus, nextPersonId = initialPersonId, page = 1) {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (nextPersonId) params.set("personId", nextPersonId);
    if (page > 1) params.set("page", String(page));
    router.push(`/people/resident-updates${params.size ? `?${params}` : ""}`);
  }
  return (
    <div>
      <PageHeader title="Resident update requests" description="Review structured corrections with submitter-reviewer separation and stale-record protection." backHref="/people" />
      <div className="mb-5 grid gap-4 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)_auto] sm:items-end">
        <label><span className={labelClass}>Status</span><select className={inputClass} value={initialStatus} onChange={(event) => navigate(event.target.value, initialPersonId)}><option value="">All statuses</option>{["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"].map((status) => <option value={status} key={status}>{humanize(status)}</option>)}</select></label>
        <label><span className={labelClass}>Person ID (optional)</span><input className={inputClass} value={personId} onChange={(event) => setPersonId(event.target.value)} placeholder="Exact UUID" /></label>
        <button className="min-h-10 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white" type="button" onClick={() => navigate(initialStatus, personId.trim())}>Apply</button>
      </div>
      {loading ? <LoadingState label="Loading resident update requests" /> : null}
      {error ? <ErrorState error={error} onRetry={() => void load()} /> : null}
      {!loading && !error && data?.items.length === 0 ? <EmptyState title="No update requests" description="No resident corrections match the current filters." /> : null}
      {!loading && !error && data?.items.length ? (
        <><div className="overflow-hidden rounded-lg border border-slate-200"><ul className="divide-y divide-slate-200">{data.items.map((item) => <li key={item.id}><Link href={`/people/resident-updates/${item.id}`} className="grid gap-3 px-4 py-4 hover:bg-slate-50 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-center"><div><p className="font-semibold text-slate-950">{personDisplayName(item.person)}</p><p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.reason}</p></div><div><StatusBadge status={item.status} /><p className="mt-1 text-xs text-slate-500">{humanize(item.submissionChannel)}</p></div><p className="text-sm text-slate-600">{formatDateTime(item.submittedAt)}</p></Link></li>)}</ul></div><Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={(page) => navigate(initialStatus, initialPersonId, page)} /></>
      ) : null}
    </div>
  );
}

