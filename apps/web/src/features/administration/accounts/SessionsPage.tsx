"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import { formatDateTime, shortId } from "../format";
import type { AccountSession, PaginatedResponse } from "../types";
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
  dangerButtonClassName,
  secondaryButtonClassName,
} from "../ui";

export function SessionsPage({ accountId }: { accountId: string }) {
  const [includeRevoked, setIncludeRevoked] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedResponse<AccountSession> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [action, setAction] = useState<ReasonAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await administrationApi.listSessions(accountId, includeRevoked, page));
    } catch (caughtError) {
      setError(caughtError);
    } finally {
      setLoading(false);
    }
  }, [accountId, includeRevoked, page]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function revokeSession(session: AccountSession) {
    setAction({
      title: "Revoke session",
      description: `Revoke session ${shortId(session.id)}. The affected device will need to sign in again.`,
      confirmLabel: "Revoke session",
      destructive: true,
      onConfirm: async (reason) => {
        await administrationApi.revokeSession(accountId, session.id, reason);
        setNotice("The selected session was revoked.");
        await load();
      },
    });
  }

  function revokeAll() {
    setAction({
      title: "Revoke all active sessions",
      description: "Every active login for this account will be revoked immediately. This does not suspend the account.",
      confirmLabel: "Revoke all sessions",
      destructive: true,
      onConfirm: async (reason) => {
        const result = await administrationApi.revokeAllSessions(accountId, reason);
        setNotice(`${result.revokedSessionCount} active session${result.revokedSessionCount === 1 ? " was" : "s were"} revoked.`);
        await load();
      },
    });
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Account sessions"
        description={`Review login sessions for account ${shortId(accountId)}. IP address and device details are security data and should be used only for authorized investigation.`}
        action={<Link href="/accounts" className={secondaryButtonClassName}>Back to accounts</Link>}
      />
      <Panel className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="size-4 accent-emerald-700" checked={includeRevoked} onChange={(event) => { setIncludeRevoked(event.target.checked); setPage(1); }} />
          Include revoked sessions
        </label>
        <button
          type="button"
          className={dangerButtonClassName}
          onClick={revokeAll}
          disabled={loading || !data || (!includeRevoked && data.total === 0)}
        >
          Revoke all active
        </button>
      </Panel>
      {notice ? <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</div> : null}
      {error ? <ErrorMessage error={error} /> : null}
      <Panel className="overflow-hidden">
        {loading ? <LoadingState label="Loading account sessions…" /> : null}
        {!loading && data?.items.length === 0 ? <EmptyState title="No sessions found" description={includeRevoked ? "This account has no recorded sessions." : "This account has no active sessions."} /> : null}
        {!loading && data?.items.length ? (
          <div className="divide-y divide-slate-200">
            {data.items.map((session) => (
              <article key={session.id} className="p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900">{shortId(session.id)}</span>
                      <StatusBadge value={session.revokedAt ? "REVOKED" : "ACTIVE"} />
                      {session.mfaVerifiedAt ? <StatusBadge value="MFA VERIFIED" /> : null}
                    </div>
                    <p className="mt-2 break-words text-sm text-slate-600">{session.userAgent || "Device information unavailable"}</p>
                  </div>
                  {!session.revokedAt ? <button type="button" className={dangerButtonClassName} onClick={() => revokeSession(session)}>Revoke</button> : null}
                </div>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <Detail label="Created" value={formatDateTime(session.createdAt)} />
                  <Detail label="Expires" value={formatDateTime(session.expiresAt)} />
                  <Detail label="IP address" value={session.ipAddress || "Unavailable"} />
                  <Detail label="Revoked" value={formatDateTime(session.revokedAt)} />
                </dl>
                {session.revocationReason ? <p className="mt-3 text-sm text-slate-600"><span className="font-medium text-slate-800">Revocation reason:</span> {session.revocationReason}</p> : null}
              </article>
            ))}
          </div>
        ) : null}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} /> : null}
      </Panel>
      <ReasonDialog action={action} onClose={() => setAction(null)} />
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 text-slate-800">{value}</dd></div>;
}
