"use client";

import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { administrationApi } from "../api";
import { personName, shortId, titleFromCode, toIso } from "../format";
import type { AssignmentRole, ManagedAccount, OfficialAssignment, PendingChangeReceipt, Permission, Position, Role, ScopeType } from "../types";
import { ErrorMessage, Panel, inputClassName, labelClassName, primaryButtonClassName, secondaryButtonClassName } from "../ui";

const scopeTypes: ScopeType[] = ["BARANGAY", "PUROK", "PROGRAM", "COMMITTEE", "MODULE", "RECORD", "SHIFT"];
type ScopeDraft = { scopeType: ScopeType; scopeValue: string };
const newScope = (): ScopeDraft => ({ scopeType: "BARANGAY", scopeValue: "CURRENT" });

export function CreateAssignmentForm({ accounts, positions, roles, onCreated, onCancel }: {
  accounts: ManagedAccount[];
  positions: Position[];
  roles: Role[];
  onCreated: () => Promise<void>;
  onCancel: () => void;
}) {
  const eligibleAccounts = useMemo(
    () => accounts.filter((account) => account.status === "ACTIVE" && account.identityStatus === "VERIFIED" && account.personLinks[0]),
    [accounts],
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [scopes, setScopes] = useState<ScopeDraft[]>([newScope()]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const accountId = String(form.get("accountId") ?? "");
    const account = eligibleAccounts.find((item) => item.id === accountId);
    if (!account?.personLinks[0]) return;
    const startAt = toIso(String(form.get("startAt") ?? ""));
    const endValue = String(form.get("endAt") ?? "");
    setSubmitting(true);
    setError(null);
    try {
      await administrationApi.createAssignment({
        accountId,
        personId: account.personLinks[0].person.id,
        positionId: String(form.get("positionId") ?? ""),
        startAt,
        ...(endValue ? { endAt: toIso(endValue) } : {}),
        sourceOfAuthority: String(form.get("sourceOfAuthority") ?? "").trim() || undefined,
        notes: String(form.get("notes") ?? "").trim() || undefined,
        roles: [{
          roleId: String(form.get("roleId") ?? ""),
          startsAt: startAt,
          ...(endValue ? { endsAt: toIso(endValue) } : {}),
          scopes: scopes.map((scope) => ({ ...scope, scopeValue: scope.scopeValue.trim() })),
        }],
      });
      await onCreated();
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <Panel className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold text-slate-950">New official assignment</h2><p className="mt-1 text-sm leading-6 text-slate-600">The assignment starts as pending. A separate authorized official must approve it.</p></div><button type="button" className={secondaryButtonClassName} onClick={onCancel}>Close</button></div>
      <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={submit}>
        <Field label="Verified staff account">
          <select name="accountId" className={inputClassName} required defaultValue=""><option value="" disabled>Select an account</option>{eligibleAccounts.map((account) => { const identifier = account.identifiers.find((item) => item.isPrimary) ?? account.identifiers[0]; return <option key={account.id} value={account.id}>{personName(account.personLinks[0]?.person)} · {identifier?.maskedValue ?? shortId(account.id)}</option>; })}</select>
        </Field>
        <Field label="Position"><select name="positionId" className={inputClassName} required defaultValue=""><option value="" disabled>Select a position</option>{positions.filter((item) => item.active).map((position) => <option key={position.id} value={position.id}>{position.name}</option>)}</select></Field>
        <Field label="Starts at"><input name="startAt" className={inputClassName} type="datetime-local" required /></Field>
        <Field label="Ends at (optional)"><input name="endAt" className={inputClassName} type="datetime-local" /></Field>
        <Field label="Initial role"><select name="roleId" className={inputClassName} required defaultValue=""><option value="" disabled>Select a role</option>{roles.filter((item) => item.active).map((role) => <option key={role.id} value={role.id}>{role.name}{role.requiresMfa ? " · MFA required" : ""}</option>)}</select></Field>
        <div className="md:col-span-2"><ScopeEditor scopes={scopes} onChange={setScopes} /></div>
        <Field label="Source of authority"><input name="sourceOfAuthority" className={inputClassName} maxLength={200} placeholder="Appointment resolution or order" /></Field>
        <Field label="Notes" className="md:col-span-2"><textarea name="notes" className={`${inputClassName} min-h-24`} maxLength={1000} /></Field>
        {eligibleAccounts.length === 0 ? <p className="md:col-span-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">No active, identity-verified, person-linked account is available. Prepare the staff identity before creating an assignment.</p> : null}
        {error ? <div className="md:col-span-2"><ErrorMessage error={error} /></div> : null}
        <div className="md:col-span-2"><button type="submit" className={primaryButtonClassName} disabled={submitting || eligibleAccounts.length === 0}>{submitting ? "Creating…" : "Create pending assignment"}</button></div>
      </form>
    </Panel>
  );
}

export function RoleGrantDialog({ assignment, roles, onClose, onRequested }: { assignment: OfficialAssignment; roles: Role[]; onClose: () => void; onRequested: (receipt: PendingChangeReceipt) => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [scopes, setScopes] = useState<ScopeDraft[]>([newScope()]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const endValue = String(form.get("endsAt") ?? "");
    setSubmitting(true); setError(null);
    try {
      const receipt = await administrationApi.requestAssignmentRole(assignment.id, {
        roleId: String(form.get("roleId") ?? ""),
        startsAt: toIso(String(form.get("startsAt") ?? "")),
        ...(endValue ? { endsAt: toIso(endValue) } : {}),
        scopes: scopes.map((scope) => ({ ...scope, scopeValue: scope.scopeValue.trim() })),
      }, String(form.get("reason") ?? "").trim());
      onRequested(receipt);
    } catch (caughtError) { setError(caughtError); setSubmitting(false); }
  }
  return <FormDialog title="Request an assignment role" description="This authority increase remains pending until a different authorized reviewer approves it." onClose={onClose}><form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}><Field label="Role"><select name="roleId" className={inputClassName} required defaultValue=""><option value="" disabled>Select a role</option>{roles.filter((role) => role.active && !assignment.roles.some((grant) => grant.role.id === role.id && ["ACTIVE", "SUSPENDED"].includes(grant.status))).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></Field><Field label="Starts at"><input name="startsAt" type="datetime-local" className={inputClassName} required /></Field><Field label="Ends at (optional)"><input name="endsAt" type="datetime-local" className={inputClassName} /></Field><div className="sm:col-span-2"><ScopeEditor scopes={scopes} onChange={setScopes} /></div><Field label="Reason" className="sm:col-span-2"><textarea name="reason" className={`${inputClassName} min-h-24`} minLength={5} maxLength={1000} required /></Field>{error ? <div className="sm:col-span-2"><ErrorMessage error={error} /></div> : null}<div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className={secondaryButtonClassName} onClick={onClose}>Cancel</button><button type="submit" className={primaryButtonClassName} disabled={submitting}>{submitting ? "Submitting…" : "Submit for approval"}</button></div></form></FormDialog>;
}

export function ScopeReplacementDialog({ grant, onClose, onRequested }: { grant: AssignmentRole; onClose: () => void; onRequested: (receipt: PendingChangeReceipt) => void }) {
  const [scopes, setScopes] = useState<ScopeDraft[]>(() => (
    grant.scopes.length
      ? grant.scopes.map((scope) => ({ scopeType: scope.scopeType, scopeValue: scope.scopeValue }))
      : [newScope()]
  ));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      const receipt = await administrationApi.requestScopeReplacement(
        grant.id,
        scopes.map((scope) => ({ ...scope, scopeValue: scope.scopeValue.trim() })),
        String(form.get("reason") ?? "").trim(),
      );
      onRequested(receipt);
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <FormDialog
      title={`Replace scopes for ${grant.role.name}`}
      description="This is a full replacement. Review every scope below; omitted scopes will be removed only after separate approval."
      onClose={onClose}
    >
      <form className="grid gap-4" onSubmit={submit}>
        <ScopeEditor scopes={scopes} onChange={setScopes} />
        <Field label="Reason">
          <textarea name="reason" className={`${inputClassName} min-h-24`} minLength={5} maxLength={1000} required />
        </Field>
        {error ? <ErrorMessage error={error} /> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButtonClassName} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryButtonClassName} disabled={submitting}>{submitting ? "Submitting..." : "Submit replacement"}</button>
        </div>
      </form>
    </FormDialog>
  );
}

export function PermissionOverrideDialog({ assignment, permissions, onClose, onRequested }: { assignment: OfficialAssignment; permissions: Permission[]; onClose: () => void; onRequested: (receipt: PendingChangeReceipt) => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const endValue = String(form.get("endsAt") ?? "");
    setSubmitting(true);
    setError(null);
    try {
      const receipt = await administrationApi.requestPermissionOverride(assignment.id, {
        permissionId: String(form.get("permissionId") ?? ""),
        effect: String(form.get("effect")) as "ALLOW" | "DENY",
        scopeType: String(form.get("scopeType")) as ScopeType,
        scopeValue: String(form.get("scopeValue") ?? "").trim(),
        reason: String(form.get("reason") ?? "").trim(),
        startsAt: toIso(String(form.get("startsAt") ?? "")),
        ...(endValue ? { endsAt: toIso(endValue) } : {}),
      });
      onRequested(receipt);
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <FormDialog title="Request a permission override" description="Overrides are narrowly scoped exceptions. This request stays pending until a different authorized reviewer approves it." onClose={onClose}>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <Field label="Permission" className="sm:col-span-2"><select name="permissionId" className={inputClassName} defaultValue="" required><option value="" disabled>Select a permission</option>{permissions.map((permission) => <option key={permission.id} value={permission.id}>{permission.code} · {titleFromCode(permission.riskLevel)} risk</option>)}</select></Field>
        <Field label="Effect"><select name="effect" className={inputClassName} defaultValue="DENY"><option value="DENY">Deny</option><option value="ALLOW">Allow</option></select></Field>
        <Field label="Scope type"><select name="scopeType" className={inputClassName} defaultValue="BARANGAY">{scopeTypes.map((scope) => <option key={scope} value={scope}>{titleFromCode(scope)}</option>)}</select></Field>
        <Field label="Scope value"><input name="scopeValue" className={inputClassName} defaultValue="CURRENT" maxLength={160} required /></Field>
        <Field label="Starts at"><input name="startsAt" type="datetime-local" className={inputClassName} required /></Field>
        <Field label="Ends at (optional)"><input name="endsAt" type="datetime-local" className={inputClassName} /></Field>
        <Field label="Reason" className="sm:col-span-2"><textarea name="reason" className={`${inputClassName} min-h-24`} minLength={5} maxLength={500} required /></Field>
        {error ? <div className="sm:col-span-2"><ErrorMessage error={error} /></div> : null}
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className={secondaryButtonClassName} onClick={onClose}>Cancel</button><button type="submit" className={primaryButtonClassName} disabled={submitting}>{submitting ? "Submitting…" : "Submit for approval"}</button></div>
      </form>
    </FormDialog>
  );
}

function ScopeEditor({ scopes, onChange }: { scopes: ScopeDraft[]; onChange: (scopes: ScopeDraft[]) => void }) {
  function updateScope(index: number, values: Partial<ScopeDraft>) {
    onChange(scopes.map((scope, scopeIndex) => (
      scopeIndex === index ? { ...scope, ...values } : scope
    )));
  }

  return (
    <fieldset>
      <legend className={labelClassName}>Authority scopes</legend>
      <div className="grid gap-3">
        {scopes.map((scope, index) => (
          <div className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_1fr_auto]" key={index}>
            <Field label={`Scope ${index + 1} type`}>
              <select
                className={inputClassName}
                value={scope.scopeType}
                onChange={(event) => updateScope(index, { scopeType: event.target.value as ScopeType })}
              >
                {scopeTypes.map((scopeType) => <option key={scopeType} value={scopeType}>{titleFromCode(scopeType)}</option>)}
              </select>
            </Field>
            <Field label={`Scope ${index + 1} value`}>
              <input
                className={inputClassName}
                value={scope.scopeValue}
                onChange={(event) => updateScope(index, { scopeValue: event.target.value })}
                maxLength={160}
                required
              />
            </Field>
            <div className="flex items-end">
              <button
                type="button"
                className={secondaryButtonClassName}
                disabled={scopes.length === 1}
                onClick={() => onChange(scopes.filter((_, scopeIndex) => scopeIndex !== index))}
                aria-label={`Remove scope ${index + 1}`}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
      <button type="button" className={`${secondaryButtonClassName} mt-3`} onClick={() => onChange([...scopes, newScope()])}>
        Add scope
      </button>
    </fieldset>
  );
}

function FormDialog({ title, description, children, onClose }: { title: string; description: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/40 p-0 sm:p-6"><div role="dialog" aria-modal="true" className="mx-auto min-h-full w-full max-w-2xl bg-white p-5 sm:min-h-0 sm:rounded-xl"><div className="mb-5 flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold text-slate-950">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-600">{description}</p></div><button type="button" className={secondaryButtonClassName} onClick={onClose}>Close</button></div>{children}</div></div>;
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={className}><span className={labelClassName}>{label}</span>{children}</label>;
}
