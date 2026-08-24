"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { RegistrationDetail as RegistrationRecord, ResidencyAssessment } from "../types";
import { formatAddress, formatDate, formatDateTime, humanize, personDisplayName } from "../utils";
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

export function RegistrationDetail({ requestId }: { requestId: string }) {
  const confirm = useConfirm();
  const [record, setRecord] = useState<RegistrationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setRecord(await peopleApi.getRegistration(requestId)); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [requestId]);

  useEffect(() => { void load(); }, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      await action();
      setMessage(success);
      await load();
      return true;
    } catch (failure) {
      setError(getPeopleError(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function uploadEvidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    for (const key of ["issuingAuthority", "maskedDocumentNumber"]) {
      if (!String(form.get(key) ?? "").trim()) form.delete(key);
    }
    if (await run(() => peopleApi.uploadRegistrationEvidence(requestId, form), "Supporting evidence uploaded.")) formElement.reset();
  }

  async function submitRequest() {
    if (!(await confirm("Submit this registration for independent review?"))) return;
    await run(() => peopleApi.submitRegistration(requestId), "Registration submitted for review.");
  }

  async function decide(decision: "approve" | "reject", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const notes = String(values.get("notes") ?? "").trim();
    if (!(await confirm(`${decision === "approve" ? "Approve" : "Reject"} this resident registration?`))) return;
    await run(() => peopleApi.decideRegistration(requestId, decision, {
      reasonCode: String(values.get("reasonCode") ?? "").trim(),
      ...(notes ? { notes } : {}),
    }), `Registration ${decision === "approve" ? "approved" : "rejected"}.`);
  }

  async function assess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!record) return;
    const values = new FormData(event.currentTarget);
    const result = String(values.get("result")) as ResidencyAssessment["result"];
    const notes = String(values.get("notes") ?? "").trim();
    if (!(await confirm(result === "CONFIRMED_NON_RESIDENT"
      ? "Confirm this person is not currently a barangay resident and reject this registration?"
      : "Record that the available residency evidence is insufficient?"))) return;
    await run(() => peopleApi.createNonresidentAssessment(record.applicantPerson.id, {
      registrationRequestId: requestId,
      result,
      reasonCode: String(values.get("reasonCode") ?? "").trim(),
      ...(notes ? { notes } : {}),
    }), "Registration-linked residency assessment recorded.");
  }

  if (loading) return <LoadingState label="Loading registration review" />;
  if (error && !record) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!record) return null;
  const evidenceOpen = record.status === "DRAFT" || record.status === "SUBMITTED" || record.status === "UNDER_REVIEW";

  return (
    <div>
      <PageHeader title="Resident registration review" description={personDisplayName(record.applicantPerson)} backHref="/people/registrations" actions={<StatusBadge status={record.status} />} />
      {message ? <div className="mb-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} compact /></div> : null}
      {error?.code === "SEPARATION_OF_DUTIES" ? <div className="mb-4"><Notice kind="warning">A different authorized staff member must review a registration submitted by you.</Notice></div> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <Section
          title="Overview"
          description="Applicant identity and proposed residency details."
          featured
          actions={<Link className={secondaryButtonClass} href={`/people/${record.applicantPerson.id}`}>Open person</Link>}
        >
          <div className="mb-5 flex flex-wrap gap-2">
            <StatusBadge status={record.applicantPerson.status} />
            {record.applicantPerson.residentProfile ? <StatusBadge status={`RESIDENT_${record.applicantPerson.residentProfile.status}`} /> : <span className="text-sm text-slate-500">Non-resident</span>}
          </div>
          <DefinitionList highlighted items={[
            { label: "Applicant", value: <Link className="font-semibold text-emerald-700 hover:underline" href={`/people/${record.applicantPerson.id}`}>{personDisplayName(record.applicantPerson)}</Link> },
            { label: "Birth date", value: formatDate(record.applicantPerson.birthDate) },
            { label: "Sex at birth", value: record.applicantPerson.sexAtBirth ? humanize(record.applicantPerson.sexAtBirth) : null },
            { label: "Resident since", value: formatDate(record.residentSince) },
            { label: "Proposed address", value: formatAddress(record.proposedAddress) },
            { label: "Household", value: record.proposedHousehold ? `${record.proposedHousehold.householdNumber} (${humanize(record.proposedHousehold.status)})` : "No household proposed" },
            { label: "Household relationship", value: record.proposedHouseholdRelationship ? humanize(record.proposedHouseholdRelationship) : null },
            { label: "Linked account", value: record.account?.id },
            { label: "Account readiness", value: record.account ? `${humanize(record.account.status)} · identity ${humanize(record.account.identityStatus)}` : "No account attached" },
          ]} />
        </Section>
        <aside className="rounded-lg border border-slate-200 p-4">
          <h2 className="font-semibold text-slate-950">Request history</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <Detail label="Channel" value={humanize(record.submissionChannel)} />
            <Detail label="Submitted" value={formatDateTime(record.submittedAt)} />
            <Detail label="Submitted by" value={record.submittedByAccountId} />
            <Detail label="Assigned reviewer" value={record.reviewedByAccountId} />
            <Detail label="Reviewed" value={formatDateTime(record.reviewedAt)} />
            <Detail label="Decision reason" value={record.decisionReasonCode} />
            <Detail label="Review notes" value={record.reviewNotes} />
          </dl>
        </aside>
      </div>

      <section className="mt-5 rounded-lg border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div><h2 className="text-lg font-semibold text-slate-950">Evidence metadata</h2><p className="mt-1 text-sm text-slate-600">Add supporting evidence while the request remains open.</p></div>
          {evidenceOpen ? <EvidenceUpload busy={busy} onSubmit={uploadEvidence} /> : null}
        </div>
        {record.evidence.length === 0 ? <div className="mt-4"><EmptyState title="No evidence attached" description="Confirm that the available records are sufficient before deciding." /></div> : <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">{record.evidence.map((item) => <li className="py-3 text-sm" key={item.id}><div className="flex flex-wrap items-center gap-2"><p className="font-medium text-slate-900">{item.evidenceType}</p><StatusBadge status={item.status} /></div><p className="mt-1 break-all text-slate-600">{item.originalFileName} · {Math.ceil(item.fileSize / 1024)} KB</p><p className="mt-1 text-xs text-slate-500">{item.issuingAuthority ?? "No issuing authority"} · {item.maskedDocumentNumber ?? "No document number"}</p></li>)}</ul>}
      </section>

      {record.status === "DRAFT" ? <div className="mt-5"><button className={primaryButtonClass} disabled={busy} onClick={() => void submitRequest()}>{busy ? "Submitting…" : "Submit for review"}</button></div> : null}
      {record.status === "SUBMITTED" ? <div className="mt-5"><button className={primaryButtonClass} disabled={busy} onClick={() => void run(() => peopleApi.startRegistrationReview(requestId), "Registration review started.")}>{busy ? "Starting…" : "Start review"}</button></div> : null}
      {record.status === "UNDER_REVIEW" ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          <DecisionForm decision="approve" busy={busy} onSubmit={decide} />
          <DecisionForm decision="reject" busy={busy} onSubmit={decide} />
          <NonresidentDecision busy={busy} onSubmit={assess} />
        </div>
      ) : null}

      {record.assessments.length ? <section className="mt-5 rounded-lg border border-slate-200 p-4"><h2 className="font-semibold text-slate-950">Residency assessments</h2><ul className="mt-2 divide-y divide-slate-200">{record.assessments.map((assessment) => <li className="py-3 text-sm" key={assessment.id}><div className="flex flex-wrap items-center gap-2"><StatusBadge status={assessment.result} /><span className="text-slate-500">{formatDateTime(assessment.assessedAt)}</span></div><p className="mt-1 text-slate-700">{humanize(assessment.reasonCode)}{assessment.notes ? ` · ${assessment.notes}` : ""}</p></li>)}</ul></section> : null}
    </div>
  );
}

function EvidenceUpload({ busy, onSubmit }: { busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <ActionPanel summary="Upload evidence" modal>
      <form className="grid min-w-64 gap-3" onSubmit={(event) => void onSubmit(event)}>
        <label><span className={labelClass}>Evidence type</span><input className={inputClass} name="evidenceType" minLength={2} maxLength={80} required /></label>
        <label><span className={labelClass}>Issuing authority</span><input className={inputClass} name="issuingAuthority" maxLength={120} /></label>
        <label><span className={labelClass}>Masked document number</span><input className={inputClass} name="maskedDocumentNumber" maxLength={80} /></label>
        <label><span className={labelClass}>PDF, JPEG, or PNG</span><input className={inputClass} name="file" type="file" accept="application/pdf,image/jpeg,image/png" required /></label>
        <button className={primaryButtonClass} disabled={busy}>Upload evidence</button>
      </form>
    </ActionPanel>
  );
}

function DecisionForm({ decision, busy, onSubmit }: { decision: "approve" | "reject"; busy: boolean; onSubmit: (decision: "approve" | "reject", event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary={decision === "approve" ? "Approve resident registration" : "Reject registration"} danger={decision === "reject"}><form className="space-y-3" onSubmit={(event) => void onSubmit(decision, event)}><label><span className={labelClass}>Decision reason code</span><input className={inputClass} name="reasonCode" minLength={2} maxLength={80} defaultValue={decision === "approve" ? "RESIDENCY_VERIFIED" : "REGISTRATION_REJECTED"} required /></label><label><span className={labelClass}>Review notes</span><textarea className={inputClass} name="notes" maxLength={1000} rows={3} /></label><button className={decision === "approve" ? primaryButtonClass : dangerButtonClass} disabled={busy}>{decision === "approve" ? "Approve registration" : "Reject registration"}</button></form></ActionPanel>;
}

function NonresidentDecision({ busy, onSubmit }: { busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary="Record non-resident finding"><form className="space-y-3" onSubmit={(event) => void onSubmit(event)}><label><span className={labelClass}>Finding</span><select className={inputClass} name="result" defaultValue="INSUFFICIENT_EVIDENCE"><option value="INSUFFICIENT_EVIDENCE">Insufficient evidence; keep under review</option><option value="CONFIRMED_NON_RESIDENT">Confirmed non-resident; reject registration</option></select></label><label><span className={labelClass}>Reason code</span><input className={inputClass} name="reasonCode" minLength={2} maxLength={80} required /></label><label><span className={labelClass}>Notes</span><textarea className={inputClass} name="notes" maxLength={1000} rows={3} /></label><button className={dangerButtonClass} disabled={busy}>Record finding</button></form></ActionPanel>;
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-slate-800">{value || "Not recorded"}</dd></div>;
}
