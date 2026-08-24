"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { PaginatedResponse, PersonMergeRecord } from "../types";
import { formatDateTime, personDisplayName } from "../utils";
import {
  ActionPanel,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  Pagination,
  StatusBadge,
  dangerButtonClass,
  inputClass,
  labelClass,
} from "./people-ui";

type MergeStatus = "ACTIVE" | "REVERTED" | "";

export function MergeHistory() {
  const confirm = useConfirm();
  const [status, setStatus] = useState<MergeStatus>("ACTIVE");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedResponse<PersonMergeRecord> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await peopleApi.listMerges(status, page));
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => { void load(); }, [load]);

  async function revert(item: PersonMergeRecord, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!(await confirm(`Restore ${personDisplayName(item.sourcePerson)} as an active person record?`))) return;
    setBusyId(item.id);
    setError(null);
    setMessage("");
    try {
      await peopleApi.revertMerge(item.id, reason);
      setMessage("Merge reverted and the merged person record is active again.");
      await load();
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setBusyId("");
    }
  }

  function changeStatus(nextStatus: MergeStatus) {
    setStatus(nextStatus);
    setPage(1);
  }

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">Merge history</h2>
          <p className="mt-1 text-sm text-slate-600">Review past merges and restore the merged record only while it still matches that merge.</p>
        </div>
        <label className="w-full sm:max-w-48">
          <span className={labelClass}>Status</span>
          <select className={inputClass} value={status} onChange={(event) => changeStatus(event.target.value as MergeStatus)}>
            <option value="ACTIVE">Active merges</option>
            <option value="REVERTED">Reverted</option>
            <option value="">All</option>
          </select>
        </label>
      </div>
      {message ? <div className="mt-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mt-4"><ErrorState error={error} onRetry={() => void load()} compact /></div> : null}
      {loading ? <div className="mt-4"><LoadingState label="Loading merge history" /></div> : null}
      {!loading && !error && data?.items.length === 0 ? <div className="mt-4"><EmptyState title="No merge records" description="No person merges match this status." /></div> : null}
      {!loading && !error && data?.items.length ? (
        <ul className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
          {data.items.map((item) => (
            <li className="py-4" key={item.id}>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link className="font-semibold text-emerald-800 hover:underline" href={`/people/${item.sourcePerson.id}`}>{personDisplayName(item.sourcePerson)}</Link>
                    <span className="text-slate-400">→</span>
                    <Link className="font-semibold text-emerald-800 hover:underline" href={`/people/${item.targetPerson.id}`}>{personDisplayName(item.targetPerson)}</Link>
                    <StatusBadge status={item.revertedAt ? "REVERTED" : "ACTIVE"} />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{item.reason}</p>
                  <p className="mt-1 text-xs text-slate-500">Merged {formatDateTime(item.mergedAt)} by account {item.mergedByAccountId}</p>
                  {item.revertedAt ? <p className="mt-1 text-xs text-slate-500">Reverted {formatDateTime(item.revertedAt)} by account {item.revertedByAccountId}: {item.revertReason}</p> : null}
                </div>
                {!item.revertedAt ? (
                  <ActionPanel summary="Revert merge" danger>
                    <form className="min-w-64 space-y-3" onSubmit={(event) => void revert(item, event)}>
                      <label><span className={labelClass}>Reversion reason</span><textarea className={inputClass} name="reason" minLength={10} maxLength={1000} rows={3} required /></label>
                      <button className={dangerButtonClass} disabled={busyId === item.id}>{busyId === item.id ? "Reverting…" : "Restore merged record"}</button>
                    </form>
                  </ActionPanel>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} /> : null}
    </section>
  );
}
