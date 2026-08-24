"use client";

import { useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import {
  ActionPanel,
  ErrorState,
  Notice,
  Section,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "./people-ui";

export function StaffAccountProvisioningPanel({ personId }: { personId: string }) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [validationError, setValidationError] = useState("");
  const [createdAccountId, setCreatedAccountId] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    const email = String(values.get("email") ?? "").trim();
    const temporaryPassword = String(values.get("temporaryPassword") ?? "");
    const passwordConfirmation = String(values.get("passwordConfirmation") ?? "");
    setError(null);
    setValidationError("");
    setCreatedAccountId("");

    if (temporaryPassword !== passwordConfirmation) {
      setValidationError("The temporary passwords do not match.");
      return;
    }
    if (!(await confirm(`Create a staff account for ${email}? The person must already be identity-verified.`))) return;

    setBusy(true);
    try {
      const result = await peopleApi.provisionStaffAccount({ personId, email, temporaryPassword });
      formElement.reset();
      setCreatedAccountId(result.id);
    } catch (failure) {
      setError(getPeopleError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section
      title="Staff account"
      description="Provision access only after the person's identity verification is complete. Authorization and eligibility are enforced by the server."
    >
      {createdAccountId ? (
        <div className="mb-4">
          <Notice kind="success" title="Staff account created">
            Account {createdAccountId} is active and must change its temporary password at first sign-in.
          </Notice>
        </div>
      ) : null}
      {validationError ? <div className="mb-4"><Notice kind="error">{validationError}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} compact /></div> : null}
      <ActionPanel summary="Provision a staff account">
        <form className="grid max-w-2xl gap-4 sm:grid-cols-2" onSubmit={submit}>
          <label className="sm:col-span-2">
            <span className={labelClass}>Staff email</span>
            <input className={inputClass} name="email" type="email" autoComplete="off" maxLength={254} required disabled={busy} />
          </label>
          <label>
            <span className={labelClass}>Temporary password</span>
            <input className={inputClass} name="temporaryPassword" type="password" autoComplete="new-password" minLength={12} maxLength={200} required disabled={busy} />
          </label>
          <label>
            <span className={labelClass}>Confirm temporary password</span>
            <input className={inputClass} name="passwordConfirmation" type="password" autoComplete="new-password" minLength={12} maxLength={200} required disabled={busy} />
          </label>
          <p className="text-sm leading-6 text-slate-600 sm:col-span-2">
            Deliver the temporary password through a barangay-approved secure channel. It is not displayed again after submission.
          </p>
          <div className="sm:col-span-2">
            <button className={primaryButtonClass} disabled={busy}>{busy ? "Creating..." : "Create staff account"}</button>
          </div>
        </form>
      </ActionPanel>
    </Section>
  );
}
