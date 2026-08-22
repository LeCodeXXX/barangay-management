"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { ResidencyAssessment } from "../types";
import { formatDateTime, humanize } from "../utils";
import {
  ActionPanel,
  DefinitionList,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  Section,
  StatusBadge,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "./people-ui";

export function ResidencyAssessmentsPanel({ personId, canAssess }: { personId: string; canAssess: boolean }) {
  const [assessments, setAssessments] = useState<ResidencyAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAssessments(await peopleApi.listResidencyAssessments(personId));
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setLoading(false);
    }
  }, [personId]);

  useEffect(() => { void load(); }, [load]);

  async function submitAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    const result = values.get("result") as ResidencyAssessment["result"];
    const notes = String(values.get("notes") ?? "").trim();
    const effect = result === "CONFIRMED_NON_RESIDENT"
      ? "This confirms that the person is not currently a resident."
      : "This records that the available evidence is insufficient.";
    if (!window.confirm(`${effect} Continue?`)) return;

    setBusy(true);
    setError(null);
    setMessage("");
    try {
      await peopleApi.createNonresidentAssessment(personId, {
        result,
        reasonCode: String(values.get("reasonCode") ?? "").trim(),
        ...(notes ? { notes } : {}),
      });
      formElement.reset();
      setMessage("Residency assessment recorded.");
      await load();
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section
      title="Residency assessments"
      description="Record formal non-resident findings separately from the person's identity record. Registration-linked decisions are deferred until the API exposes the request details needed for safe review."
    >
      {message ? <div className="mb-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} onRetry={error.status === 403 ? undefined : () => void load()} compact /></div> : null}
      {loading ? <LoadingState label="Loading residency assessments" /> : null}
      {!loading && !error && assessments.length === 0 ? <EmptyState title="No residency assessments" description="No formal non-resident finding has been recorded for this person." /> : null}
      {!loading && !error && assessments.length > 0 ? (
        <ul className="mb-5 divide-y divide-slate-200 border-y border-slate-200">
          {assessments.map((assessment) => (
            <li key={assessment.id} className="py-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <StatusBadge status={assessment.result} />
                <span className="text-sm text-slate-600">{formatDateTime(assessment.assessedAt)}</span>
              </div>
              <DefinitionList items={[
                { label: "Reason code", value: humanize(assessment.reasonCode) },
                { label: "Notes", value: assessment.notes },
                { label: "Registration request", value: assessment.registrationRequestId },
              ]} />
            </li>
          ))}
        </ul>
      ) : null}

      {!error && canAssess ? (
        <ActionPanel summary="Record a non-resident assessment">
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitAssessment}>
            <label>
              <span className={labelClass}>Result</span>
              <select className={inputClass} name="result" defaultValue="INSUFFICIENT_EVIDENCE" required>
                <option value="INSUFFICIENT_EVIDENCE">Insufficient evidence</option>
                <option value="CONFIRMED_NON_RESIDENT">Confirmed non-resident</option>
              </select>
            </label>
            <label>
              <span className={labelClass}>Reason code</span>
              <input className={inputClass} name="reasonCode" minLength={2} maxLength={80} required />
            </label>
            <label className="sm:col-span-2">
              <span className={labelClass}>Notes (optional)</span>
              <textarea className={inputClass} name="notes" maxLength={1000} rows={3} />
            </label>
            <div className="sm:col-span-2">
              <button className={primaryButtonClass} disabled={busy}>Record assessment</button>
            </div>
          </form>
        </ActionPanel>
      ) : null}
      {!error && !canAssess ? <Notice kind="info">New non-resident findings can only be recorded for an active person who is not currently an active resident.</Notice> : null}
    </Section>
  );
}
