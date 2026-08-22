"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { administrationApi } from "../api";
import { titleFromCode } from "../format";
import type { PendingChangeReceipt, Permission, PermissionEffect, Role } from "../types";
import {
  EmptyState,
  ErrorMessage,
  LoadingState,
  PageHeading,
  Panel,
  ReasonDialog,
  type ReasonAction,
  StatusBadge,
  SuccessMessage,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "../ui";

export function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [action, setAction] = useState<ReasonAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextRoles, nextPermissions] = await Promise.all([
        administrationApi.listRoles(),
        administrationApi.listPermissions(),
      ]);
      setRoles(nextRoles);
      setPermissions(nextPermissions);
    } catch (caughtError) {
      setError(caughtError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function changeActive(role: Role) {
    const active = !role.active;
    setAction({
      title: `${active ? "Reactivate" : "Deactivate"} role`,
      description: active
        ? "The role becomes available for future access assignments. Existing authority is not created automatically."
        : "Deactivation is blocked until the role is removed from active grants and position defaults.",
      confirmLabel: active ? "Reactivate role" : "Deactivate role",
      destructive: !active,
      onConfirm: async (reason) => {
        await administrationApi.setRoleActive(role.id, active, reason);
        setNotice(`Role ${role.code} was ${active ? "reactivated" : "deactivated"}.`);
        await load();
      },
    });
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Roles and permissions"
        description="Define reusable authority bundles. Permission replacements are submitted for independent approval and do not take effect when requested."
        action={<button type="button" className={primaryButtonClassName} onClick={() => setShowCreate((current) => !current)}>{showCreate ? "Close form" : "Create role"}</button>}
      />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
      {showCreate ? <CreateRoleForm onCreated={async () => { setShowCreate(false); setNotice("Role created."); await load(); }} /> : null}
      {error ? <ErrorMessage error={error} /> : null}
      {loading ? <Panel><LoadingState label="Loading roles and permissions…" /></Panel> : null}
      {!loading && roles.length === 0 ? <Panel><EmptyState title="No roles found" description="Create the first role definition to begin assigning scoped authority." /></Panel> : null}
      <div className="space-y-3">
        {roles.map((role) => (
          <Panel key={role.id} className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-slate-950">{role.name}</h2>
                  <StatusBadge value={role.active ? "ACTIVE" : "DISABLED"} />
                  {role.requiresMfa ? <StatusBadge value="MFA REQUIRED" /> : null}
                </div>
                <p className="mt-1 font-mono text-xs text-slate-500">{role.code}</p>
                {role.description ? <p className="mt-2 text-sm leading-6 text-slate-600">{role.description}</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {role.active ? <button type="button" className={secondaryButtonClassName} onClick={() => setEditingRole(role)}>Change permissions</button> : null}
                <button type="button" className={secondaryButtonClassName} onClick={() => changeActive(role)}>{role.active ? "Deactivate" : "Reactivate"}</button>
              </div>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current permissions ({role.permissions.length})</p>
              {role.permissions.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {role.permissions.map(({ effect, permission }) => (
                    <span key={permission.id} className={`rounded-md border px-2 py-1 text-xs ${effect === "DENY" ? "border-red-200 bg-red-50 text-red-800" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
                      {effect === "DENY" ? "Deny " : ""}{permission.code}
                    </span>
                  ))}
                </div>
              ) : <p className="mt-2 text-sm text-slate-500">No permissions assigned.</p>}
            </div>
          </Panel>
        ))}
      </div>
      {editingRole ? <PermissionEditor role={editingRole} permissions={permissions} onClose={() => setEditingRole(null)} onRequested={(receipt) => { setEditingRole(null); setNotice(`Permission replacement submitted. Request ID: ${receipt.id}. A different authorized approver must approve it before it takes effect.`); }} /> : null}
      <ReasonDialog action={action} onClose={() => setAction(null)} />
    </div>
  );
}

function CreateRoleForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      await administrationApi.createRole({
        code: String(form.get("code") ?? "").trim().toUpperCase(),
        name: String(form.get("name") ?? "").trim(),
        description: String(form.get("description") ?? "").trim() || undefined,
        requiresMfa: form.get("requiresMfa") === "on",
      });
      await onCreated();
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <Panel className="p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-slate-950">New role</h2>
      <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={submit}>
        <Field label="Role code"><input name="code" className={inputClassName} pattern="[A-Z][A-Z0-9_]{2,79}" placeholder="BARANGAY_CLERK" required /></Field>
        <Field label="Role name"><input name="name" className={inputClassName} minLength={2} maxLength={120} required /></Field>
        <Field label="Description" className="md:col-span-2"><textarea name="description" className={`${inputClassName} min-h-24`} maxLength={500} /></Field>
        <label className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-700 md:col-span-2"><input name="requiresMfa" type="checkbox" className="size-4 accent-emerald-700" /> Require fresh MFA for every permission inherited from this role</label>
        {error ? <div className="md:col-span-2"><ErrorMessage error={error} /></div> : null}
        <div className="md:col-span-2"><button type="submit" className={primaryButtonClassName} disabled={submitting}>{submitting ? "Creating…" : "Create role"}</button></div>
      </form>
    </Panel>
  );
}

function PermissionEditor({ role, permissions, onClose, onRequested }: {
  role: Role;
  permissions: Permission[];
  onClose: () => void;
  onRequested: (receipt: PendingChangeReceipt) => void;
}) {
  const initial = useMemo(() => new Map(role.permissions.map((item) => [item.permission.id, item.effect])), [role]);
  const [selection, setSelection] = useState<Map<string, PermissionEffect>>(initial);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const modules = useMemo(() => [...new Set(permissions.map((permission) => permission.module))], [permissions]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const receipt = await administrationApi.requestRolePermissions(
        role.id,
        [...selection].map(([permissionId, effect]) => ({ permissionId, effect })),
        reason.trim(),
      );
      onRequested(receipt);
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  function update(permissionId: string, effect: "" | PermissionEffect) {
    setSelection((current) => {
      const next = new Map(current);
      if (!effect) next.delete(permissionId); else next.set(permissionId, effect);
      return next;
    });
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/40 p-0 sm:p-6">
      <div role="dialog" aria-modal="true" aria-labelledby="permission-editor-title" className="mx-auto min-h-full w-full max-w-4xl bg-white p-5 sm:min-h-0 sm:rounded-xl">
        <div className="flex items-start justify-between gap-4">
          <div><h2 id="permission-editor-title" className="text-lg font-semibold text-slate-950">Replace permissions for {role.name}</h2><p className="mt-1 text-sm text-slate-600">Choose the complete desired permission set. Approval applies it as a full replacement.</p></div>
          <button type="button" className={secondaryButtonClassName} onClick={onClose}>Close</button>
        </div>
        <form className="mt-5 space-y-5" onSubmit={submit}>
          {modules.map((module) => (
            <fieldset key={module} className="rounded-lg border border-slate-200">
              <legend className="ml-3 px-2 text-sm font-semibold text-slate-800">{titleFromCode(module)}</legend>
              <div className="divide-y divide-slate-100">
                {permissions.filter((permission) => permission.module === module).map((permission) => (
                  <div key={permission.id} className="grid gap-2 p-3 sm:grid-cols-[1fr_9rem] sm:items-center">
                    <div><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs font-medium text-slate-900">{permission.code}</span><StatusBadge value={permission.riskLevel} /></div><p className="mt-1 text-xs leading-5 text-slate-600">{permission.description}</p></div>
                    <select className={inputClassName} aria-label={`Effect for ${permission.code}`} value={selection.get(permission.id) ?? ""} onChange={(event) => update(permission.id, event.target.value as "" | PermissionEffect)}><option value="">Not assigned</option><option value="ALLOW">Allow</option><option value="DENY">Deny</option></select>
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
          <Field label="Reason for permission replacement"><textarea className={`${inputClassName} min-h-24`} value={reason} onChange={(event) => setReason(event.target.value)} minLength={5} maxLength={1000} required /></Field>
          {error ? <ErrorMessage error={error} /> : null}
          <div className="flex justify-end gap-2"><button type="button" className={secondaryButtonClassName} onClick={onClose} disabled={submitting}>Cancel</button><button type="submit" className={primaryButtonClassName} disabled={submitting || reason.trim().length < 5}>{submitting ? "Submitting…" : "Submit for approval"}</button></div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={className}><span className={labelClassName}>{label}</span>{children}</label>;
}
