"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import { formatDate, personName, shortId, titleFromCode } from "../format";
import type { AssignmentRole, ManagedAccount, OfficialAssignment, PaginatedResponse, PendingChangeReceipt, Permission, Position, Role, RoleDifferences } from "../types";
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
  primaryButtonClassName,
  secondaryButtonClassName,
} from "../ui";
import { CreateAssignmentForm, PermissionOverrideDialog, RoleGrantDialog, ScopeReplacementDialog } from "./AssignmentForms";

interface ReferenceData { accounts: ManagedAccount[]; positions: Position[]; roles: Role[]; permissions: Permission[] }

export function AssignmentsPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedResponse<OfficialAssignment> | null>(null);
  const [references, setReferences] = useState<ReferenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [referenceError, setReferenceError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [reasonAction, setReasonAction] = useState<ReasonAction | null>(null);
  const [grantTarget, setGrantTarget] = useState<OfficialAssignment | null>(null);
  const [scopeTarget, setScopeTarget] = useState<AssignmentRole | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<OfficialAssignment | null>(null);
  const [differences, setDifferences] = useState<{ assignmentId: string; value: RoleDifferences } | null>(null);

  const loadAssignments = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await administrationApi.listAssignments(page)); }
    catch (caughtError) { setError(caughtError); }
    finally { setLoading(false); }
  }, [page]);

  const loadReferences = useCallback(async () => {
    setReferenceError(null);
    try {
      const [accountPage, positions, roles, permissions] = await Promise.all([
        administrationApi.listAccounts("ACTIVE", 1, 100), administrationApi.listPositions(), administrationApi.listRoles(), administrationApi.listPermissions(),
      ]);
      setReferences({ accounts: accountPage.items, positions, roles, permissions });
    } catch (caughtError) { setReferenceError(caughtError); }
  }, []);

  useEffect(() => { void Promise.resolve().then(loadAssignments); }, [loadAssignments]);
  useEffect(() => { void Promise.resolve().then(loadReferences); }, [loadReferences]);

  function assignmentReasonAction(assignment: OfficialAssignment, action: "suspend" | "resume" | "end" | "revoke") {
    setReasonAction({
      title: `${titleFromCode(action)} assignment`,
      description: assignmentActionDescription(action),
      confirmLabel: `${titleFromCode(action)} assignment`,
      destructive: action !== "resume",
      onConfirm: async (reason) => { await administrationApi.assignmentAction(assignment.id, action, reason); setNotice(`Assignment ${shortId(assignment.id)} was ${action === "resume" ? "resumed" : `${action}ed`}.`); await loadAssignments(); },
    });
  }

  function roleReasonAction(grant: AssignmentRole, action: "suspend" | "restore" | "revoke") {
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
        setNotice(action === "suspend"
          ? "The role grant was suspended immediately."
          : `The role ${action} request is pending separate approval. Request ID: ${receipt?.id}.`);
        await loadAssignments();
      },
    });
  }

  async function showDifferences(assignmentId: string) {
    try { setDifferences({ assignmentId, value: await administrationApi.roleDifferences(assignmentId) }); }
    catch (caughtError) { setError(caughtError); }
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Official assignments" description="Official authority is time-bound, role-based, and explicitly scoped. Account status and position titles do not independently grant access." action={references ? <button type="button" className={primaryButtonClassName} onClick={() => setShowCreate((current) => !current)}>{showCreate ? "Close form" : "New assignment"}</button> : undefined} />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
      {showCreate && references ? <div className="fixed inset-0 z-50 flex min-h-screen items-center justify-center bg-slate-950/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}><div className="modal-scrollbar max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-label="New official assignment"><CreateAssignmentForm {...references} onCancel={() => setShowCreate(false)} onCreated={async () => { setShowCreate(false); setNotice("Pending assignment created. It requires approval by a different authorized official."); await loadAssignments(); }} /></div></div> : null}
      {referenceError ? <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><strong>Creation controls unavailable.</strong> The assignment list remains available, but your current authority could not load eligible accounts, roles, and positions.</div> : null}
      {error ? <ErrorMessage error={error} /> : null}
      <Panel className="overflow-hidden">
        {loading ? <LoadingState label="Loading official assignments…" /> : null}
        {!loading && data?.items.length === 0 ? <EmptyState title="No assignments found" description="No official assignments have been recorded." /> : null}
        {!loading && data?.items.length ? <div className="divide-y divide-slate-200">{data.items.map((assignment) => <AssignmentRecord key={assignment.id} assignment={assignment} onAction={(action) => assignmentReasonAction(assignment, action)} onGrant={() => setGrantTarget(assignment)} onOverride={() => setOverrideTarget(assignment)} onRoleAction={roleReasonAction} onReplaceScopes={setScopeTarget} onDifferences={() => void showDifferences(assignment.id)} />)}</div> : null}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} /> : null}
      </Panel>
      {differences ? <DifferencesDialog differences={differences.value} onClose={() => setDifferences(null)} /> : null}
      {grantTarget && references ? <RoleGrantDialog assignment={grantTarget} roles={references.roles} onClose={() => setGrantTarget(null)} onRequested={(receipt) => { setGrantTarget(null); setNotice(`Role grant requested. Request ID: ${receipt.id}. It is pending separate approval.`); }} /> : null}
      {scopeTarget ? <ScopeReplacementDialog grant={scopeTarget} onClose={() => setScopeTarget(null)} onRequested={(receipt) => { setScopeTarget(null); setNotice(`Scope replacement requested. Request ID: ${receipt.id}. It is pending separate approval.`); }} /> : null}
      {overrideTarget && references ? <PermissionOverrideDialog assignment={overrideTarget} permissions={references.permissions} onClose={() => setOverrideTarget(null)} onRequested={(receipt) => { setOverrideTarget(null); setNotice(`Permission override requested. Request ID: ${receipt.id}. It is pending separate approval.`); }} /> : null}
      <ReasonDialog action={reasonAction} onClose={() => setReasonAction(null)} />
    </div>
  );
}

