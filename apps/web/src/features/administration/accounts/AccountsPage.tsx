"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import { formatDateTime, personName, shortId, titleFromCode } from "../format";
import type { AccountStatus, ManagedAccount, PaginatedResponse } from "../types";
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
import { AccountLinkDialog } from "./AccountLinkDialog";

const statuses: AccountStatus[] = ["PENDING_VERIFICATION", "ACTIVE", "SUSPENDED", "DISABLED", "CLOSED"];

export function AccountsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawStatus = searchParams.get("status");
  const status = statuses.includes(rawStatus as AccountStatus) ? rawStatus as AccountStatus : undefined;
  const rawPage = Number(searchParams.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const [data, setData] = useState<PaginatedResponse<ManagedAccount> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<ReasonAction | null>(null);
  const [linkTarget, setLinkTarget] = useState<ManagedAccount | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await administrationApi.listAccounts(status, page));
    } catch (caughtError) {
      setError(caughtError);
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  function updateQuery(nextStatus: AccountStatus | undefined, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextStatus) params.set("status", nextStatus);
    if (nextPage > 1) params.set("page", String(nextPage));
    router.replace(`/accounts${params.size ? `?${params}` : ""}`);
  }

  function openStatusAction(account: ManagedAccount, nextAction: "suspend" | "disable" | "restore" | "close") {
    const verb = titleFromCode(nextAction);
    setAction({
      title: `${verb} account`,
      description: accountActionDescription(nextAction),
      confirmLabel: `${verb} account`,
      destructive: nextAction !== "restore",
      onConfirm: async (reason) => {
        await administrationApi.changeAccountStatus(account.id, nextAction, reason);
        await load();
      },
    });
  }

  function openMfaRecovery(account: ManagedAccount) {
    setAction({
      title: "Require MFA recovery",
      description: "This immediately revokes the account’s active sessions. The staff member must complete clean MFA enrollment before privileged access is restored.",
      confirmLabel: "Require recovery",
      destructive: true,
      onConfirm: async (reason) => {
        await administrationApi.requireMfaRecovery(account.id, reason);
        await load();
      },
    });
  }

  function openUnlink(account: ManagedAccount) {
    const activeLink = account.personLinks[0];
    if (!activeLink) return;
    setAction({
      title: "Revoke account-person link",
      description: "This revokes active sessions. End all current official assignments before unlinking the account.",
      confirmLabel: "Revoke link",
      destructive: true,
      onConfirm: async (reason) => {
        await administrationApi.revokeAccountLink(activeLink.id, reason);
        setNotice("Account-person link revoked.");
        await load();
      },
    });
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Staff accounts"
        description="Review masked account identifiers, identity and MFA readiness, account status, and active login sessions. Account actions never change official assignments."
      />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}

      <Panel className="p-4">
        <label className={labelClassName} htmlFor="account-status">Account status</label>
        <select id="account-status" className={`${inputClassName} max-w-sm`} value={status ?? ""} onChange={(event) => updateQuery(event.target.value as AccountStatus || undefined)}>
          <option value="">All statuses</option>
          {statuses.map((item) => <option key={item} value={item}>{titleFromCode(item)}</option>)}
        </select>
      </Panel>

      {error ? <ErrorMessage error={error} /> : null}
      <Panel className="overflow-hidden">
        {loading ? <LoadingState label="Loading staff accounts…" /> : null}
        {!loading && data?.items.length === 0 ? (
          <EmptyState title="No accounts found" description="No staff accounts match the selected status." />
        ) : null}
        {!loading && data?.items.length ? (
          <div className="divide-y divide-slate-200">
            {data.items.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                onStatusAction={(nextAction) => openStatusAction(account, nextAction)}
                onMfaRecovery={() => openMfaRecovery(account)}
                onLink={() => setLinkTarget(account)}
                onUnlink={() => openUnlink(account)}
              />
            ))}
          </div>
        ) : null}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={(nextPage) => updateQuery(status, nextPage)} /> : null}
      </Panel>
      <ReasonDialog action={action} onClose={() => setAction(null)} />
      {linkTarget ? <AccountLinkDialog account={linkTarget} onClose={() => setLinkTarget(null)} onLinked={async () => { setNotice("Account linked to the verified person."); await load(); }} /> : null}
    </div>
  );
}

