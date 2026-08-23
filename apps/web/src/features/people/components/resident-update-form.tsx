"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getPeopleError, peopleApi, PeopleApiError } from "../services/people-api";
import type { HouseholdRelationship, IntakeChannel, PersonDetail } from "../types";
import { optionalText, personDisplayName, todayDateInput } from "../utils";
import { AddressFields, RelationshipSelect, addressFromForm } from "./form-fields";
import {
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";

export function ResidentUpdateForm({ personId }: { personId: string }) {
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [sections, setSections] = useState({ person: true, address: false, household: false, residency: false, classification: false });
  const [requestId, setRequestId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try { setPerson(await peopleApi.getPerson(personId)); }
    catch (failure) { setError(getPeopleError(failure)); }
  }, [personId]);
  useEffect(() => { void load(); }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const requestedChanges: Record<string, unknown> = {};
    if (sections.person) {
      const personChanges = Object.fromEntries([
        ["legalFirstName", optionalText(form, "legalFirstName")],
        ["legalMiddleName", optionalText(form, "legalMiddleName")],
        ["legalLastName", optionalText(form, "legalLastName")],
        ["legalSuffix", optionalText(form, "legalSuffix")],
        ["unstructuredName", optionalText(form, "unstructuredName")],
        ["birthDate", optionalText(form, "birthDate")],
        ["sexAtBirth", optionalText(form, "sexAtBirth")],
        ["placeOfBirth", optionalText(form, "placeOfBirth")],
        ["civilStatus", optionalText(form, "civilStatus")],
        ["citizenship", optionalText(form, "citizenship")],
      ].filter(([, value]) => value !== undefined));
      if (Object.keys(personChanges).length) requestedChanges.person = personChanges;
    }
    if (sections.address) requestedChanges.officialAddress = { address: addressFromForm(form, "updateAddress"), effectiveAt: String(form.get("addressEffectiveAt")) };
    if (sections.household) {
      const householdId = optionalText(form, "householdId");
      const relationship = optionalText(form, "householdRelationship");
      if (householdId && !relationship) {
        setError(new PeopleApiError("A household relationship is required when assigning a household.", 400, "LOCAL_VALIDATION"));
        return;
      }
      requestedChanges.household = {
        householdId: householdId ?? null,
        ...(relationship ? { relationshipToHead: relationship as HouseholdRelationship } : {}),
        effectiveAt: String(form.get("householdEffectiveAt")),
      };
    }
    if (sections.residency) requestedChanges.residency = { activePeriodStartedAt: String(form.get("activePeriodStartedAt")) };
    if (sections.classification) {
      const action = String(form.get("classificationAction"));
      requestedChanges.classifications = action === "ASSIGN"
        ? [{ action, classificationId: String(form.get("classificationId")), validFrom: String(form.get("classificationValidFrom")), ...(optionalText(form, "classificationValidUntil") ? { validUntil: optionalText(form, "classificationValidUntil") } : {}) }]
        : [{ action, personClassificationId: String(form.get("personClassificationId")) }];
    }
    if (Object.keys(requestedChanges).length === 0) {
      setError(new PeopleApiError("Select a correction section and enter at least one changed value.", 400, "LOCAL_VALIDATION"));
      return;
    }
    setBusy(true); setError(null); setMessage("");
    try {
      const result = await peopleApi.createResidentUpdate({
        personId,
        requestedChanges,
        reason: String(form.get("reason") ?? "").trim(),
        submissionChannel: String(form.get("submissionChannel")) as IntakeChannel,
      });
      setRequestId(result.id);
      setMessage("Resident update request submitted. Add evidence below if it supports the requested correction.");
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function uploadEvidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.uploadResidentUpdateEvidence(requestId, new FormData(formElement));
      formElement.reset();
      setMessage("Supporting evidence uploaded.");
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  if (!person && !error) return <LoadingState label="Loading resident" />;
  if (!person && error) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!person) return null;
  return (
    <div>
      <PageHeader title="Resident update request" description={`Submit a structured correction for ${personDisplayName(person)} for independent staff review.`} backHref={`/people/${person.id}`} />
      <Notice kind="info">The request captures an expected-state snapshot. If the person, address, household, or residency state changes before approval, the reviewer must reject the stale request and create a fresh review.</Notice>
      {message ? <div className="mt-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mt-4"><ErrorState error={error} compact /></div> : null}
      {!requestId ? (
        <form className="mx-auto mt-5 w-full max-w-5xl space-y-5" onSubmit={create}>
          <fieldset className="rounded-lg border border-slate-200 p-4">
            <legend className="px-2 font-semibold text-slate-950">Correction areas</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
              {Object.entries({ person: "Identity / civil fields", address: "Official address", household: "Household", residency: "Residency start", classification: "Classification" }).map(([key, label]) => <label className="flex items-center gap-2" key={key}><input type="checkbox" checked={sections[key as keyof typeof sections]} onChange={(event) => setSections((current) => ({ ...current, [key]: event.target.checked }))} /> {label}</label>)}
            </div>
          </fieldset>
          {sections.person ? <PersonCorrectionFields person={person} /> : null}
          {sections.address ? <fieldset className="rounded-lg border border-slate-200 p-4"><legend className="px-2 font-semibold">Replacement official address</legend><AddressFields prefix="updateAddress" /><label className="mt-4 block"><span className={labelClass}>Effective date</span><input className={inputClass} name="addressEffectiveAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label></fieldset> : null}
          {sections.household ? <fieldset className="rounded-lg border border-slate-200 p-4"><legend className="px-2 font-semibold">Household correction</legend><p className="mb-4 text-sm text-slate-600">Leave the household ID blank to end the current membership.</p><div className="grid gap-4 sm:grid-cols-2"><label><span className={labelClass}>Household ID</span><input className={inputClass} name="householdId" /></label><label><span className={labelClass}>Relationship</span><RelationshipSelect name="householdRelationship" required={false} /></label><label><span className={labelClass}>Effective date</span><input className={inputClass} name="householdEffectiveAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label></div></fieldset> : null}
          {sections.residency ? <fieldset className="rounded-lg border border-slate-200 p-4"><legend className="px-2 font-semibold">Active residency period correction</legend><label><span className={labelClass}>Corrected start date</span><input className={inputClass} name="activePeriodStartedAt" type="date" max={todayDateInput()} required /></label></fieldset> : null}
          {sections.classification ? <ClassificationCorrectionFields /> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className={labelClass}>Intake channel</span><select className={inputClass} name="submissionChannel"><option value="WALK_IN">Walk-in</option><option value="STAFF_ASSISTED">Staff-assisted</option></select></label>
            <label className="sm:col-span-2"><span className={labelClass}>Reason for requested correction</span><textarea className={inputClass} name="reason" minLength={10} maxLength={1000} rows={4} required /></label>
          </div>
          <div className="flex gap-2"><button className={primaryButtonClass} disabled={busy}>{busy ? "Submitting…" : "Submit update request"}</button><Link href={`/people/${person.id}`} className={secondaryButtonClass}>Cancel</Link></div>
        </form>
      ) : (
        <div className="mx-auto mt-5 w-full max-w-5xl space-y-4 rounded-lg border border-slate-200 p-4 sm:p-5">
          <p className="break-all text-sm text-slate-600">Request ID: {requestId}</p>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={uploadEvidence}>
            <label><span className={labelClass}>Evidence type</span><input className={inputClass} name="evidenceType" minLength={2} maxLength={80} required /></label>
            <label><span className={labelClass}>Issuing authority</span><input className={inputClass} name="issuingAuthority" maxLength={120} /></label>
            <label><span className={labelClass}>Masked document number</span><input className={inputClass} name="maskedDocumentNumber" maxLength={80} /></label>
            <label><span className={labelClass}>File</span><input className={inputClass} name="file" type="file" accept="application/pdf,image/jpeg,image/png" required /></label>
            <div className="sm:col-span-2"><button className={secondaryButtonClass} disabled={busy}>Upload evidence</button></div>
          </form>
          <div className="flex gap-2"><Link href={`/people/resident-updates/${requestId}`} className={primaryButtonClass}>Open request</Link><Link href={`/people/${person.id}`} className={secondaryButtonClass}>Return to person</Link></div>
        </div>
      )}
    </div>
  );
}

function PersonCorrectionFields({ person }: { person: PersonDetail }) {
  return <fieldset className="rounded-lg border border-slate-200 p-4"><legend className="px-2 font-semibold">Identity and civil corrections</legend><p className="mb-4 text-sm text-slate-600">Enter only fields that should change. Blank fields are omitted and will not clear existing data.</p><div className="grid gap-4 sm:grid-cols-2"><TextField name="legalFirstName" label="New legal first name" placeholder={person.legalFirstName} /><TextField name="legalMiddleName" label="New legal middle name" placeholder={person.legalMiddleName} /><TextField name="legalLastName" label="New legal last name" placeholder={person.legalLastName} /><TextField name="legalSuffix" label="New suffix" placeholder={person.legalSuffix} /><TextField name="unstructuredName" label="New unstructured name" placeholder={person.unstructuredName} /><label><span className={labelClass}>New birth date</span><input className={inputClass} name="birthDate" type="date" max={todayDateInput()} /></label><label><span className={labelClass}>New sex at birth</span><select className={inputClass} name="sexAtBirth"><option value="">No change</option><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="INTERSEX">Intersex</option><option value="NOT_RECORDED">Not recorded</option></select></label><TextField name="placeOfBirth" label="New place of birth" placeholder={person.placeOfBirth} /><TextField name="civilStatus" label="New civil status" placeholder={person.civilStatus} /><TextField name="citizenship" label="New citizenship" placeholder={person.citizenship} /></div></fieldset>;
}

function TextField({ name, label, placeholder }: { name: string; label: string; placeholder?: string | null }) { return <label><span className={labelClass}>{label}</span><input className={inputClass} name={name} placeholder={placeholder ?? "No current value"} /></label>; }

function ClassificationCorrectionFields() {
  const [action, setAction] = useState("ASSIGN");
  return <fieldset className="rounded-lg border border-slate-200 p-4"><legend className="px-2 font-semibold">Classification correction</legend><div className="grid gap-4 sm:grid-cols-2"><label><span className={labelClass}>Action</span><select className={inputClass} name="classificationAction" value={action} onChange={(event) => setAction(event.target.value)}><option value="ASSIGN">Assign</option><option value="REVOKE">Revoke</option></select></label>{action === "ASSIGN" ? <><label><span className={labelClass}>Classification definition ID</span><input className={inputClass} name="classificationId" required /></label><label><span className={labelClass}>Valid from</span><input className={inputClass} name="classificationValidFrom" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label><label><span className={labelClass}>Valid until</span><input className={inputClass} name="classificationValidUntil" type="date" /></label></> : <label><span className={labelClass}>Person classification ID</span><input className={inputClass} name="personClassificationId" required /></label>}</div></fieldset>;
}