function AssignmentRecord({ assignment, onAction, onGrant, onOverride, onRoleAction, onReplaceScopes, onDifferences }: { assignment: OfficialAssignment; onAction: (action: "suspend" | "resume" | "end" | "revoke") => void; onGrant: () => void; onOverride: () => void; onRoleAction: (role: AssignmentRole, action: "suspend" | "restore" | "revoke") => void; onReplaceScopes: (role: AssignmentRole) => void; onDifferences: () => void }) {
  return <article className="p-4 sm:p-5"><div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-950">{personName(assignment.person)}</h2><StatusBadge value={assignment.status} /><StatusBadge value={assignment.account.status} /></div><p className="mt-1 text-sm text-slate-600">{assignment.position.name} · {formatDate(assignment.startAt)} to {formatDate(assignment.endAt)}</p><p className="mt-1 font-mono text-xs text-slate-500">Assignment {shortId(assignment.id)}</p></div><div className="flex flex-wrap gap-2"><Link className={secondaryButtonClassName} href={`/access-control/assignments/${assignment.id}`}>{assignment.status === "PENDING" ? "Review assignment" : "View details"}</Link>{assignment.status === "ACTIVE" ? <button type="button" className={secondaryButtonClassName} onClick={() => onAction("suspend")}>Suspend</button> : null}{assignment.status === "SUSPENDED" ? <button type="button" className={secondaryButtonClassName} onClick={() => onAction("resume")}>Resume</button> : null}{(["ACTIVE", "SUSPENDED"] as string[]).includes(assignment.status) ? <button type="button" className={secondaryButtonClassName} onClick={() => onAction("end")}>End normally</button> : null}{(["PENDING", "ACTIVE", "SUSPENDED"] as string[]).includes(assignment.status) ? <button type="button" className={secondaryButtonClassName} onClick={() => onAction("revoke")}>Revoke</button> : null}<button type="button" className={secondaryButtonClassName} onClick={onDifferences}>Compare defaults</button>{assignment.status === "ACTIVE" ? <><button type="button" className={secondaryButtonClassName} onClick={onGrant}>Request role</button><button type="button" className={secondaryButtonClassName} onClick={onOverride}>Request override</button></> : null}</div></div><div className="mt-5 space-y-3">{assignment.roles.map((grant) => <div key={grant.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-slate-900">{grant.role.name}</span><StatusBadge value={grant.status} /></div><p className="mt-1 text-xs text-slate-500">{formatDate(grant.startsAt)} to {formatDate(grant.endsAt)}</p><div className="mt-2 flex flex-wrap gap-2">{grant.scopes.map((scope, index) => <span key={`${scope.scopeType}-${scope.scopeValue}-${index}`} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700">{titleFromCode(scope.scopeType)}: {scope.scopeValue}</span>)}</div></div>{assignment.status === "ACTIVE" ? <div className="flex flex-wrap gap-2">{grant.status === "ACTIVE" ? <><button type="button" className={secondaryButtonClassName} onClick={() => onReplaceScopes(grant)}>Replace scope</button><button type="button" className={secondaryButtonClassName} onClick={() => onRoleAction(grant, "suspend")}>Suspend</button><button type="button" className={secondaryButtonClassName} onClick={() => onRoleAction(grant, "revoke")}>Request revoke</button></> : null}{grant.status === "SUSPENDED" ? <button type="button" className={secondaryButtonClassName} onClick={() => onRoleAction(grant, "restore")}>Request restore</button> : null}</div> : null}</div></div>)}</div></article>;
}

function DifferencesDialog({ differences, onClose }: { differences: RoleDifferences; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4"><div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-t-xl bg-white p-5 sm:rounded-xl"><h2 className="text-lg font-semibold text-slate-950">Role difference review</h2><p className="mt-1 text-sm text-slate-600">This comparison is informational. Position defaults never change assignment authority automatically.</p><div className="mt-5 grid gap-4 sm:grid-cols-2"><DifferenceList title="Missing defaults" items={differences.missingDefaultRoles.map((item) => item.code)} /><DifferenceList title="Additional assigned" items={differences.additionalAssignedRoles.map((item) => item.code)} /></div><div className="mt-5 flex justify-end"><button type="button" className={secondaryButtonClassName} onClick={onClose}>Close</button></div></div></div>;
}
function DifferenceList({ title, items }: { title: string; items: string[] }) { return <div><h3 className="text-sm font-semibold text-slate-800">{title}</h3>{items.length ? <ul className="mt-2 space-y-1 text-sm text-slate-600">{items.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">None</p>}</div>; }

function assignmentActionDescription(action: "suspend" | "resume" | "end" | "revoke") { if (action === "suspend") return "Suspension removes current assignment authority while preserving the assignment for possible restoration."; if (action === "resume") return "The server rechecks identity, account status, MFA, dates, and eligibility before restoring authority."; if (action === "end") return "Use normal ending when an assignment has served its term or concluded without misconduct."; return "Revocation permanently ends current authority and cascades to active or suspended role grants."; }
