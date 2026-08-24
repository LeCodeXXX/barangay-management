"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { getPeopleError, peopleApi, PeopleApiError } from "../services/people-api";
import type { Address, HouseholdRelationship, IntakeChannel, PersonDetail } from "../types";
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

interface RegistrationDraft {
  accountId?: string;
  submissionChannel: IntakeChannel;
  proposedAddress?: Address;
}

export function ResidentRegistrationWizard({ personId }: { personId: string }) {
  const confirm = useConfirm();
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<RegistrationDraft>({ submissionChannel: "WALK_IN" });
  const [requestId, setRequestId] = useState("");
  const [uploadedEvidence, setUploadedEvidence] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");

  const loadPerson = useCallback(async () => {
    setError(null);
    try { setPerson(await peopleApi.getPerson(personId)); }
    catch (failure) { setError(getPeopleError(failure)); }
  }, [personId]);
  useEffect(() => { void loadPerson(); }, [loadPerson]);

  function saveIntake(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setDraft((current) => ({
      ...current,
      accountId: optionalText(form, "accountId"),
      submissionChannel: String(form.get("submissionChannel")) as IntakeChannel,
    }));
    setStep(2);
  }

  function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const proposedAddress = addressFromForm(new FormData(form), "registration");
    setDraft((current) => ({ ...current, proposedAddress }));
    setStep(3);
  }

  async function createRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.proposedAddress) return;
    const form = new FormData(event.currentTarget);
    const householdId = optionalText(form, "householdId");
    const relationship = optionalText(form, "householdRelationship");
    if (Boolean(householdId) !== Boolean(relationship)) {
      setError(new PeopleApiError("Provide both the proposed household ID and relationship, or leave both blank.", 400, "LOCAL_VALIDATION"));
      return;
    }
    setBusy(true); setError(null);
    try {
      const request = await peopleApi.createRegistration({
        applicantPersonId: personId,
        ...(draft.accountId ? { accountId: draft.accountId } : {}),
        proposedAddress: draft.proposedAddress,
        ...(householdId ? { proposedHouseholdId: householdId, proposedHouseholdRelationship: relationship as HouseholdRelationship } : {}),
        residentSince: String(form.get("residentSince")),
        submissionChannel: draft.submissionChannel,
      });
      setRequestId(request.id);
      setStep(4);
      setMessage("Draft registration created. Add supporting evidence and submit it here, or return to the draft from the registration queue.");
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function uploadEvidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.uploadRegistrationEvidence(requestId, new FormData(form));
      form.reset();
      setUploadedEvidence((count) => count + 1);
      setMessage("Evidence uploaded successfully. Only safe file metadata is retained in this screen.");
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function submitRequest() {
    if (!(await confirm("Submit this resident registration for independent review? It cannot be edited through this frontend afterward."))) return;
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.submitRegistration(requestId);
      setSubmitted(true);
      setMessage("Registration submitted for independent review.");
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  if (!person && !error) return <LoadingState label="Loading applicant" />;
  if (!person && error) return <ErrorState error={error} onRetry={() => void loadPerson()} />;
  if (!person) return null;
  return (
    <div>
      <PageHeader title="Resident registration" description={`Staff-assisted intake for ${personDisplayName(person)}.`} backHref={`/people/${person.id}`} />
      {person.residentProfile ? <Notice kind="warning">This person already has a resident profile. The API will reject another open or duplicate registration.</Notice> : null}
      <ol className="my-5 grid grid-cols-4 gap-2" aria-label="Registration progress">
        {["Intake", "Address", "Household", "Evidence"].map((label, index) => (
          <li key={label} className={`border-t-4 pt-2 text-xs font-semibold sm:text-sm ${step >= index + 1 ? "border-emerald-700 text-emerald-800" : "border-slate-200 text-slate-500"}`}>{index + 1}. {label}</li>
        ))}
      </ol>
      {message ? <div className="mb-4"><Notice kind={submitted ? "success" : "info"}>{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} compact /></div> : null}

      <div className="mx-auto w-full max-w-5xl rounded-lg border border-slate-200 p-4 sm:p-6 lg:p-8">
        {step === 1 ? (
          <form className="space-y-5" onSubmit={saveIntake}>
            <div><h2 className="text-lg font-semibold text-slate-950">Confirm intake channel</h2><p className="mt-1 text-sm text-slate-600">This staff interface never records the citizen-app channel.</p></div>
            <label><span className={labelClass}>Submission channel</span><select className={inputClass} name="submissionChannel" defaultValue={draft.submissionChannel}><option value="WALK_IN">Walk-in</option><option value="STAFF_ASSISTED">Staff-assisted</option></select></label>
            <label><span className={labelClass}>Existing verified account ID (optional)</span><input className={inputClass} name="accountId" defaultValue={draft.accountId ?? ""} placeholder="UUID" /><span className="mt-1 block text-xs text-slate-500">Provide an active, identity-verified account for this person. Approval can create its person link when it is not linked to someone else.</span></label>
            <button className={primaryButtonClass}>Continue</button>
          </form>
        ) : null}
        {step === 2 ? (
          <form className="space-y-5" onSubmit={saveAddress}>
            <div><h2 className="text-lg font-semibold text-slate-950">Proposed verified residence</h2><p className="mt-1 text-sm text-slate-600">All four PSGC levels and the purok are required by the backend contract.</p></div>
            <AddressFields prefix="registration" />
            <div className="flex gap-2"><button type="button" className={secondaryButtonClass} onClick={() => setStep(1)}>Back</button><button className={primaryButtonClass}>Continue</button></div>
          </form>
        ) : null}
        {step === 3 ? (
          <form className="space-y-5" onSubmit={createRequest}>
            <div><h2 className="text-lg font-semibold text-slate-950">Residency and household proposal</h2><p className="mt-1 text-sm text-slate-600">A household association is optional, but its ID and relationship must be provided together.</p></div>
            <label><span className={labelClass}>Resident since</span><input className={inputClass} name="residentSince" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label><span className={labelClass}>Proposed household ID</span><input className={inputClass} name="householdId" placeholder="Optional UUID" /></label>
              <label><span className={labelClass}>Relationship to household head</span><RelationshipSelect name="householdRelationship" required={false} /></label>
            </div>
            <Notice kind="warning">The next step creates a draft server record. If you leave before submission, reopen the draft from the registration queue.</Notice>
            <div className="flex gap-2"><button type="button" className={secondaryButtonClass} onClick={() => setStep(2)}>Back</button><button className={primaryButtonClass} disabled={busy}>{busy ? "Creating…" : "Create draft"}</button></div>
          </form>
        ) : null}
        {step === 4 ? (
          <div className="space-y-5">
            <div><h2 className="text-lg font-semibold text-slate-950">Evidence and submission</h2><p className="mt-1 break-all text-sm text-slate-600">Request ID: {requestId}</p></div>
            {!submitted ? (
              <>
                <form className="grid gap-4 sm:grid-cols-2" onSubmit={uploadEvidence}>
                  <label><span className={labelClass}>Evidence type</span><input className={inputClass} name="evidenceType" minLength={2} maxLength={80} required /></label>
                  <label><span className={labelClass}>Issuing authority</span><input className={inputClass} name="issuingAuthority" maxLength={120} /></label>
                  <label><span className={labelClass}>Masked document number</span><input className={inputClass} name="maskedDocumentNumber" maxLength={80} /></label>
                  <label><span className={labelClass}>PDF, JPEG, or PNG file</span><input className={inputClass} name="file" type="file" accept="application/pdf,image/jpeg,image/png" required /></label>
                  <div className="sm:col-span-2"><button className={secondaryButtonClass} disabled={busy}>Upload evidence</button></div>
                </form>
                <p className="text-sm text-slate-600">Evidence files uploaded this session: {uploadedEvidence}</p>
                <button className={primaryButtonClass} disabled={busy} type="button" onClick={() => void submitRequest()}>{busy ? "Submitting…" : "Submit for review"}</button>
              </>
            ) : (
              <div className="flex flex-wrap gap-2"><Link href="/people/registrations" className={primaryButtonClass}>Open registration queue</Link><Link href={`/people/${person.id}`} className={secondaryButtonClass}>Return to person</Link></div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
