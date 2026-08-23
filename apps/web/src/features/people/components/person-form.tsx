"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getPeopleError, peopleApi, PeopleApiError } from "../services/people-api";
import type { PersonDetail, PersonInput, PersonMutationResult } from "../types";
import { formatDate, optionalText, personDisplayName, todayDateInput } from "../utils";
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

export function CreatePersonForm() {
  return <PersonFormContent mode="create" />;
}

export function EditPersonForm({ personId }: { personId: string }) {
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setPerson(await peopleApi.getPerson(personId)); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [personId]);
  useEffect(() => { void load(); }, [load]);
  if (loading) return <LoadingState label="Loading person" />;
  if (error) return <ErrorState error={error} onRetry={() => void load()} />;
  return person ? <PersonFormContent mode="edit" person={person} /> : null;
}

function PersonFormContent({ mode, person }: { mode: "create" | "edit"; person?: PersonDetail }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [result, setResult] = useState<PersonMutationResult | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: PersonInput = {
      legalFirstName: optionalText(form, "legalFirstName"),
      legalMiddleName: optionalText(form, "legalMiddleName"),
      legalLastName: optionalText(form, "legalLastName"),
      legalSuffix: optionalText(form, "legalSuffix"),
      unstructuredName: optionalText(form, "unstructuredName"),
      birthDate: optionalText(form, "birthDate"),
      sexAtBirth: optionalText(form, "sexAtBirth") as PersonInput["sexAtBirth"],
      placeOfBirth: optionalText(form, "placeOfBirth"),
      civilStatus: optionalText(form, "civilStatus"),
      citizenship: optionalText(form, "citizenship"),
    };
    Object.keys(input).forEach((key) => input[key as keyof PersonInput] === undefined && delete input[key as keyof PersonInput]);
    if (!input.unstructuredName && !(input.legalFirstName && input.legalLastName)) {
      setError(new PeopleApiError("Enter an unstructured name or both a legal first and last name.", 400, "LOCAL_VALIDATION"));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = mode === "create"
        ? await peopleApi.createPerson(input)
        : await peopleApi.updatePerson(person!.id, { ...input, reason: String(form.get("reason") ?? "") });
      setResult(response);
      if (response.possibleDuplicates.length === 0) router.push(`/people/${response.person.id}`);
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setSubmitting(false);
    }
  }

  const title = mode === "create" ? "Add person" : `Correct ${personDisplayName(person!)}`;
  return (
    <div>
      <PageHeader
        title={title}
        description={mode === "create"
          ? "Create one person record before starting a resident registration. The system will return possible duplicate matches."
          : "Use this exceptional direct-correction path only when an audited correction cannot wait for the resident-update workflow."}
        backHref={mode === "create" ? "/people" : `/people/${person!.id}`}
      />
      {mode === "edit" ? (
        <Notice kind="warning" title="Audited direct correction">
          A reason is required. For normal resident corrections, use a resident update request so another staff member can review the change.
        </Notice>
      ) : null}
      {error ? <div className="mt-4"><ErrorState error={error} compact /></div> : null}
      {result?.possibleDuplicates.length ? (
        <div className="mt-4">
          <Notice kind="warning" title="Possible duplicate records found">
            <p>Review these records before continuing. The newly created or updated record has been saved.</p>
            <ul className="mt-2 space-y-2">
              {result.possibleDuplicates.map((duplicate) => (
                <li key={duplicate.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{personDisplayName(duplicate)} · {formatDate(duplicate.birthDate)}</span>
                  <Link className="font-semibold underline" href={`/people/${duplicate.id}`}>Open match</Link>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/people/${result.person.id}`} className={primaryButtonClass}>Open saved record</Link>
              <Link href={`/people/duplicates?sourcePersonId=${result.person.id}`} className={secondaryButtonClass}>Review a merge</Link>
            </div>
          </Notice>
        </div>
      ) : null}
      <form className="mx-auto mt-5 w-full max-w-5xl space-y-6" onSubmit={submit}>
        <fieldset className="rounded-lg border border-slate-200 p-4 sm:p-5">
          <legend className="px-2 font-semibold text-slate-950">Name</legend>
          <p className="mb-4 text-sm text-slate-600">Use legal fields when available. Use an unstructured name for incomplete or historical intake only.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="legalFirstName" label="Legal first name" defaultValue={person?.legalFirstName} />
            <Field name="legalMiddleName" label="Legal middle name" defaultValue={person?.legalMiddleName} />
            <Field name="legalLastName" label="Legal last name" defaultValue={person?.legalLastName} />
            <Field name="legalSuffix" label="Suffix" defaultValue={person?.legalSuffix} />
            <div className="sm:col-span-2"><Field name="unstructuredName" label="Unstructured name" defaultValue={person?.unstructuredName} maxLength={300} /></div>
          </div>
        </fieldset>
        <fieldset className="rounded-lg border border-slate-200 p-4 sm:p-5">
          <legend className="px-2 font-semibold text-slate-950">Personal details</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="birthDate" label="Birth date" type="date" max={todayDateInput()} defaultValue={person?.birthDate?.slice(0, 10)} />
            <label><span className={labelClass}>Sex at birth</span><select className={inputClass} name="sexAtBirth" defaultValue={person?.sexAtBirth ?? ""}><option value="">Not provided</option><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="INTERSEX">Intersex</option><option value="NOT_RECORDED">Not recorded</option></select></label>
            <Field name="placeOfBirth" label="Place of birth" defaultValue={person?.placeOfBirth} maxLength={200} />
            <Field name="civilStatus" label="Civil status" defaultValue={person?.civilStatus} maxLength={40} />
            <Field name="citizenship" label="Citizenship" defaultValue={person?.citizenship} maxLength={80} />
          </div>
        </fieldset>
        {mode === "edit" ? (
          <label><span className={labelClass}>Reason for direct correction <span aria-hidden className="text-red-700">*</span></span><textarea className={inputClass} name="reason" minLength={5} maxLength={500} required rows={3} /></label>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={primaryButtonClass} disabled={submitting}>{submitting ? "Saving…" : mode === "create" ? "Create person" : "Save correction"}</button>
          <Link className={secondaryButtonClass} href={mode === "create" ? "/people" : `/people/${person!.id}`}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}

function Field({ name, label, defaultValue, type = "text", maxLength = 100, max }: {
  name: string; label: string; defaultValue?: string | null; type?: string; maxLength?: number; max?: string;
}) {
  return <label><span className={labelClass}>{label}</span><input className={inputClass} name={name} type={type} maxLength={maxLength} max={max} defaultValue={defaultValue ?? ""} /></label>;
}
