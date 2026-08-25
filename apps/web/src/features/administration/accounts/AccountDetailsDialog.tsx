"use client";

import Link from "next/link";
import { Ban, CirclePause, CircleX, Link2, List, RotateCcw, ShieldAlert, Unlink, X, type LucideIcon } from "lucide-react";
import { formatDateTime, personName, shortId, titleFromCode } from "../format";
import type { AccountStatus, ManagedAccount } from "../types";
import { StatusBadge, dangerButtonClassName, secondaryButtonClassName } from "../ui";

type StatusAction = "suspend" | "disable" | "restore" | "close";

export function AccountDetailsDialog({ account, canManageLinks, canRequireMfaRecovery, canViewSessions, onClose, onStatusAction, onMfaRecovery, onLink, onUnlink }: {
  account: ManagedAccount;
  canManageLinks: boolean;
  canRequireMfaRecovery: boolean;
  canViewSessions: boolean;
  onClose: () => void;
  onStatusAction: (action: StatusAction) => void;
  onMfaRecovery: () => void;
  onLink: () => void;
  onUnlink: () => void;
}) {
  const activeLink = account.personLinks[0];
  const canUnlink = Boolean(activeLink) && account._count.officialAssignments === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="account-details-title" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-xl bg-white shadow-xl sm:rounded-xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="account-details-title" className="truncate text-lg font-semibold text-slate-950">{personName(activeLink?.person)}</h2>
              <StatusBadge value={account.status} />
              <StatusBadge value={account.identityStatus} />
            </div>
            <p className="mt-1 text-sm text-slate-600">Account {shortId(account.id)}</p>
          </div>
          <button type="button" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500" onClick={onClose} aria-label="Close account details">
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="space-y-6 p-5">
          <section>
            <h3 className="font-semibold text-slate-950">Account details</h3>
            <dl className="mt-3 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Account identifiers">
                {account.identifiers.length ? <ul className="space-y-1">{account.identifiers.map((identifier) => <li key={`${identifier.type}-${identifier.maskedValue}`}>{titleFromCode(identifier.type)} {identifier.maskedValue}{identifier.isPrimary ? " (primary)" : ""}{identifier.verifiedAt ? " · verified" : ""}</li>)}</ul> : "No identifier returned"}
              </Detail>
              <Detail label="Linked person">{activeLink ? personName(activeLink.person) : "Not linked"}</Detail>
              <Detail label="Link date">{activeLink?.linkedAt ? formatDateTime(activeLink.linkedAt) : "Not linked"}</Detail>
              <Detail label="MFA enrollment"><StatusBadge value={account.mfaStatus} /></Detail>
              <Detail label="Password">{account.mustChangePassword ? "Change required" : "Ready"}</Detail>
              <Detail label="Current assignments">{account._count.officialAssignments}</Detail>
              <Detail label="Sessions">{account._count.sessions}</Detail>
              <Detail label="Last login">{formatDateTime(account.lastLoginAt)}</Detail>
              <Detail label="Created">{formatDateTime(account.createdAt)}</Detail>
              <Detail label="Forced MFA re-enrollment">{account.recoveryRequiredAt ? `Required since ${formatDateTime(account.recoveryRequiredAt)}` : "Not required"}</Detail>
              <Detail label="Status last changed">{formatDateTime(account.statusChangedAt)}</Detail>
              <Detail label="Account ID"><span className="font-mono text-xs" title={account.id}>{account.id}</span></Detail>
            </dl>
            <p className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-600">
              Role-level MFA requirements are shown in the official assignment review. They are separate from forced MFA re-enrollment.
            </p>
            {account.statusReason ? <p className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600"><span className="font-medium text-slate-800">Latest status reason:</span> {account.statusReason}</p> : null}
          </section>

          <section className="border-t border-slate-200 pt-5">
            <h3 className="font-semibold text-slate-950">Account actions</h3>
            <p className="mt-1 text-sm text-slate-600">Security actions revoke active sessions. Official assignments must be managed separately.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {canViewSessions ? <ActionLink href={`/accounts/${account.id}/sessions`} icon={List} label={`Sessions (${account._count.sessions})`} description="Review current and revoked sessions." /> : null}
              {canManageLinks && !activeLink && account.status === "ACTIVE" && account.identityStatus === "VERIFIED" ? <ActionButton icon={Link2} label="Link person" description="Link this account using a verified identity case." onClick={onLink} /> : null}
              {canManageLinks && activeLink ? <ActionButton icon={Unlink} label="Unlink person" description={canUnlink ? "Revoke the account-person link." : "End current official assignments before unlinking."} onClick={onUnlink} disabled={!canUnlink} danger /> : null}
              {account.status === "ACTIVE" ? <ActionButton icon={CirclePause} label="Suspend account" description="Temporarily stop account access." onClick={() => onStatusAction("suspend")} /> : null}
              {(["PENDING_VERIFICATION", "ACTIVE", "SUSPENDED"] as AccountStatus[]).includes(account.status) ? <ActionButton icon={Ban} label="Disable account" description="Disable sign-in until the account is restored." onClick={() => onStatusAction("disable")} danger /> : null}
              {(["SUSPENDED", "DISABLED"] as AccountStatus[]).includes(account.status) ? <ActionButton icon={RotateCcw} label="Restore account" description="Restore eligible verified account access." onClick={() => onStatusAction("restore")} /> : null}
              {canRequireMfaRecovery && account.status !== "CLOSED" && account.mfaStatus !== "RECOVERY_REQUIRED" ? <ActionButton icon={ShieldAlert} label="Force MFA re-enrollment" description="Emergency reset: revoke sessions and require a new MFA setup." onClick={onMfaRecovery} danger /> : null}
              {account.status !== "CLOSED" ? <ActionButton icon={CircleX} label="Close account" description="Permanently close this account when no current assignment remains." onClick={() => onStatusAction("close")} danger /> : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-slate-800">{children}</dd></div>;
}

function ActionLink({ href, icon: Icon, label, description }: { href: string; icon: LucideIcon; label: string; description: string }) {
  return <Link className={`${secondaryButtonClassName} h-auto min-h-0 items-start justify-start p-3 text-left`} href={href}><Icon aria-hidden="true" className="mr-3 mt-0.5 size-5 shrink-0" /><ActionText label={label} description={description} /></Link>;
}

function ActionButton({ icon: Icon, label, description, onClick, disabled = false, danger = false }: { icon: LucideIcon; label: string; description: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  const className = danger ? dangerButtonClassName : secondaryButtonClassName;
  return <button type="button" className={`${className} h-auto min-h-0 items-start justify-start p-3 text-left`} onClick={onClick} disabled={disabled}><Icon aria-hidden="true" className="mr-3 mt-0.5 size-5 shrink-0" /><ActionText label={label} description={description} /></button>;
}

function ActionText({ label, description }: { label: string; description: string }) {
  return <span><span className="block">{label}</span><span className="mt-0.5 block text-xs font-normal leading-5 text-slate-500">{description}</span></span>;
}
