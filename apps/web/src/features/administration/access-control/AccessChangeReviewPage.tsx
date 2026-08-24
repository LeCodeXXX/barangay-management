"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ui";
import { administrationApi } from "../api";
import { formatDateTime, titleFromCode } from "../format";
import type { AccessChangeReview } from "../types";
import {
  ErrorMessage,
  LoadingState,
  PageHeading,
  Panel,
  ReasonDialog,
  type ReasonAction,
  StatusBadge,
  SuccessMessage,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "../ui";

export function AccessChangeReviewPage({ requestId }: { requestId: string }) {
  const confirm = useConfirm();
  const [review, setReview] = useState<AccessChangeReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [reasonAction, setReasonAction] = useState<ReasonAction | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setReview(await administrationApi.getChangeRequestReview(requestId)); }
    catch (failure) { setError(failure); }
    finally { setLoading(false); }
  }, [requestId]);

  useEffect(() => { void load(); }, [load]);

  async function approve() {
    if (!(await confirm("Approve and apply this access-control change? The backend will revalidate the current authority state."))) return;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await administrationApi.approveChangeRequest(requestId);
      setNotice("Access-control change approved and applied.");
      await load();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  function reject() {
    setReasonAction({
      title: "Reject access-control change",
      description: "The request will close without changing authority. The review reason is recorded in the audit history.",
      confirmLabel: "Reject request",
      destructive: true,
      onConfirm: async (reason) => {
        await administrationApi.reviewChangeRequest(requestId, "reject", reason);
        setNotice("Access-control change rejected.");
        await load();
      },
    });
  }

  if (loading) return <LoadingState label="Loading access-change review…" />;
  if (!review) return <div className="space-y-4"><Link className={secondaryButtonClassName} href="/access-control/change-requests">Back to requests</Link>{error ? <ErrorMessage error={error} /> : null}</div>;

  return (
    <div className="space-y-6">
      <Link className="text-sm font-medium text-emerald-700 hover:underline" href="/access-control/change-requests">← Back to access-change requests</Link>
      <PageHeading title={titleFromCode(review.type)} description="Compare the current authority with the requested result before making an independent decision." action={<StatusBadge value={review.status} />} />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
      {error ? <ErrorMessage error={error} /> : null}
      {review.warnings.map((warning) => <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" key={warning}>{warning}</div>)}
      {review.reviewerIsRequester ? <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">You requested this change, so a different authorized reviewer must approve or reject it.</div> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <Panel className="overflow-hidden">
          <div className="border-b border-slate-200 p-4 sm:p-5"><h2 className="text-lg font-semibold text-slate-950">Authority comparison</h2><p className="mt-1 text-sm text-slate-600">Target: {review.target.label}</p></div>
          {review.changes.length === 0 ? <p className="p-5 text-sm text-slate-600">The request produces no visible authority difference.</p> : (
            <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600"><tr><th className="px-4 py-3">Authority item</th><th className="px-4 py-3">Current</th><th className="px-4 py-3">Requested</th></tr></thead><tbody className="divide-y divide-slate-200">{review.changes.map((change) => <tr key={change.key}><th className="px-4 py-3 align-top font-medium text-slate-900">{change.label}{change.detail ? <span className="mt-1 block max-w-md text-xs font-normal leading-5 text-slate-500">{change.detail}</span> : null}</th><td className="px-4 py-3 align-top text-slate-600"><ReviewValue value={change.currentValue} /></td><td className="px-4 py-3 align-top font-medium text-slate-900"><ReviewValue value={change.proposedValue} /></td></tr>)}</tbody></table></div>
          )}
        </Panel>
        <Panel className="p-4 sm:p-5">
          <h2 className="font-semibold text-slate-950">Request details</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <Detail label="Requested by" value={review.requester.person?.name ?? review.requester.id} />
            <Detail label="Requested" value={formatDateTime(review.requestedAt)} />
            <Detail label="Recorded reason" value={review.reason} />
            <Detail label="Reviewed by" value={review.reviewer?.person?.name ?? review.reviewer?.id} />
            <Detail label="Reviewed" value={formatDateTime(review.reviewedAt)} />
            <Detail label="Review reason" value={review.reviewReason} />
          </dl>
          {review.status === "PENDING" && !review.reviewerIsRequester ? <div className="mt-5 flex flex-col gap-2"><button className={primaryButtonClassName} disabled={!review.canApprove || busy} onClick={() => void approve()}>{busy ? "Applying…" : "Approve and apply"}</button><button className={secondaryButtonClassName} disabled={!review.canReject || busy} onClick={reject}>Reject request</button></div> : null}
        </Panel>
      </div>
      <ReasonDialog action={reasonAction} onClose={() => setReasonAction(null)} />
    </div>
  );
}

function ReviewValue({ value }: { value: string | string[] | null }) {
  if (value === null || value.length === 0) return <span className="text-slate-400">None</span>;
  if (Array.isArray(value)) return <ul className="space-y-1">{value.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>;
  return <span>{/^[A-Z][A-Z0-9_]*$/.test(value) ? titleFromCode(value) : value}</span>;
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-slate-800">{value || "Not recorded"}</dd></div>;
}
