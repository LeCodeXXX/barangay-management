"use client";

import { Eye } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PERMISSIONS, usePermissions } from "@/features/auth";
import { administrationApi } from "../api";
import { formatDateTime, personName, titleFromCode } from "../format";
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
import { AccountDetailsDialog } from "./AccountDetailsDialog";

const statuses: AccountStatus[] = ["PENDING_VERIFICATION", "ACTIVE", "SUSPENDED", "DISABLED", "CLOSED"];

export function AccountsPage() {
  const permissions = usePermissions();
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
  const [detailTarget, setDetailTarget] = useState<ManagedAccount | null>(null);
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
    setDetailTarget(null);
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
    setDetailTarget(null);
    setAction({
      title: "Force MFA re-enrollment",
      description: "This emergency reset is separate from a role's MFA requirement. It immediately revokes active sessions and requires the staff member to set up MFA again.",
      confirmLabel: "Force re-enrollment",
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
    setDetailTarget(null);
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
                onViewDetails={() => setDetailTarget(account)}
              />
            ))}
          </div>
        ) : null}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={(nextPage) => updateQuery(status, nextPage)} /> : null}
      </Panel>
      {detailTarget ? (
        <AccountDetailsDialog
          account={detailTarget}
          canManageLinks={permissions.hasPermission(PERMISSIONS.IDENTITY_MANAGE_ACCOUNT_LINK)}
          canRequireMfaRecovery={permissions.hasPermission(PERMISSIONS.IDENTITY_MFA_RECOVERY_ADMIN)}
          canViewSessions={permissions.hasPermission(PERMISSIONS.IDENTITY_SESSION_ADMIN)}
          onClose={() => setDetailTarget(null)}
          onStatusAction={(nextAction) => openStatusAction(detailTarget, nextAction)}
          onMfaRecovery={() => openMfaRecovery(detailTarget)}
          onLink={() => { setDetailTarget(null); setLinkTarget(detailTarget); }}
          onUnlink={() => openUnlink(detailTarget)}
        />
      ) : null}
      <ReasonDialog action={action} onClose={() => setAction(null)} />
      {linkTarget ? <AccountLinkDialog account={linkTarget} onClose={() => setLinkTarget(null)} onLinked={async () => { setNotice("Account linked to the verified person."); await load(); }} /> : null}
    </div>
  );
}

function AccountRow({ account, onViewDetails }: {
  account: ManagedAccount;
  onViewDetails: () => void;
}) {
  const person = account.personLinks[0]?.person;
  const primaryIdentifier = account.identifiers.find((identifier) => identifier.isPrimary) ?? account.identifiers[0];
  return (
    <article className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate font-semibold text-slate-950">{personName(person)}</h2>
            <StatusBadge value={account.status} />
            <StatusBadge value={account.identityStatus} />
          </div>
          <p className="mt-1 text-sm text-slate-600">{primaryIdentifier ? `${titleFromCode(primaryIdentifier.type)} ${primaryIdentifier.maskedValue}` : "No identifier returned"}</p>
          <p className="mt-1 text-xs text-slate-500">Last login: {formatDateTime(account.lastLoginAt)} Â· {account._count.sessions} session{account._count.sessions === 1 ? "" : "s"}</p>
        </div>
        <button className={secondaryButtonClassName} type="button" onClick={onViewDetails}><Eye aria-hidden="true" className="mr-2 size-4" />View details</button>
      </div>
    </article>
  );
}

function accountActionDescription(action: "suspend" | "disable" | "restore" | "close"): string {
  if (action === "restore") return "Restoration is allowed only when the account remains identity-verified. Existing sessions are not recreated.";
  if (action === "close") return "Closing is permanent, revokes active person links, and is blocked while current official assignments exist.";
  return "This security-state change immediately revokes the account’s active sessions. Official assignments remain separate and must be managed independently.";
}
