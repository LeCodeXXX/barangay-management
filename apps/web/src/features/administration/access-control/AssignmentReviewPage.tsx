"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ui";
import { administrationApi } from "../api";
import { formatDate, formatDateTime, personName, shortId, titleFromCode } from "../format";
import type { AssignmentPermissionOverride, OfficialAssignmentReview } from "../types";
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

export function AssignmentReviewPage({ assignmentId }: { assignmentId: string }) {
  const confirm = useConfirm();
  const [assignment, setAssignment] = useState<OfficialAssignmentReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [reasonAction, setReasonAction] = useState<ReasonAction | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setAssignment(await administrationApi.getAssignment(assignmentId)); }
    catch (failure) { setError(failure); }
    finally { setLoading(false); }
  }, [assignmentId]);

  useEffect(() => { void load(); }, [load]);

  async function approve() {
    if (!(await confirm("Approve this official assignment and activate its scoped roles?"))) return;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await administrationApi.assignmentAction(assignmentId, "approve");
      setNotice("Official assignment approved and activated.");
      await load();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  function requestOverrideRevocation(override: AssignmentPermissionOverride) {
    setReasonAction({
      title: "Request override revocation",
      description: `${override.permission.code} remains active until a different authorized reviewer approves this request.`,
      confirmLabel: "Submit revocation request",
      destructive: true,
      onConfirm: async (reason) => {
        const receipt = await administrationApi.requestPermissionOverrideRevocation(override.id, reason);
        setNotice(`Override revocation requested. Request ID: ${receipt.id}.`);
      },
    });
  }

  if (loading) return <LoadingState label="Loading assignment review…" />;
  if (!assignment) return <div className="space-y-4"><Link className={secondaryButtonClassName} href="/access-control/assignments">Back to assignments</Link>{error ? <ErrorMessage error={error} /> : null}</div>;

  return (
    <div className="space-y-6">
      <Link className="text-sm font-medium text-emerald-700 hover:underline" href="/access-control/assignments">← Back to assignments</Link>
      <PageHeading title="Official assignment review" description="Confirm the authority source, recipient readiness, roles, dates, and scopes before activation." action={<StatusBadge value={assignment.status} />} />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
      {error ? <ErrorMessage error={error} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <Panel className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-slate-950">Assignment record</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <Detail label="Official" value={personName(assignment.person)} />
            <Detail label="Position" value={`${assignment.position.name} (${assignment.position.code})`} />
            <Detail label="Account" value={assignment.account.id} mono />
            <Detail label="Account state" value={`${titleFromCode(assignment.account.status)} · identity ${titleFromCode(assignment.account.identityStatus)} · MFA ${titleFromCode(assignment.account.mfaStatus)}`} />
            <Detail label="Assignment dates" value={`${formatDate(assignment.startAt)} to ${formatDate(assignment.endAt)}`} />
            <Detail label="Source of authority" value={assignment.sourceOfAuthority} />
            <Detail label="Created" value={`${formatDateTime(assignment.createdAt)} by ${shortId(assignment.createdByAccountId)}`} />
            <Detail label="Approved" value={assignment.approvedAt ? `${formatDateTime(assignment.approvedAt)} by ${shortId(assignment.approvedByAccountId ?? "")}` : null} />
            <div className="sm:col-span-2"><Detail label="Notes" value={assignment.notes} /></div>
          </dl>
        </Panel>
        <Panel className="p-4 sm:p-5">
          <h2 className="font-semibold text-slate-950">Approval readiness</h2>
          <ul className="mt-3 space-y-2 text-sm">{assignment.review.checks.map((check) => <li className="flex items-start gap-2" key={check.code}><span className={check.passed ? "text-emerald-700" : "text-red-700"} aria-hidden="true">{check.passed ? "✓" : "✕"}</span><span className={check.passed ? "text-slate-700" : "font-medium text-red-800"}>{check.label}</span></li>)}</ul>
          {!assignment.review.temporaryPasswordChanged ? <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">The recipient still has a temporary password. It should be changed before normal operations.</p> : null}
          {assignment.status === "PENDING" ? <button className={`${primaryButtonClassName} mt-4 w-full`} disabled={!assignment.review.canApprove || busy} onClick={() => void approve()}>{busy ? "Approving…" : "Approve assignment"}</button> : null}
        </Panel>
      </div>

      <Panel className="p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-slate-950">Scoped roles</h2>
        <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">{assignment.roles.map((grant) => <article className="py-4" key={grant.id}><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900">{grant.role.name} ({grant.role.code})</p><StatusBadge value={grant.status} />{grant.role.requiresMfa ? <span className="text-xs font-medium text-slate-500">MFA required</span> : null}</div><p className="mt-1 text-sm text-slate-600">{formatDate(grant.startsAt)} to {formatDate(grant.endsAt)}</p><ul className="mt-2 flex flex-wrap gap-2">{grant.scopes.map((scope, index) => <li className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700" key={`${scope.scopeType}-${scope.scopeValue}-${index}`}>{titleFromCode(scope.scopeType)}: {scope.scopeValue}</li>)}</ul></article>)}</div>
      </Panel>

      <Panel className="p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-slate-950">Active permission overrides</h2>
        <p className="mt-1 text-sm text-slate-600">Overrides are explicit exceptions. Revocation also requires independent approval.</p>
        {assignment.overrides.length === 0 ? <p className="mt-4 text-sm text-slate-600">No active permission overrides.</p> : <ul className="mt-4 divide-y divide-slate-200 border-y border-slate-200">{assignment.overrides.map((override) => <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between" key={override.id}><div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900">{override.permission.code}</p><StatusBadge value={override.effect} /><StatusBadge value={override.permission.riskLevel} /></div><p className="mt-1 text-sm text-slate-600">{titleFromCode(override.scopeType)}: {override.scopeValue} · {formatDate(override.startsAt)} to {formatDate(override.endsAt)}</p><p className="mt-1 text-sm text-slate-600">{override.reason}</p></div>{assignment.status === "ACTIVE" ? <button className={secondaryButtonClassName} onClick={() => requestOverrideRevocation(override)}>Request revoke</button> : null}</li>)}</ul>}
      </Panel>
      <ReasonDialog action={reasonAction} onClose={() => setReasonAction(null)} />
    </div>
  );
}

function Detail({ label, value, mono = false }: { label: string; value?: string | null; mono?: boolean }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className={`mt-1 break-words text-slate-800 ${mono ? "font-mono text-xs" : ""}`}>{value || "Not recorded"}</dd></div>;
}
