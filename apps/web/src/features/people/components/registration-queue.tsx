"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { PaginatedResponse, RegistrationListItem, RequestStatus } from "../types";
import { formatDateTime, humanize, personDisplayName } from "../utils";
import { EmptyState, ErrorState, LoadingState, Notice, PageHeader, Pagination, StatusBadge, inputClass, labelClass } from "./people-ui";

export function RegistrationQueue({ initialStatus, initialPage }: { initialStatus: RequestStatus | ""; initialPage: number }) {
  const router = useRouter();
  const [data, setData] = useState<PaginatedResponse<RegistrationListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await peopleApi.listRegistrations(initialStatus, initialPage)); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [initialPage, initialStatus]);
  useEffect(() => { void load(); }, [load]);
  function navigate(status: string, page = 1) {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (page > 1) params.set("page", String(page));
    router.push(`/people/registrations${params.size ? `?${params}` : ""}`);
  }
  return (
    <div>
      <PageHeader title="Resident registrations" description="Read-only queue of staff-assisted resident registration requests." backHref="/people" />
      <Notice kind="warning" title="Decision controls intentionally unavailable">The backend list response does not include the proposed address, household, or evidence details needed for a safe decision. Approval and rejection are not exposed here.</Notice>
      <label className="my-5 block max-w-xs"><span className={labelClass}>Status</span><select className={inputClass} value={initialStatus} onChange={(event) => navigate(event.target.value)}><option value="">All statuses</option>{["DRAFT", "SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"].map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</select></label>
      {loading ? <LoadingState label="Loading registrations" /> : null}
      {error ? <ErrorState error={error} onRetry={() => void load()} /> : null}
      {!loading && !error && data?.items.length === 0 ? <EmptyState title="No registrations" description="No registration requests match this status." /> : null}
      {!loading && !error && data?.items.length ? (
        <><div className="overflow-hidden rounded-lg border border-slate-200"><ul className="divide-y divide-slate-200">{data.items.map((item) => <li className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-center" key={item.id}><div><Link className="font-semibold text-emerald-800 hover:underline" href={`/people/${item.applicantPerson.id}`}>{personDisplayName(item.applicantPerson)}</Link><p className="mt-1 break-all text-xs text-slate-500">{item.id}</p></div><div><StatusBadge status={item.status} /><p className="mt-1 text-xs text-slate-500">{humanize(item.submissionChannel)}</p></div><p className="text-sm text-slate-600">{formatDateTime(item.submittedAt)}</p></li>)}</ul></div><Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={(page) => navigate(initialStatus, page)} /></>
      ) : null}
    </div>
  );
}
