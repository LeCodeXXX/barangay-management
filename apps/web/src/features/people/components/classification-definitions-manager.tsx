"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { ClassificationDefinition, ClassificationSensitivity } from "../types";
import { humanize } from "../utils";
import {
  ActionPanel,
  DefinitionList,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  Section,
  StatusBadge,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";

const sensitivities: ClassificationSensitivity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export function ClassificationDefinitionsManager() {
  const confirm = useConfirm();
  const [definitions, setDefinitions] = useState<ClassificationDefinition[]>([]);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDefinitions(await peopleApi.listClassificationDefinitions(includeInactive));
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => { void load(); }, [load]);

  async function createDefinition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    const description = String(values.get("description") ?? "").trim();
    setBusyId("create");
    setError(null);
    setMessage("");
    try {
      await peopleApi.createClassificationDefinition({
        code: String(values.get("code") ?? "").trim().toUpperCase(),
        name: String(values.get("name") ?? "").trim(),
        ...(description ? { description } : {}),
        sensitivity: values.get("sensitivity") as ClassificationSensitivity,
        requiresEvidence: values.get("requiresEvidence") === "on",
      });
      formElement.reset();
      setMessage("Classification definition created.");
      await load();
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setBusyId(null);
    }
  }

  async function updateDefinition(definition: ClassificationDefinition, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const description = String(values.get("description") ?? "").trim();
    setBusyId(definition.id);
    setError(null);
    setMessage("");
    try {
      await peopleApi.updateClassificationDefinition(definition.id, {
        name: String(values.get("name") ?? "").trim(),
        description: description || null,
        sensitivity: values.get("sensitivity") as ClassificationSensitivity,
        requiresEvidence: values.get("requiresEvidence") === "on",
        reason: String(values.get("reason") ?? "").trim(),
      });
      setMessage(`${definition.code} updated.`);
      await load();
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setBusyId(null);
    }
  }

  async function setActive(definition: ClassificationDefinition, active: boolean, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const verb = active ? "reactivate" : "deactivate";
    if (!(await confirm(`${humanize(verb)} ${definition.name}?`))) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    setBusyId(definition.id);
    setError(null);
    setMessage("");
    try {
      await peopleApi.setClassificationDefinitionActive(definition.id, active, reason);
      setMessage(`${definition.code} ${active ? "reactivated" : "deactivated"}.`);
      await load();
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Resident categories"
        description="Manage the resident categories used across barangay records. Category codes cannot be changed after creation."
        backHref="/people"
      />

      {message ? <div className="mb-5"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-5"><ErrorState error={error} onRetry={error.status === 403 ? undefined : () => void load()} /></div> : null}

      {error?.status === 403 ? null : (
        <Section title="Create definition" description="Use a stable uppercase code. Mark evidence as required only when verification policy needs it.">
          <ActionPanel summary="Add a classification definition">
            <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={createDefinition}>
              <label>
                <span className={labelClass}>Code</span>
                <input className={`${inputClass} uppercase`} name="code" minLength={3} maxLength={80} pattern="[A-Za-z][A-Za-z0-9_]{2,79}" required />
              </label>
              <label>
                <span className={labelClass}>Name</span>
                <input className={inputClass} name="name" minLength={2} maxLength={120} required />
              </label>
              <label>
                <span className={labelClass}>Sensitivity</span>
                <select className={inputClass} name="sensitivity" defaultValue="LOW" required>
                  {sensitivities.map((value) => <option key={value} value={value}>{humanize(value)}</option>)}
                </select>
              </label>
              <label className="flex min-h-10 items-center gap-2 self-end pb-2 text-sm text-slate-700">
                <input type="checkbox" name="requiresEvidence" /> Evidence required
              </label>
              <label className="sm:col-span-2 lg:col-span-4">
                <span className={labelClass}>Description (optional)</span>
                <textarea className={inputClass} name="description" maxLength={500} rows={3} />
              </label>
              <div className="sm:col-span-2 lg:col-span-4">
                <button className={primaryButtonClass} disabled={busyId !== null}>Create definition</button>
              </div>
            </form>
          </ActionPanel>
        </Section>
      )}

      {error?.status === 403 ? null : (
        <Section
          title="Definition catalog"
          description="Inactive definitions remain in history but cannot be assigned to residents."
          actions={(
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={includeInactive} onChange={(event) => setIncludeInactive(event.target.checked)} />
              Show inactive
            </label>
          )}
        >
          {loading ? <LoadingState label="Loading resident categories" /> : null}
          {!loading && definitions.length === 0 ? <EmptyState title="No definitions" description="Create the first controlled classification definition." /> : null}
          {!loading && definitions.length > 0 ? (
            <ul className="grid gap-4">
              {definitions.map((definition) => (
                <li key={definition.id} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-slate-950">{definition.name}</h3>
                        <StatusBadge status={definition.active ? "ACTIVE" : "INACTIVE"} />
                      </div>
                      <div className="flex shrink-0 flex-wrap items-start justify-end gap-2">
                      <EditDefinition definition={definition} busy={busyId !== null} onSubmit={updateDefinition} />
                      <SetDefinitionActive definition={definition} busy={busyId !== null} onSubmit={setActive} />
                      </div>
                    </div>
                    <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Description</p>
                      <p className="mt-1 text-sm leading-6 text-slate-700">{definition.description || "No description provided."}</p>
                    </div>
                    <div className="mt-4 w-full">
                      <DefinitionList className="w-full lg:grid-cols-3" items={[
                        { label: "Code", value: definition.code },
                        { label: "Sensitivity", value: humanize(definition.sensitivity) },
                        { label: "Evidence", value: definition.requiresEvidence ? "Required" : "Not required" },
                      ]} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </Section>
      )}
    </div>
  );
}

function EditDefinition({ definition, busy, onSubmit }: {
  definition: ClassificationDefinition;
  busy: boolean;
  onSubmit: (definition: ClassificationDefinition, event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <ActionPanel summary="Edit definition">
      <form className="space-y-3" onSubmit={(event) => void onSubmit(definition, event)}>
        <label><span className={labelClass}>Name</span><input className={inputClass} name="name" defaultValue={definition.name} minLength={2} maxLength={120} required /></label>
        <label><span className={labelClass}>Description</span><textarea className={inputClass} name="description" defaultValue={definition.description ?? ""} maxLength={500} rows={2} /></label>
        <label><span className={labelClass}>Sensitivity</span><select className={inputClass} name="sensitivity" defaultValue={definition.sensitivity}>{sensitivities.map((value) => <option key={value} value={value}>{humanize(value)}</option>)}</select></label>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="requiresEvidence" defaultChecked={definition.requiresEvidence} /> Evidence required</label>
        <label><span className={labelClass}>Reason for change</span><textarea className={inputClass} name="reason" minLength={5} maxLength={500} rows={2} required /></label>
        <button className={secondaryButtonClass} disabled={busy}>Save changes</button>
      </form>
    </ActionPanel>
  );
}

function SetDefinitionActive({ definition, busy, onSubmit }: {
  definition: ClassificationDefinition;
  busy: boolean;
  onSubmit: (definition: ClassificationDefinition, active: boolean, event: FormEvent<HTMLFormElement>) => void;
}) {
  const active = !definition.active;
  return (
    <ActionPanel summary={active ? "Reactivate" : "Deactivate"} danger={!active}>
      <form className="space-y-3" onSubmit={(event) => void onSubmit(definition, active, event)}>
        <label><span className={labelClass}>Reason</span><textarea className={inputClass} name="reason" minLength={5} maxLength={500} rows={2} required /></label>
        <button className={active ? secondaryButtonClass : dangerButtonClass} disabled={busy}>{active ? "Reactivate" : "Deactivate"}</button>
      </form>
    </ActionPanel>
  );
}
