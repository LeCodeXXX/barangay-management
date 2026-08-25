"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Copy, Eye, Plus, Search, X } from "lucide-react";
import { PermissionGate, PERMISSIONS } from "@/features/auth";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { PaginatedResponse, PersonSummary } from "../types";
import { formatDate, personDisplayName } from "../utils";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  StatusBadge,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";

export function PeopleDirectory({ initialQuery, initialPage }: { initialQuery: string; initialPage: number }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [data, setData] = useState<PaginatedResponse<PersonSummary> | null>(null);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await peopleApi.searchPeople(initialQuery, initialPage));
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setLoading(false);
    }
  }, [initialPage, initialQuery]);

  useEffect(() => { void load(); }, [load]);

  function navigate(nextQuery: string, nextPage: number) {
    const params = new URLSearchParams();
    if (nextQuery) params.set("query", nextQuery);
    if (nextPage > 1) params.set("page", String(nextPage));
    router.push(`/people${params.size ? `?${params}` : ""}`);
  }

  return (
    <div>
      <PageHeader
        title="People directory"
        description="Search resident and non-resident person records. Sensitive fields are shown only when your assigned authority permits them."
        actions={(
          <>
            <PermissionGate permission={PERMISSIONS.PEOPLE_MERGE}><Link href="/people/duplicates" className={secondaryButtonClass}><Copy aria-hidden="true" className="mr-2 size-4" />Review duplicates</Link></PermissionGate>
            <PermissionGate permission={PERMISSIONS.PEOPLE_CREATE}><Link href="/people/new" className={primaryButtonClass}><Plus aria-hidden="true" className="mr-2 size-4" />Add person</Link></PermissionGate>
          </>
        )}
      />

      <form
        className="mb-5 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          navigate(query.trim(), 1);
        }}
      >
        <label className="sr-only" htmlFor="people-search">Search people</label>
        <input
          id="people-search"
          className={`${inputClass} sm:max-w-xl`}
          value={query}
          maxLength={200}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name"
        />
        <button type="submit" className={primaryButtonClass}><Search aria-hidden="true" className="mr-2 size-4" />Search</button>
        {initialQuery ? (
          <button type="button" className={secondaryButtonClass} onClick={() => { setQuery(""); navigate("", 1); }}><X aria-hidden="true" className="mr-2 size-4" />Clear</button>
        ) : null}
      </form>

      {loading ? <LoadingState label="Loading people" /> : null}
      {error ? <ErrorState error={error} onRetry={() => void load()} /> : null}
      {!loading && !error && data?.items.length === 0 ? (
        <EmptyState
          title={initialQuery ? "No matching people" : "No people records yet"}
          description={initialQuery ? "Check the spelling or try a broader name search." : "Create the first person record to begin staff-assisted intake."}
          action={<PermissionGate permission={PERMISSIONS.PEOPLE_CREATE}><Link href="/people/new" className={primaryButtonClass}>Add person</Link></PermissionGate>}
        />
      ) : null}
      {!loading && !error && data?.items.length ? (
        <>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] gap-4 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600 md:grid">
              <span>Person</span><span>Residency</span><span>Updated</span><span className="sr-only">Open</span>
            </div>
            <ul className="divide-y divide-slate-200">
              {data.items.map((person) => (
                <li key={person.id}>
                  <Link href={`/people/${person.id}`} className="people-directory-row grid gap-3 px-4 py-4 hover:bg-slate-50 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-950">{personDisplayName(person)}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">Record {person.id}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={person.status} />
                      {person.residentProfile ? <StatusBadge status={`RESIDENT_${person.residentProfile.status}`} /> : <span className="text-sm text-slate-500">Non-resident</span>}
                    </div>
                    <p className="text-sm text-slate-600"><span className="md:hidden">Updated </span>{formatDate(person.updatedAt)}</p>
                    <span className="hidden items-center justify-end gap-1 text-sm font-semibold text-emerald-700 md:flex">View details <Eye aria-hidden="true" className="size-4" /></span>
                    <span aria-hidden className="hidden text-emerald-700 md:inline">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={(page) => navigate(initialQuery, page)} />
        </>
      ) : null}
    </div>
  );
}
