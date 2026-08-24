"use client";

import Link from "next/link";
import { ClipboardCheck, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import { formatDate, personName, shortId, titleFromCode } from "../format";
import type { ManagedAccount, OfficialAssignment, PaginatedResponse, Permission, Position, Role } from "../types";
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
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedResponse<OfficialAssignment> | null>(null);
  const [references, setReferences] = useState<ReferenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [referenceError, setReferenceError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await administrationApi.listAssignments(page));
    } catch (caughtError) {
      setError(caughtError);
    } finally {
      setLoading(false);
    }
  }, [page]);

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
  useEffect(() => { void Promise.resolve().then(loadReferences); }, [loadReferences]);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Official assignments"
        description="Official authority is time-bound, role-based, and explicitly scoped. Account status and position titles do not independently grant access."
        action={references ? <button type="button" className={primaryButtonClassName} onClick={() => setShowCreate(true)}><Plus aria-hidden="true" className="mr-2 size-4" />New assignment</button> : undefined}
      />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
      {showCreate && references ? (
        <div className="fixed inset-0 z-50 flex min-h-screen items-center justify-center bg-slate-950/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}>
          <div className="modal-scrollbar max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-label="New official assignment">
            <CreateAssignmentForm {...references} onCancel={() => setShowCreate(false)} onCreated={async () => { setShowCreate(false); setNotice("Pending assignment created. It requires approval by a different authorized official."); await loadAssignments(); }} />
          </div>
        </div>
      ) : null}
      {referenceError ? <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><strong>Creation controls unavailable.</strong> The assignment list remains available, but your current authority could not load eligible accounts, roles, and positions.</div> : null}
      {error ? <ErrorMessage error={error} /> : null}
      <Panel className="overflow-hidden">
        {loading ? <LoadingState label="Loading official assignments…" /> : null}
        {!loading && data?.items.length === 0 ? <EmptyState title="No assignments found" description="No official assignments have been recorded." /> : null}
        {!loading && data?.items.length ? <div className="divide-y divide-slate-200">{data.items.map((assignment) => <AssignmentRecord key={assignment.id} assignment={assignment} />)}</div> : null}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} /> : null}
      </Panel>
    </div>
  );
}

function AssignmentRecord({ assignment }: { assignment: OfficialAssignment }) {
  return (
    <article className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-slate-950">{personName(assignment.person)}</h2>
            <StatusBadge value={assignment.status} />
            <StatusBadge value={assignment.account.status} />
          </div>
          <p className="mt-1 text-sm text-slate-600">{assignment.position.name} · {formatDate(assignment.startAt)} to {formatDate(assignment.endAt)}</p>
          <p className="mt-1 font-mono text-xs text-slate-500">Assignment {shortId(assignment.id)}</p>
        </div>
        <Link className={secondaryButtonClassName} href={`/access-control/assignments/${assignment.id}`}><ClipboardCheck aria-hidden="true" className="mr-2 size-4" />{assignment.status === "PENDING" ? "Review assignment" : "View details"}</Link>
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
