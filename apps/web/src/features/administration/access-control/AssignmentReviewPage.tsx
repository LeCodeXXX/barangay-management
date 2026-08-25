"use client";

import Link from "next/link";
import { ArrowLeft, Ban, CalendarX, CircleCheck, CirclePause, CircleX, FilePenLine, GitCompareArrows, KeyRound, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useConfirm } from "@/components/ui";
import { PERMISSIONS, usePermissions } from "@/features/auth";
import { administrationApi } from "../api";
import { formatDate, formatDateTime, personName, shortId, titleFromCode } from "../format";
import type { AssignmentPermissionOverride, AssignmentRole, OfficialAssignmentReview, PendingChangeReceipt, Permission, Role, RoleDifferences } from "../types";
import {
  ErrorMessage,
  LoadingState,
  PageHeading,
  Panel,
  ReasonDialog,
  type ReasonAction,
  StatusBadge,
  SuccessMessage,
  dangerButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "../ui";
import { PermissionOverrideDialog, RoleGrantDialog, ScopeReplacementDialog } from "./AssignmentForms";

interface ReferenceData {
  roles: Role[];
  permissions: Permission[];
}

type AssignmentAction = "suspend" | "resume" | "end" | "revoke";
type RoleAction = "suspend" | "restore" | "revoke";

export function AssignmentReviewPage({ assignmentId }: { assignmentId: string }) {
  const confirm = useConfirm();
  const permissions = usePermissions();
  const canApprove = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_APPROVE_ASSIGNMENT);
  const canManageRoles = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_MANAGE_ASSIGNMENT_ROLES);
  const canManageOverrides = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_MANAGE_OVERRIDES);
  const canLoadRoleReferences = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES);
  const canRequestRole = canManageRoles && canLoadRoleReferences;
  const canRequestOverride = canManageOverrides && canLoadRoleReferences;
  const canSuspend = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_SUSPEND_ASSIGNMENT);
  const canResume = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_RESUME_ASSIGNMENT);
  const canEndAssignment = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_END_ASSIGNMENT);
  const canRevokeAssignment = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_REVOKE_ASSIGNMENT);
  const [assignment, setAssignment] = useState<OfficialAssignmentReview | null>(null);
  const [references, setReferences] = useState<ReferenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [referenceError, setReferenceError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [reasonAction, setReasonAction] = useState<ReasonAction | null>(null);
  const [grantTarget, setGrantTarget] = useState<OfficialAssignmentReview | null>(null);
  const [scopeTarget, setScopeTarget] = useState<AssignmentRole | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<OfficialAssignmentReview | null>(null);
  const [differences, setDifferences] = useState<RoleDifferences | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAssignment(await administrationApi.getAssignment(assignmentId));
    } catch (failure) {
      setError(failure);
    } finally {
      setLoading(false);
    }
  }, [assignmentId]);

  const loadReferences = useCallback(async () => {
    setReferenceError(null);
    try {
      const [roles, permissions] = await Promise.all([administrationApi.listRoles(), administrationApi.listPermissions()]);
      setReferences({ roles, permissions });
    } catch (failure) {
      setReferenceError(failure);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (canRequestRole || canRequestOverride) void loadReferences();
  }, [canRequestOverride, canRequestRole, loadReferences]);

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

  function assignmentReasonAction(action: AssignmentAction) {
    setReasonAction({
      title: `${titleFromCode(action)} assignment`,
      description: assignmentActionDescription(action),
      confirmLabel: `${titleFromCode(action)} assignment`,
      destructive: action !== "resume",
      onConfirm: async (reason) => {
        await administrationApi.assignmentAction(assignmentId, action, reason);
        setNotice(`Assignment ${assignmentActionPastTense(action)}.`);
        await load();
      },
    });
  }

  function roleReasonAction(grant: AssignmentRole, action: RoleAction) {
    setReasonAction({
      title: `${titleFromCode(action)} role grant`,
      description: action === "suspend" ? "Suspension reduces authority immediately." : "This change remains pending until a different authorized reviewer approves it.",
      confirmLabel: action === "suspend" ? "Suspend immediately" : "Submit for approval",
      destructive: action !== "restore",
      onConfirm: async (reason) => {
        let receipt: PendingChangeReceipt | undefined;
        if (action === "suspend") await administrationApi.suspendAssignmentRole(grant.id, reason);
        else if (action === "restore") receipt = await administrationApi.requestAssignmentRoleRestoration(grant.id, reason);
        else receipt = await administrationApi.requestAssignmentRoleRevocation(grant.id, reason);
        setNotice(action === "suspend" ? "The role grant was suspended immediately." : `The role ${action} request is pending separate approval. Request ID: ${receipt?.id}.`);
        await load();
      },
    });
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
        await load();
      },
    });
  }

  async function showDifferences() {
    try {
      setDifferences(await administrationApi.roleDifferences(assignmentId));
    } catch (failure) {
      setError(failure);
    }
  }

  if (loading) return <LoadingState label="Loading assignment review…" />;
  if (!assignment) return <div className="space-y-4"><Link className={secondaryButtonClassName} href="/access-control/assignments"><ArrowLeft aria-hidden="true" className="mr-2 size-4" />Back to assignments</Link>{error ? <ErrorMessage error={error} /> : null}</div>;

  const isActive = assignment.status === "ACTIVE";
  const canEnd = ["ACTIVE", "SUSPENDED"].includes(assignment.status);
  const canRevoke = ["PENDING", "ACTIVE", "SUSPENDED"].includes(assignment.status);
  const showAssignmentControls = isActive || (assignment.status === "PENDING" && canApprove);

  return (
    <div className="space-y-6">
      <Link className="inline-flex items-center text-sm font-medium text-emerald-700 hover:underline" href="/access-control/assignments"><ArrowLeft aria-hidden="true" className="mr-1 size-4" />Back to assignments</Link>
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
            <Detail label="Assignment starts" value={formatDateTime(assignment.startAt)} />
            <Detail label="Assignment ends" value={assignment.endAt ? formatDateTime(assignment.endAt) : "Open-ended"} />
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
        </Panel>
      </div>

      <Panel className="p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-slate-950">Scoped roles</h2>
        <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
          {assignment.roles.map((grant) => (
            <article className="py-4" key={grant.id}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-slate-900">{grant.role.name} ({grant.role.code})</p>
                <StatusBadge value={grant.status} />
              </div>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                <Detail label="Role starts" value={formatDateTime(grant.startsAt)} />
                <Detail label="Role ends" value={grant.endsAt ? formatDateTime(grant.endsAt) : "Open-ended"} />
                <Detail label="Role MFA" value={grant.role.requiresMfa ? "Required" : "Not required"} />
              </dl>
              <ul className="mt-3 flex flex-wrap gap-2">
                {grant.scopes.map((scope, index) => <li className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700" key={`${scope.scopeType}-${scope.scopeValue}-${index}`}>{titleFromCode(scope.scopeType)}: {scope.scopeValue}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </Panel>

      <Panel className="p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-slate-950">Active permission overrides</h2>
        <p className="mt-1 text-sm text-slate-600">Overrides are explicit exceptions. Revocation also requires independent approval.</p>
        {assignment.overrides.length === 0 ? <p className="mt-4 text-sm text-slate-600">No active permission overrides.</p> : <ul className="mt-4 divide-y divide-slate-200 border-y border-slate-200">{assignment.overrides.map((override) => <li className="py-4" key={override.id}><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900">{override.permission.code}</p><StatusBadge value={override.effect} /><StatusBadge value={override.permission.riskLevel} /></div><p className="mt-1 text-sm text-slate-600">{titleFromCode(override.scopeType)}: {override.scopeValue} · {formatDate(override.startsAt)} to {formatDate(override.endsAt)}</p><p className="mt-1 text-sm text-slate-600">{override.reason}</p></li>)}</ul>}
      </Panel>

      {showAssignmentControls ? <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <header className="border-b border-slate-200 px-4 py-4 sm:px-5"><h2 className="text-lg font-semibold text-slate-950">Assignment controls</h2><p className="mt-1 text-sm text-slate-600">Make routine assignment and role changes after reviewing the information above.</p></header>
        {assignment.status === "PENDING" && canApprove ? <ActionRow title="Approve assignment" description="Activation gives the official the scoped roles shown above."><button className={primaryButtonClassName} disabled={!assignment.review.canApprove || busy} onClick={() => void approve()}><CircleCheck aria-hidden="true" className="mr-2 size-4" />{busy ? "Approving…" : "Approve assignment"}</button></ActionRow> : null}
        {isActive ? <ActionRow title="Authority review" description="Compare defaults and use only the change controls available to you."><div className="flex flex-wrap gap-2"><button type="button" className={secondaryButtonClassName} onClick={() => void showDifferences()}><GitCompareArrows aria-hidden="true" className="mr-2 size-4" />Compare defaults</button>{canRequestRole ? <button type="button" className={secondaryButtonClassName} disabled={!references} onClick={() => setGrantTarget(assignment)}><Plus aria-hidden="true" className="mr-2 size-4" />Request role</button> : null}{canRequestOverride ? <button type="button" className={secondaryButtonClassName} disabled={!references} onClick={() => setOverrideTarget(assignment)}><KeyRound aria-hidden="true" className="mr-2 size-4" />Request override</button> : null}</div></ActionRow> : null}
        {isActive && canManageRoles && assignment.roles.length ? <ActionRow title="Role changes" description="Manage each role grant without changing the assignment itself."><div className="space-y-3">{assignment.roles.map((grant) => <div className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between" key={grant.id}><div><p className="font-medium text-slate-900">{grant.role.name}</p><p className="text-sm text-slate-600">{titleFromCode(grant.status)}</p></div><div className="flex flex-wrap gap-2">{grant.status === "ACTIVE" ? <><button type="button" className={secondaryButtonClassName} onClick={() => setScopeTarget(grant)}><FilePenLine aria-hidden="true" className="mr-2 size-4" />Replace scope</button><button type="button" className={secondaryButtonClassName} onClick={() => roleReasonAction(grant, "suspend")}><CirclePause aria-hidden="true" className="mr-2 size-4" />Suspend</button><button type="button" className={dangerButtonClassName} onClick={() => roleReasonAction(grant, "revoke")}><Ban aria-hidden="true" className="mr-2 size-4" />Request revoke</button></> : null}{grant.status === "SUSPENDED" ? <button type="button" className={secondaryButtonClassName} onClick={() => roleReasonAction(grant, "restore")}><RotateCcw aria-hidden="true" className="mr-2 size-4" />Request restore</button> : null}</div></div>)}</div></ActionRow> : null}
        {isActive && canManageOverrides && assignment.overrides.length ? <ActionRow title="Override changes" description="Revoke an exception through an independently reviewed request."><div className="flex flex-wrap gap-2">{assignment.overrides.map((override) => <button type="button" className={dangerButtonClassName} onClick={() => requestOverrideRevocation(override)} key={override.id}><Ban aria-hidden="true" className="mr-2 size-4" />Revoke {override.permission.code}</button>)}</div></ActionRow> : null}
        {(canRequestRole || canRequestOverride) && referenceError ? <div className="border-t border-slate-200 p-4 sm:p-5"><ErrorMessage error={referenceError} /></div> : null}
      </section> : null}

      {canSuspend || canResume || canEndAssignment || canRevokeAssignment ? <section className="overflow-hidden rounded-xl border border-red-200 bg-white">
        <header className="border-b border-red-200 bg-red-50/40 px-4 py-4 sm:px-5"><h2 className="text-lg font-semibold text-red-900">Assignment danger zone</h2><p className="mt-1 text-sm text-red-800">These lifecycle actions can remove authority, end the assignment, or permanently revoke it.</p></header>
        {assignment.status === "ACTIVE" && canSuspend ? <ActionRow title="Suspend assignment" description="Temporarily remove authority while preserving the assignment for possible restoration."><button type="button" className={dangerButtonClassName} onClick={() => assignmentReasonAction("suspend")}><CirclePause aria-hidden="true" className="mr-2 size-4" />Suspend assignment</button></ActionRow> : null}
        {assignment.status === "SUSPENDED" && canResume ? <ActionRow title="Resume assignment" description="The system will recheck account, identity, MFA, dates, and eligibility before restoring authority."><button type="button" className={secondaryButtonClassName} onClick={() => assignmentReasonAction("resume")}><RotateCcw aria-hidden="true" className="mr-2 size-4" />Resume assignment</button></ActionRow> : null}
        {canEnd && canEndAssignment ? <ActionRow title="End assignment normally" description="Use when the official's term or work has concluded without misconduct."><button type="button" className={dangerButtonClassName} onClick={() => assignmentReasonAction("end")}><CalendarX aria-hidden="true" className="mr-2 size-4" />End assignment</button></ActionRow> : null}
        {canRevoke && canRevokeAssignment ? <ActionRow title="Revoke assignment" description="Permanently end current authority and revoke active or suspended role grants."><button type="button" className={dangerButtonClassName} onClick={() => assignmentReasonAction("revoke")}><CircleX aria-hidden="true" className="mr-2 size-4" />Revoke assignment</button></ActionRow> : null}
      </section> : null}

      {differences ? <DifferencesDialog differences={differences} onClose={() => setDifferences(null)} /> : null}
      {canRequestRole && grantTarget && references ? <RoleGrantDialog assignment={grantTarget} roles={references.roles} onClose={() => setGrantTarget(null)} onRequested={(receipt) => { setGrantTarget(null); setNotice(`Role grant requested. Request ID: ${receipt.id}. It is pending separate approval.`); }} /> : null}
      {canManageRoles && scopeTarget ? <ScopeReplacementDialog grant={scopeTarget} onClose={() => setScopeTarget(null)} onRequested={(receipt) => { setScopeTarget(null); setNotice(`Scope replacement requested. Request ID: ${receipt.id}. It is pending separate approval.`); }} /> : null}
      {canRequestOverride && overrideTarget && references ? <PermissionOverrideDialog assignment={overrideTarget} permissions={references.permissions} onClose={() => setOverrideTarget(null)} onRequested={(receipt) => { setOverrideTarget(null); setNotice(`Permission override requested. Request ID: ${receipt.id}. It is pending separate approval.`); }} /> : null}
      <ReasonDialog action={reasonAction} onClose={() => setReasonAction(null)} />
    </div>
  );
}

function ActionRow({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="flex flex-col gap-3 border-b border-slate-200 p-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:px-5"><div><h3 className="font-medium text-slate-900">{title}</h3><p className="mt-1 text-sm text-slate-600">{description}</p></div><div className="shrink-0">{children}</div></div>;
}

function Detail({ label, value, mono = false }: { label: string; value?: string | null; mono?: boolean }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className={`mt-1 break-words text-slate-800 ${mono ? "font-mono text-xs" : ""}`}>{value || "Not recorded"}</dd></div>;
}

function DifferencesDialog({ differences, onClose }: { differences: RoleDifferences; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4"><div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-t-xl bg-white p-5 sm:rounded-xl"><h2 className="text-lg font-semibold text-slate-950">Role difference review</h2><p className="mt-1 text-sm text-slate-600">This comparison is informational. Position defaults never change assignment authority automatically.</p><div className="mt-5 grid gap-4 sm:grid-cols-2"><DifferenceList title="Missing defaults" items={differences.missingDefaultRoles.map((item) => item.code)} /><DifferenceList title="Additional assigned" items={differences.additionalAssignedRoles.map((item) => item.code)} /></div><div className="mt-5 flex justify-end"><button type="button" className={secondaryButtonClassName} onClick={onClose}>Close</button></div></div></div>;
}

function DifferenceList({ title, items }: { title: string; items: string[] }) {
  return <div><h3 className="text-sm font-semibold text-slate-800">{title}</h3>{items.length ? <ul className="mt-2 space-y-1 text-sm text-slate-600">{items.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">None</p>}</div>;
}

function assignmentActionDescription(action: AssignmentAction): string {
  if (action === "suspend") return "Suspension removes current assignment authority while preserving the assignment for possible restoration.";
  if (action === "resume") return "The server rechecks identity, account status, MFA, dates, and eligibility before restoring authority.";
  if (action === "end") return "Use normal ending when an assignment has served its term or concluded without misconduct.";
  return "Revocation permanently ends current authority and cascades to active or suspended role grants.";
}

function assignmentActionPastTense(action: AssignmentAction): string {
  return { suspend: "suspended", resume: "resumed", end: "ended", revoke: "revoked" }[action];
}
