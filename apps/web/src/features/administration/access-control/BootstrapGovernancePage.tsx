"use client";

import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { administrationApi } from "../api";
import { personName, shortId, toIso } from "../format";
import type { ManagedAccount, Position } from "../types";
import { ErrorMessage, LoadingState, PageHeading, Panel, inputClassName, labelClassName, primaryButtonClassName } from "../ui";

export function BootstrapGovernancePage() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const [administratorId, setAdministratorId] = useState("");
  const [approverId, setApproverId] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([administrationApi.listAccounts("ACTIVE", 1, 100), administrationApi.listPositions()])
      .then(([accountPage, nextPositions]) => { if (active) { setAccounts(accountPage.items); setPositions(nextPositions); } })
      .catch((error: unknown) => { if (active) setLoadError(error); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const readyAccounts = useMemo(() => accounts.filter((account) => account.status === "ACTIVE" && account.identityStatus === "VERIFIED" && !account.mustChangePassword && account.mfaStatus === "ENROLLED" && account.personLinks.length === 1), [accounts]);
  const activePositions = positions.filter((position) => position.active);
  const canSubmit = administratorId && approverId && administratorId !== approverId && confirmed;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    const form = new FormData(event.currentTarget);
    const administratorEnd = String(form.get("administratorEndAt") ?? "");
    const approverEnd = String(form.get("approverEndAt") ?? "");
    setSubmitting(true); setSubmitError(null);
    try {
      await administrationApi.completeBootstrapGovernance({
        accessAdministrator: {
          accountId: administratorId,
          positionId: String(form.get("administratorPositionId") ?? ""),
          sourceOfAuthority: String(form.get("administratorAuthority") ?? "").trim(),
          ...(administratorEnd ? { endAt: toIso(administratorEnd) } : {}),
        },
        accessApprover: {
          accountId: approverId,
          positionId: String(form.get("approverPositionId") ?? ""),
          sourceOfAuthority: String(form.get("approverAuthority") ?? "").trim(),
          ...(approverEnd ? { endAt: toIso(approverEnd) } : {}),
        },
        reason: String(form.get("reason") ?? "").trim(),
      });
      await fetch("/api/session/logout", { method: "POST", credentials: "include" }).catch(() => undefined);
      router.replace("/login?governance=completed");
    } catch (caughtError) {
      setSubmitError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Complete bootstrap governance" description="One-time transition from temporary bootstrap authority to separate access administration and independent approval." />
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-900"><strong>This transition is atomic and one-time.</strong> On success, the bootstrap assignment ends, broad bootstrap authority is retired, and all sessions for the bootstrap account are revoked.</div>
      {loading ? <Panel><LoadingState label="Checking governance participants…" /></Panel> : null}
      {loadError ? <ErrorMessage error={loadError} /> : null}
      {!loading && !loadError ? (
        <form className="space-y-5" onSubmit={submit}>
          <div className="grid gap-5 xl:grid-cols-2">
            <GovernanceParticipant
              title="Access administrator"
              description="Receives RBAC administration and staff identity administration. This participant can prepare access changes but cannot approve them."
              prefix="administrator"
              accounts={readyAccounts.filter((account) => account.id !== approverId)}
              positions={activePositions}
              accountId={administratorId}
              onAccountChange={setAdministratorId}
            />
            <GovernanceParticipant
              title="Access approver"
              description="Receives independent assignment and access-change approval authority plus audit visibility. This participant cannot manage role definitions."
              prefix="approver"
              accounts={readyAccounts.filter((account) => account.id !== administratorId)}
              positions={activePositions}
              accountId={approverId}
              onAccountChange={setApproverId}
            />
          </div>
          <Panel className="p-4 sm:p-5">
            <label><span className={labelClassName}>Reason for governance transition</span><textarea name="reason" className={`${inputClassName} min-h-28`} minLength={10} maxLength={1000} required placeholder="Record the resolution or organizational basis for separating governance authority." /></label>
            <label className="mt-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-emerald-700" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>I verified that these are two different, prepared staff accounts; both participants have completed their temporary password change and enrolled MFA; and neither has another current official assignment.</span></label>
            {administratorId && approverId && administratorId === approverId ? <p className="mt-3 text-sm font-medium text-red-700">The administrator and approver must be different accounts.</p> : null}
            {readyAccounts.length < 2 ? <p className="mt-3 text-sm font-medium text-amber-800">At least two ready accounts are required. A ready account is active, identity-verified, linked to one active person, password-ready, and enrolled in MFA.</p> : null}
            {submitError ? <div className="mt-4"><ErrorMessage error={submitError} /></div> : null}
            <button type="submit" className={`${primaryButtonClassName} mt-5`} disabled={!canSubmit || submitting}>{submitting ? "Completing transition…" : "Complete governance and sign out"}</button>
          </Panel>
        </form>
      ) : null}
    </div>
  );
}

function GovernanceParticipant({ title, description, prefix, accounts, positions, accountId, onAccountChange }: { title: string; description: string; prefix: "administrator" | "approver"; accounts: ManagedAccount[]; positions: Position[]; accountId: string; onAccountChange: (value: string) => void }) {
  return <Panel className="p-4 sm:p-5"><h2 className="text-lg font-semibold text-slate-950">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-600">{description}</p><div className="mt-5 space-y-4"><label><span className={labelClassName}>Prepared account</span><select className={inputClassName} value={accountId} onChange={(event) => onAccountChange(event.target.value)} required><option value="" disabled>Select an account</option>{accounts.map((account) => { const identifier = account.identifiers.find((item) => item.isPrimary) ?? account.identifiers[0]; return <option key={account.id} value={account.id}>{personName(account.personLinks[0]?.person)} · {identifier?.maskedValue ?? shortId(account.id)}</option>; })}</select></label><label><span className={labelClassName}>Active position</span><select name={`${prefix}PositionId`} className={inputClassName} defaultValue="" required><option value="" disabled>Select a position</option>{positions.map((position) => <option key={position.id} value={position.id}>{position.name}</option>)}</select></label><label><span className={labelClassName}>Source of authority</span><input name={`${prefix}Authority`} className={inputClassName} minLength={3} maxLength={200} required placeholder="Barangay appointment resolution 2026-01" /></label><label><span className={labelClassName}>Assignment end (optional)</span><input name={`${prefix}EndAt`} className={inputClassName} type="datetime-local" /></label></div></Panel>;
}
