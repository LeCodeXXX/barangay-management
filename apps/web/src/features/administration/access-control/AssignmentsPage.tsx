"use client";

import Link from "next/link";
import { Archive, ClipboardCheck, ListChecks, Plus, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PERMISSIONS, usePermissions } from "@/features/auth";
import { administrationApi } from "../api";
import { formatDateTime, personName, shortId, titleFromCode } from "../format";
import type { AssignmentListView, ManagedAccount, OfficialAssignment, PaginatedResponse, Permission, Position, Role } from "../types";
import {
  EmptyState,
  ErrorMessage,
  LoadingState,
  PageHeading,
  Pagination,
  Panel,
  StatusBadge,
  SuccessMessage,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "../ui";
import { CreateAssignmentForm } from "./AssignmentForms";

interface ReferenceData {
  accounts: ManagedAccount[];
  positions: Position[];
  roles: Role[];
  permissions: Permission[];
}

export function AssignmentsPage() {
  const permissions = usePermissions();
  const canCreate = permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_CREATE_ASSIGNMENT)
    && permissions.hasPermission(PERMISSIONS.IDENTITY_ACCOUNT_ADMIN)
    && permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS)
    && permissions.hasPermission(PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<AssignmentListView>("current");
  const [data, setData] = useState<PaginatedResponse<OfficialAssignment> | null>(null);
  const [references, setReferences] = useState<ReferenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [referenceError, setReferenceError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setData(null);
    setError(null);
    try {
      setData(await administrationApi.listAssignments(page, view));
    } catch (caughtError) {
      setError(caughtError);
    } finally {
      setLoading(false);
    }
  }, [page, view]);

  const loadReferences = useCallback(async () => {
    setReferenceError(null);
    try {
      const [accountPage, positions, roles, permissions] = await Promise.all([
        administrationApi.listAccounts("ACTIVE", 1, 100),
        administrationApi.listPositions(),
        administrationApi.listRoles(),
        administrationApi.listPermissions(),
      ]);
      setReferences({ accounts: accountPage.items, positions, roles, permissions });
    } catch (caughtError) {
      setReferenceError(caughtError);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(loadAssignments); }, [loadAssignments]);
  useEffect(() => {
    if (canCreate) void Promise.resolve().then(loadReferences);
  }, [canCreate, loadReferences]);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Official assignments"
        description="Official authority is time-bound, role-based, and explicitly scoped. Account status and position titles do not independently grant access."
        action={canCreate && references ? <button type="button" className={primaryButtonClassName} onClick={() => setShowCreate(true)}><Plus aria-hidden="true" className="mr-2 size-4" />New assignment</button> : undefined}
      />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
      {showCreate && canCreate && references ? (
        <div className="fixed inset-0 z-50 flex min-h-screen items-center justify-center bg-slate-950/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}>
          <div className="modal-scrollbar max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-label="New official assignment">
            <CreateAssignmentForm {...references} onCancel={() => setShowCreate(false)} onCreated={async () => { setShowCreate(false); setNotice("Pending assignment created. It requires approval by a different authorized official."); await loadAssignments(); }} />
          </div>
        </div>
      ) : null}
      {canCreate && referenceError ? <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><strong>Creation controls unavailable.</strong> Eligible accounts, roles, and positions could not be loaded.</div> : null}
      {error ? <ErrorMessage error={error} /> : null}
      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div role="tablist" aria-label="Assignment records" className="inline-flex w-full rounded-lg border border-slate-300 bg-slate-50 p-1 sm:w-auto">
            <AssignmentViewButton active={view === "current"} icon={ListChecks} label="Current assignments" onClick={() => { setView("current"); setPage(1); }} />
            <AssignmentViewButton active={view === "history"} icon={Archive} label="Assignment history" onClick={() => { setView("history"); setPage(1); }} />
          </div>
          <p className="text-xs leading-5 text-slate-500">{view === "current" ? "Pending, scheduled, active, and suspended assignments" : "Ended, expired, and revoked assignments"}</p>
        </div>
        {loading ? <LoadingState label="Loading official assignments…" /> : null}
        {!loading && data?.items.length === 0 ? <EmptyState title={view === "current" ? "No current assignments" : "No assignment history"} description={view === "current" ? "No pending, scheduled, active, or suspended assignments were found." : "No ended, expired, or revoked assignments were found."} /> : null}
        {!loading && data?.items.length ? <div className="divide-y divide-slate-200">{data.items.map((assignment) => <AssignmentRecord key={assignment.id} assignment={assignment} view={view} />)}</div> : null}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} /> : null}
      </Panel>
    </div>
  );
}

function AssignmentRecord({ assignment, view }: { assignment: OfficialAssignment; view: AssignmentListView }) {
  return (
    <article className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-slate-950">{personName(assignment.person)}</h2>
            <span className="text-xs font-medium text-slate-500">Assignment</span>
            <StatusBadge value={assignment.effectiveStatus ?? assignment.status} />
            {assignment.account.status !== "ACTIVE" ? <><span className="text-xs font-medium text-slate-500">Account</span><StatusBadge value={assignment.account.status} /></> : null}
          </div>
          <p className="mt-1 text-sm text-slate-600">{assignment.position.name}</p>
          <p className="mt-1 text-sm text-slate-600">Starts {formatDateTime(assignment.startAt)} <span aria-hidden="true">·</span> Ends {assignment.endAt ? formatDateTime(assignment.endAt) : "open-ended"}</p>
          <p className="mt-1 font-mono text-xs text-slate-500">Assignment {shortId(assignment.id)}</p>
        </div>
        <Link className={secondaryButtonClassName} href={`/access-control/assignments/${assignment.id}`}><ClipboardCheck aria-hidden="true" className="mr-2 size-4" />{assignment.status === "PENDING" ? "Review assignment" : view === "history" ? "View history" : "View details"}</Link>
      </div>
      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Roles and scopes</p>
        {assignment.roles.length ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {assignment.roles.map((grant) => (
              <li key={grant.id} className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <span className="font-medium text-slate-900">{grant.role.name}</span>
                <span className="border-l border-slate-300 pl-2 text-slate-600">{grant.scopes.length ? grant.scopes.map((scope) => `${titleFromCode(scope.scopeType)}: ${scope.scopeValue}`).join(" · ") : "No scopes"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-slate-500">No roles assigned.</p>}
      </div>
    </article>
  );
}

function AssignmentViewButton({ active, icon: Icon, label, onClick }: { active: boolean; icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={`inline-flex min-h-10 flex-1 items-center justify-center rounded-md px-3 text-sm font-medium sm:flex-none ${active ? "bg-green-800 text-white" : "text-slate-600 hover:bg-white hover:text-slate-950"}`}
      onClick={onClick}
    >
      <Icon aria-hidden="true" className="mr-2 size-4" />
      {label}
    </button>
  );
}
