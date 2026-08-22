"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import { formatDateTime } from "../format";
import type { Role, RoleConflictPolicy } from "../types";
import { EmptyState, ErrorMessage, LoadingState, PageHeading, Panel, ReasonDialog, type ReasonAction, StatusBadge, SuccessMessage, inputClassName, labelClassName, primaryButtonClassName, secondaryButtonClassName } from "../ui";

export function ConflictPoliciesPage() {
  const [policies, setPolicies] = useState<RoleConflictPolicy[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [action, setAction] = useState<ReasonAction | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { const [nextPolicies, nextRoles] = await Promise.all([administrationApi.listConflictPolicies(includeInactive), administrationApi.listRoles()]); setPolicies(nextPolicies); setRoles(nextRoles); }
    catch (caughtError) { setError(caughtError); }
    finally { setLoading(false); }
  }, [includeInactive]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function deactivate(policy: RoleConflictPolicy) {
    setAction({ title: "Deactivate conflict policy", description: "Future grants will no longer be checked against this policy. Existing assignments are not modified.", confirmLabel: "Deactivate policy", destructive: true, onConfirm: async (reason) => { await administrationApi.deactivateConflictPolicy(policy.id, reason); setNotice("Conflict policy deactivated."); await load(); } });
  }

  return <div className="space-y-6"><PageHeading title="Role conflict policies" description="Block incompatible responsibilities on the same official assignment or anywhere on the same account." action={<button type="button" className={primaryButtonClassName} onClick={() => setShowCreate((current) => !current)}>{showCreate ? "Close form" : "New policy"}</button>} />
    {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
    {showCreate ? <CreatePolicyForm roles={roles.filter((role) => role.active)} onCreated={async () => { setShowCreate(false); setNotice("Conflict policy created."); await load(); }} /> : null}
    <Panel className="p-4"><label className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="size-4 accent-emerald-700" checked={includeInactive} onChange={(event) => setIncludeInactive(event.target.checked)} />Include inactive policies</label></Panel>
    {error ? <ErrorMessage error={error} /> : null}{loading ? <Panel><LoadingState label="Loading conflict policies…" /></Panel> : null}{!loading && policies.length === 0 ? <Panel><EmptyState title="No conflict policies found" description="Create a policy when two roles must not be held together." /></Panel> : null}
    <div className="grid gap-4 lg:grid-cols-2">{policies.map((policy) => <Panel key={policy.id} className="p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-950">{policy.firstRole.name} + {policy.secondRole.name}</h2><StatusBadge value={policy.active ? "ACTIVE" : "DISABLED"} /></div><p className="mt-1 text-sm font-medium text-emerald-800">{policy.mode === "SAME_ACCOUNT" ? "Cannot coexist on one account" : "Cannot coexist on one assignment"}</p></div></div><p className="mt-3 text-sm leading-6 text-slate-600">{policy.description}</p><p className="mt-3 text-xs text-slate-500">Created {formatDateTime(policy.createdAt)}</p>{policy.active ? <button type="button" className={`${secondaryButtonClassName} mt-4`} onClick={() => deactivate(policy)}>Deactivate</button> : null}</Panel>)}</div>
    <ReasonDialog action={action} onClose={() => setAction(null)} />
  </div>;
}

function CreatePolicyForm({ roles, onCreated }: { roles: Role[]; onCreated: () => Promise<void> }) {
  const [submitting, setSubmitting] = useState(false); const [error, setError] = useState<unknown>(null);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); setSubmitting(true); setError(null); try { await administrationApi.createConflictPolicy({ firstRoleId: String(form.get("firstRoleId")), secondRoleId: String(form.get("secondRoleId")), mode: String(form.get("mode")) as "SAME_ASSIGNMENT" | "SAME_ACCOUNT", description: String(form.get("description") ?? "").trim() }); await onCreated(); } catch (caughtError) { setError(caughtError); setSubmitting(false); } }
  return <Panel className="p-4 sm:p-5"><h2 className="text-lg font-semibold text-slate-950">New role conflict</h2><form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={submit}><Field label="First role"><select name="firstRoleId" className={inputClassName} defaultValue="" required><option value="" disabled>Select a role</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></Field><Field label="Second role"><select name="secondRoleId" className={inputClassName} defaultValue="" required><option value="" disabled>Select a different role</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></Field><Field label="Conflict mode"><select name="mode" className={inputClassName} defaultValue="SAME_ASSIGNMENT"><option value="SAME_ASSIGNMENT">Same assignment</option><option value="SAME_ACCOUNT">Same account</option></select></Field><Field label="Description"><input name="description" className={inputClassName} minLength={5} maxLength={500} required /></Field>{error ? <div className="md:col-span-2"><ErrorMessage error={error} /></div> : null}<div className="md:col-span-2"><button type="submit" className={primaryButtonClassName} disabled={submitting}>{submitting ? "Creating…" : "Create policy"}</button></div></form></Panel>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label><span className={labelClassName}>{label}</span>{children}</label>; }
