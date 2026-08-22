"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { ClassificationDefinition, PersonClassification } from "../types";
import { formatDate, humanize, todayDateInput } from "../utils";
import {
  ActionPanel,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  Section,
  StatusBadge,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";

export function ClassificationsPanel({ personId }: { personId: string }) {
  const [items, setItems] = useState<PersonClassification[]>([]);
  const [definitions, setDefinitions] = useState<ClassificationDefinition[]>([]);
  const [definitionsDenied, setDefinitionsDenied] = useState(false);
  const [includeHistory, setIncludeHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const assignments = await peopleApi.listClassifications(personId, includeHistory);
      setItems(assignments);
      try {
        setDefinitions(await peopleApi.listClassificationDefinitions());
        setDefinitionsDenied(false);
      } catch (failure) {
        const definitionError = getPeopleError(failure);
        if (definitionError.status === 403) setDefinitionsDenied(true);
        else throw definitionError;
      }
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [includeHistory, personId]);

  useEffect(() => { void load(); }, [load]);

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const validUntil = String(form.get("validUntil") ?? "");
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.assignClassification(personId, {
        classificationId: String(form.get("classificationId")),
        validFrom: String(form.get("validFrom")),
        ...(validUntil ? { validUntil } : {}),
      });
      formElement.reset();
      setMessage("Classification assigned as pending. A different authorized staff member must verify it.");
      await load();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function action(item: PersonClassification, name: "verify" | "revoke", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (name === "revoke" && !window.confirm(`Revoke ${item.classification.name}?`)) return;
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.classificationAction(item.id, name, reason);
      setMessage(`Classification ${name === "verify" ? "verified" : "revoked"}.`);
      await load();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function upload(item: PersonClassification, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    for (const key of ["issuedAt", "expiresAt"]) {
      if (!String(form.get(key) ?? "").trim()) form.delete(key);
    }
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.uploadClassificationEvidence(item.id, form);
      setMessage("Evidence uploaded. Only safe metadata is shown here.");
      await load();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  return (
    <Section
      title="Resident classifications"
      description="Assignments begin as pending. Evidence-required classifications must have usable evidence before independent verification."
      actions={<label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={includeHistory} onChange={(event) => setIncludeHistory(event.target.checked)} /> Show history</label>}
    >
      {message ? <div className="mb-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} onRetry={error.status === 403 ? undefined : () => void load()} compact /></div> : null}
      {definitionsDenied && !error ? <div className="mb-4"><Notice kind="warning">Your assignment permission does not include access to the classification-definition catalog. Enter a known active definition ID to assign one.</Notice></div> : null}
      {loading ? <LoadingState label="Loading classifications" /> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="No classifications" description="There are no current classification assignments for this resident." /> : null}
      {!loading && items.length ? (
        <ul className="mb-5 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-lg border border-slate-200 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-950">{item.classification.name}</p><StatusBadge status={item.status} /></div>
                  <p className="mt-1 text-sm text-slate-600">{item.classification.code} · {humanize(item.classification.sensitivity)} sensitivity · Valid {formatDate(item.validFrom)}{item.validUntil ? ` to ${formatDate(item.validUntil)}` : " with no recorded end"}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.classification.requiresEvidence ? "Evidence required" : "Evidence not required"} · {item.evidence.length} evidence record(s)</p>
                </div>
                {(item.status === "PENDING" || item.status === "VERIFIED") ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {item.status === "PENDING" ? <EvidenceUpload item={item} busy={busy} onSubmit={upload} /> : null}
                    {item.status === "PENDING" ? <ReasonAction summary="Verify" item={item} action="verify" busy={busy} onSubmit={action} /> : null}
                    <ReasonAction summary="Revoke" item={item} action="revoke" busy={busy} onSubmit={action} danger />
                  </div>
                ) : null}
              </div>
              {item.evidence.length ? (
                <ul className="mt-3 divide-y divide-slate-200 border-t border-slate-200 text-sm">
                  {item.evidence.map((evidence) => (
                    <li className="py-2 text-slate-600" key={evidence.id}>{evidence.evidenceType} · {evidence.originalFileName} · {Math.ceil(evidence.fileSize / 1024)} KB · {evidence.status}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {error?.status === 403 ? null : (
        <ActionPanel summary="Assign a classification">
          <form className="grid gap-4 sm:grid-cols-3" onSubmit={assign}>
            <label className="sm:col-span-3"><span className={labelClass}>Classification</span>{definitions.length ? <select className={inputClass} name="classificationId" required><option value="">Select definition</option>{definitions.map((definition) => <option key={definition.id} value={definition.id}>{definition.name} ({definition.code})</option>)}</select> : <input className={inputClass} name="classificationId" required placeholder="Active classification definition UUID" />}</label>
            <label><span className={labelClass}>Valid from</span><input className={inputClass} name="validFrom" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label>
            <label><span className={labelClass}>Valid until (optional)</span><input className={inputClass} name="validUntil" type="date" /></label>
            <div className="flex items-end"><button className={primaryButtonClass} disabled={busy}>Assign pending</button></div>
          </form>
        </ActionPanel>
      )}
    </Section>
  );
}

function ReasonAction({ summary, item, action, busy, onSubmit, danger = false }: {
  summary: string; item: PersonClassification; action: "verify" | "revoke"; busy: boolean; danger?: boolean;
  onSubmit: (item: PersonClassification, action: "verify" | "revoke", event: FormEvent<HTMLFormElement>) => void;
}) {
  return <ActionPanel summary={summary} danger={danger}><form className="min-w-56 space-y-3" onSubmit={(event) => void onSubmit(item, action, event)}><label><span className={labelClass}>Reason</span><textarea className={inputClass} name="reason" minLength={5} maxLength={500} rows={2} required /></label><button className={secondaryButtonClass} disabled={busy}>Confirm</button></form></ActionPanel>;
}

function EvidenceUpload({ item, busy, onSubmit }: {
  item: PersonClassification; busy: boolean;
  onSubmit: (item: PersonClassification, event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <ActionPanel summary="Add evidence">
      <form className="min-w-64 space-y-3" onSubmit={(event) => void onSubmit(item, event)}>
        <label><span className={labelClass}>Evidence type</span><input className={inputClass} name="evidenceType" minLength={2} maxLength={80} required /></label>
        <label><span className={labelClass}>Issuing authority</span><input className={inputClass} name="issuingAuthority" maxLength={120} /></label>
        <label><span className={labelClass}>Masked document number</span><input className={inputClass} name="maskedDocumentNumber" maxLength={80} /></label>
        <label><span className={labelClass}>Issued date (optional)</span><input className={inputClass} name="issuedAt" type="date" max={todayDateInput()} /></label>
        <label><span className={labelClass}>Expiry date (optional)</span><input className={inputClass} name="expiresAt" type="date" /></label>
        <label><span className={labelClass}>File</span><input className={inputClass} name="file" type="file" accept="application/pdf,image/jpeg,image/png" required /></label>
        <button className={secondaryButtonClass} disabled={busy}>Upload evidence</button>
      </form>
    </ActionPanel>
  );
}
