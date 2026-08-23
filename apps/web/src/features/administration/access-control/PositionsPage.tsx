"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { administrationApi } from "../api";
import type { Position, Role } from "../types";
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

export function PositionsPage() {
  const [positions, setPositions] = useState<Position[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Position | null>(null);
  const [action, setAction] = useState<ReasonAction | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextPositions, nextRoles] = await Promise.all([
        administrationApi.listPositions(),
        administrationApi.listRoles(),
      ]);
      setPositions(nextPositions);
      setRoles(nextRoles);
    } catch (caughtError) {
      setError(caughtError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function changeActive(position: Position) {
    const active = !position.active;
    setAction({
      title: `${active ? "Reactivate" : "Deactivate"} position`,
      description: active
        ? "The position becomes available for new official assignments. It grants no authority by itself."
        : "Deactivation is blocked while pending, active, or suspended assignments still use this position.",
      confirmLabel: active ? "Reactivate position" : "Deactivate position",
      destructive: !active,
      onConfirm: async (reason) => {
        await administrationApi.setPositionActive(position.id, active, reason);
        setNotice(`Position ${position.code} was ${active ? "reactivated" : "deactivated"}.`);
        await load();
      },
    });
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Positions and default roles"
        description="Positions describe an official function. Default roles are recommendations for new assignments; position membership never grants permissions on its own."
        action={<button type="button" className={primaryButtonClassName} onClick={() => setShowCreate((current) => !current)}>{showCreate ? "Close form" : "Create position"}</button>}
      />
      {notice ? <SuccessMessage>{notice}</SuccessMessage> : null}
      {showCreate ? <div className="fixed inset-0 z-50 flex min-h-screen items-center justify-center bg-slate-950/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}><div className="modal-scrollbar max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-label="Create position"><CreatePositionForm onCreated={async () => { setShowCreate(false); setNotice("Position created."); await load(); }} /></div></div> : null}
      {error ? <ErrorMessage error={error} /> : null}
      {loading ? <Panel><LoadingState label="Loading positions…" /></Panel> : null}
      {!loading && positions.length === 0 ? <Panel><EmptyState title="No positions found" description="Create a position before preparing official assignments." /></Panel> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {positions.map((position) => (
          <Panel key={position.id} className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-950">{position.name}</h2><StatusBadge value={position.active ? "ACTIVE" : "DISABLED"} /></div><p className="mt-1 font-mono text-xs text-slate-500">{position.code}</p></div>
            </div>
            {position.description ? <p className="mt-3 text-sm leading-6 text-slate-600">{position.description}</p> : null}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Default roles</p>
              <div className="mt-2 flex min-h-7 flex-wrap gap-2">{position.defaultRoles.length ? position.defaultRoles.map(({ role }) => <span key={role.id} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700">{role.name}</span>) : <span className="text-sm text-slate-500">No defaults</span>}</div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {position.active ? <button type="button" className={secondaryButtonClassName} onClick={() => setEditing(position)}>Set default roles</button> : null}
              <button type="button" className={secondaryButtonClassName} onClick={() => changeActive(position)}>{position.active ? "Deactivate" : "Reactivate"}</button>
            </div>
          </Panel>
        ))}
      </div>
      {editing ? <DefaultRolesDialog position={editing} roles={roles.filter((role) => role.active)} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); setNotice("Default roles updated. Existing assignments were not changed."); await load(); }} /> : null}
      <ReasonDialog action={action} onClose={() => setAction(null)} />
    </div>
  );
}

function CreatePositionForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      await administrationApi.createPosition({
        code: String(form.get("code") ?? "").trim().toUpperCase(),
        name: String(form.get("name") ?? "").trim(),
        description: String(form.get("description") ?? "").trim() || undefined,
      });
      await onCreated();
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <Panel className="p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-slate-950">New position</h2>
      <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={submit}>
        <Field label="Position code"><input name="code" className={inputClassName} pattern="[A-Z][A-Z0-9_]{2,79}" placeholder="BARANGAY_SECRETARY" required /></Field>
        <Field label="Position name"><input name="name" className={inputClassName} minLength={2} maxLength={120} required /></Field>
        <Field label="Description" className="md:col-span-2"><textarea name="description" className={`${inputClassName} min-h-24`} maxLength={500} /></Field>
        {error ? <div className="md:col-span-2"><ErrorMessage error={error} /></div> : null}
        <div className="md:col-span-2"><button type="submit" className={primaryButtonClassName} disabled={submitting}>{submitting ? "Creating…" : "Create position"}</button></div>
      </form>
    </Panel>
  );
}

function DefaultRolesDialog({ position, roles, onClose, onSaved }: { position: Position; roles: Role[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [selected, setSelected] = useState(() => new Set(position.defaultRoles.map(({ role }) => role.id)));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await administrationApi.replacePositionDefaults(position.id, [...selected]);
      await onSaved();
    } catch (caughtError) {
      setError(caughtError);
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="default-role-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-xl bg-white p-5 sm:rounded-xl">
        <h2 id="default-role-title" className="text-lg font-semibold text-slate-950">Default roles for {position.name}</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">This replaces the full default set. Existing assignments remain unchanged.</p>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {roles.map((role) => <label key={role.id} className="flex min-h-12 items-center gap-3 px-3 py-2 text-sm text-slate-800"><input type="checkbox" className="size-4 accent-emerald-700" checked={selected.has(role.id)} onChange={(event) => setSelected((current) => { const next = new Set(current); if (event.target.checked) next.add(role.id); else next.delete(role.id); return next; })} /><span><span className="font-medium">{role.name}</span><span className="ml-2 font-mono text-xs text-slate-500">{role.code}</span></span></label>)}
            {roles.length === 0 ? <p className="p-4 text-sm text-slate-600">No active roles are available.</p> : null}
          </div>
          {error ? <ErrorMessage error={error} /> : null}
          <div className="flex justify-end gap-2"><button type="button" className={secondaryButtonClassName} onClick={onClose} disabled={submitting}>Cancel</button><button type="submit" className={primaryButtonClassName} disabled={submitting}>{submitting ? "Saving…" : "Save defaults"}</button></div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={className}><span className={labelClassName}>{label}</span>{children}</label>;
}