function AccountRow({ account, onStatusAction, onMfaRecovery, onLink, onUnlink }: {
  account: ManagedAccount;
  onStatusAction: (action: "suspend" | "disable" | "restore" | "close") => void;
  onMfaRecovery: () => void;
  onLink: () => void;
  onUnlink: () => void;
}) {
  const activeLink = account.personLinks[0];
  const person = activeLink?.person;
  const primaryIdentifier = account.identifiers.find((identifier) => identifier.isPrimary) ?? account.identifiers[0];
  return (
    <article className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate font-semibold text-slate-950">{personName(person)}</h2>
            <StatusBadge value={account.status} />
            <StatusBadge value={account.identityStatus} />
          </div>
          <p className="mt-1 text-sm text-slate-600">{primaryIdentifier ? `${titleFromCode(primaryIdentifier.type)} ${primaryIdentifier.maskedValue}` : "No identifier returned"}</p>
          <p className="mt-1 font-mono text-xs text-slate-500" title={account.id}>Account {shortId(account.id)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className={secondaryButtonClassName} href={`/accounts/${account.id}/sessions`}>Sessions ({account._count.sessions})</Link>
          {!activeLink && account.status === "ACTIVE" && account.identityStatus === "VERIFIED" ? <button className={secondaryButtonClassName} type="button" onClick={onLink}>Link person</button> : null}
          {activeLink ? <button className={secondaryButtonClassName} type="button" disabled={account._count.officialAssignments > 0} title={account._count.officialAssignments > 0 ? "End current official assignments before unlinking." : undefined} onClick={onUnlink}>Unlink person</button> : null}
          {account.status === "ACTIVE" ? <button className={secondaryButtonClassName} type="button" onClick={() => onStatusAction("suspend")}>Suspend</button> : null}
          {(["PENDING_VERIFICATION", "ACTIVE", "SUSPENDED"] as AccountStatus[]).includes(account.status) ? <button className={secondaryButtonClassName} type="button" onClick={() => onStatusAction("disable")}>Disable</button> : null}
          {(["SUSPENDED", "DISABLED"] as AccountStatus[]).includes(account.status) ? <button className={secondaryButtonClassName} type="button" onClick={() => onStatusAction("restore")}>Restore</button> : null}
          {account.status !== "CLOSED" && account.mfaStatus !== "RECOVERY_REQUIRED" ? <button className={secondaryButtonClassName} type="button" onClick={onMfaRecovery}>MFA recovery</button> : null}
          {account.status !== "CLOSED" ? <button className={secondaryButtonClassName} type="button" onClick={() => onStatusAction("close")}>Close</button> : null}
        </div>
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
        <Detail label="MFA"><StatusBadge value={account.mfaStatus} /></Detail>
        <Detail label="Password">{account.mustChangePassword ? "Change required" : "Ready"}</Detail>
        <Detail label="Current assignments">{account._count.officialAssignments}</Detail>
        <Detail label="Last login">{formatDateTime(account.lastLoginAt)}</Detail>
        <Detail label="Created">{formatDateTime(account.createdAt)}</Detail>
      </dl>
      {account.statusReason ? <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600"><span className="font-medium text-slate-800">Latest status reason:</span> {account.statusReason}</p> : null}
    </article>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 text-slate-800">{children}</dd></div>;
}

function accountActionDescription(action: "suspend" | "disable" | "restore" | "close"): string {
  if (action === "restore") return "Restoration is allowed only when the account remains identity-verified. Existing sessions are not recreated.";
  if (action === "close") return "Closing is permanent, revokes active person links, and is blocked while current official assignments exist.";
  return "This security-state change immediately revokes the account’s active sessions. Official assignments remain separate and must be managed independently.";
}
