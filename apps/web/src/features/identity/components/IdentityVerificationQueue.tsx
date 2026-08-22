"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  StatusBadge,
  inputClass,
  labelClass,
} from "@/features/people/components/people-ui";
import { formatDateTime, humanize, personDisplayName } from "@/features/people/utils";
import { getIdentityError, identityApi, type IdentityApiError } from "../api";
import type { IdentityPage, IdentityVerificationStatus, IdentityVerificationSummary } from "../types";

const statuses: IdentityVerificationStatus[] = ["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED", "EXPIRED"];

export function IdentityVerificationQueue({ initialStatus, initialPage }: {
  initialStatus: IdentityVerificationStatus | "";
  initialPage: number;
}) {
  const router = useRouter();
  const [data, setData] = useState<IdentityPage<IdentityVerificationSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<IdentityApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await identityApi.list({ status: initialStatus || undefined, page: initialPage }));
    } catch (failure) {
      setError(getIdentityError(failure));
    } finally {
      setLoading(false);
    }
  }, [initialPage, initialStatus]);

  useEffect(() => { void load(); }, [load]);

  function navigate(status: string, page = 1) {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (page > 1) params.set("page", String(page));
    router.push(`/identity/verifications${params.size ? `?${params}` : ""}`);
  }

  return (
    <div>
      <PageHeader title="Identity verification" description="Review staff identity cases and their safe evidence metadata before making a decision." />
      <label className="mb-5 block max-w-xs"><span className={labelClass}>Status</span><select className={inputClass} value={initialStatus} onChange={(event) => navigate(event.target.value)}><option value="">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</select></label>
      {loading ? <LoadingState label="Loading identity cases" /> : null}
      {error ? <ErrorState error={error} onRetry={() => void load()} /> : null}
      {!loading && !error && data?.items.length === 0 ? <EmptyState title="No identity cases" description="No verification cases match this status." /> : null}
      {!loading && !error && data?.items.length ? (
        <>
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <ul className="divide-y divide-slate-200">
              {data.items.map((item) => (
                <li className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-center" key={item.id}>
                  <div><Link className="font-semibold text-emerald-800 hover:underline" href={`/identity/verifications/${item.id}`}>{personDisplayName(item.person)}</Link><p className="mt-1 text-xs text-slate-500">{humanize(item.purpose)} · {item.verificationMethod}</p></div>
                  <div><StatusBadge status={item.status} /><p className="mt-1 text-xs text-slate-500">{item._count.evidence} evidence record(s)</p></div>
                  <p className="text-sm text-slate-600">{formatDateTime(item.submittedAt)}</p>
                </li>
              ))}
            </ul>
          </div>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={(page) => navigate(initialStatus, page)} />
        </>
      ) : null}
    </div>
  );
}
