"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import { formatDateTime, shortId, titleFromCode } from "../format";
import type { AccessChangeRequest, AccessChangeStatus, PaginatedResponse } from "../types";
import {
  EmptyState,
  ErrorMessage,
  LoadingState,
  PageHeading,
  Pagination,
  Panel,
  ReasonDialog,
  type ReasonAction,
  StatusBadge,
  SuccessMessage,
  inputClassName,
  labelClassName,
  secondaryButtonClassName,
} from "../ui";

const statuses: AccessChangeStatus[] = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"];

export function ChangeRequestsPage() {
  const [status, setStatus] = useState<AccessChangeStatus | undefined>("PENDING");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedResponse<AccessChangeRequest> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reasonAction, setReasonAction] = useState<ReasonAction | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await administrationApi.listChangeRequests(status, page)); }
    catch (caughtError) { setError(caughtError); }
    finally { setLoading(false); }
  }, [page, status]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function cancel(request: AccessChangeRequest) {
    setReasonAction({
      title: "Cancel my access request",
      description: "Only the account that requested this change may cancel it.",
      confirmLabel: "Cancel request",
      destructive: true,
      onConfirm: async (reason) => { await administrationApi.reviewChangeRequest(request.id, "cancel", reason); setNotice("The request was cancelled."); await load(); },
    });
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Access-change requests" description="Inspect queued role, permission, scope, and override changes, and cancel requests you submitted." />
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        Approval and rejection are intentionally unavailable here. The current API returns raw identifiers without the resolved current and proposed authority needed for a safe decision.
      </div>
      <Panel className="p-4">
        <label htmlFor="change-status" className={labelClassName}>Request status</label>
        <select id="change-status" className={`${inputClassName} max-w-sm`} value={status ?? ""} onChange={(event) => { setStatus(event.target.value as AccessChangeStatus || undefined); setPage(1); }}><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{titleFromCode(item)}</option>)}</select>
      </Panel>
      <CancelRequestById onCancelled={(requestId) => {
        setNotice(`Request ${requestId} was cancelled.`);
        if (!error) void load();
      }} />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
      {error ? <ErrorMessage error={error} /> : null}
      <Panel className="overflow-hidden">
        {loading ? <LoadingState label="Loading access-change requests…" /> : null}
        {!loading && data?.items.length === 0 ? <EmptyState title="No requests found" description="There are no access-control changes in the selected status." /> : null}
        {!loading && data?.items.length ? <div className="divide-y divide-slate-200">{data.items.map((request) => (
          <article key={request.id} className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-950">{titleFromCode(request.type)}</h2><StatusBadge value={request.status} /></div><p className="mt-1 text-sm text-slate-600">Requested {formatDateTime(request.requestedAt)}</p><p className="mt-1 font-mono text-xs text-slate-500">Request {shortId(request.id)} · Target {shortId(request.targetId)}</p></div>
              {request.status === "PENDING" ? <div className="flex flex-wrap gap-2"><button type="button" className={secondaryButtonClassName} onClick={() => cancel(request)}>Cancel my request</button></div> : null}
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Requested by</dt><dd className="mt-1 font-mono text-xs text-slate-700">{request.requestedByAccountId}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Review</dt><dd className="mt-1 text-slate-700">{request.reviewedAt ? `${formatDateTime(request.reviewedAt)}${request.reviewedByAccountId ? ` by ${shortId(request.reviewedByAccountId)}` : ""}` : "Awaiting independent review"}</dd></div></dl>
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recorded reason</p><p className="mt-1 text-sm leading-6 text-slate-700">{request.reason}</p></div>
            <details className="mt-3 rounded-lg border border-slate-200"><summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700">Review requested values</summary><pre className="max-h-72 overflow-auto border-t border-slate-200 bg-slate-950 p-3 text-xs leading-5 text-slate-100">{safeJson(request.payload)}</pre></details>
            {request.reviewReason ? <p className="mt-3 text-sm text-slate-600"><span className="font-medium text-slate-800">Review reason:</span> {request.reviewReason}</p> : null}
          </article>
        ))}</div> : null}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} /> : null}
      </Panel>
      <ReasonDialog action={reasonAction} onClose={() => setReasonAction(null)} />
    </div>
  );
}

function CancelRequestById({ onCancelled }: { onCancelled: (requestId: string) => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    const requestId = String(values.get("requestId") ?? "").trim();
    const reason = String(values.get("reason") ?? "").trim();
    if (!window.confirm(`Cancel access-change request ${requestId}? Only its requester can do this.`)) return;
    setSubmitting(true);
    setError(null);
    try {
      await administrationApi.reviewChangeRequest(requestId, "cancel", reason);
      formElement.reset();
      onCancelled(requestId);
    } catch (caughtError) {
      setError(caughtError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Panel className="p-4 sm:p-5">
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-slate-800">Cancel my request by receipt ID</summary>
        <p className="mt-2 text-sm leading-6 text-slate-600">Use the full request ID shown after submission. This remains available even when your role cannot list the reviewer queue.</p>
        <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={submit}>
          <label><span className={labelClassName}>Request ID</span><input className={inputClassName} name="requestId" pattern="[0-9a-fA-F-]{36}" required /></label>
          <label><span className={labelClassName}>Cancellation reason</span><input className={inputClassName} name="reason" minLength={5} maxLength={1000} required /></label>
          {error ? <div className="md:col-span-2"><ErrorMessage error={error} /></div> : null}
          <div className="md:col-span-2"><button className={secondaryButtonClassName} disabled={submitting}>{submitting ? "Cancelling..." : "Cancel my request"}</button></div>
        </form>
      </details>
    </Panel>
  );
}

function safeJson(value: unknown): string {
  try { return JSON.stringify(value, null, 2); } catch { return "Requested values could not be displayed."; }
}
