"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { getIdentityError, identityApi } from "@/features/identity/api";
import type { IdentityVerificationSummary } from "@/features/identity/types";
import { PersonLookup } from "@/features/people/components/person-lookup";
import type { PersonSummary } from "@/features/people/types";
import { administrationApi } from "../api";
import type { ManagedAccount } from "../types";
import {
  ErrorMessage,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "../ui";

export function AccountLinkDialog({ account, onClose, onLinked }: {
  account: ManagedAccount;
  onClose: () => void;
  onLinked: () => Promise<void>;
}) {
  const confirm = useConfirm();
  const [person, setPerson] = useState<PersonSummary | null>(null);
  const [verifications, setVerifications] = useState<IdentityVerificationSummary[]>([]);
  const [loadingVerifications, setLoadingVerifications] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!person) {
      setVerifications([]);
      return;
    }
    let active = true;
    setVerifications([]);
    setLoadingVerifications(true);
    setError(null);
    void identityApi.list({
      accountId: account.id,
      personId: person.id,
      status: "VERIFIED",
      pageSize: 25,
    }).then((response) => {
      if (active) {
        const today = new Date().toISOString().slice(0, 10);
        setVerifications(response.items.filter((item) => (
          (item.purpose === "ACCOUNT_LINK" || item.purpose === "GENERAL_IDENTITY")
          && (!item.expiresAt || item.expiresAt.slice(0, 10) >= today)
        )));
      }
    }).catch((failure) => {
      if (active) setError(getIdentityError(failure));
    }).finally(() => {
      if (active) setLoadingVerifications(false);
    });
    return () => { active = false; };
  }, [account.id, person]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person) return;
    const values = new FormData(event.currentTarget);
    if (!(await confirm(`Link account ${account.id} to the selected person? Active sessions will be revoked.`))) return;
    setSubmitting(true);
    setError(null);
    try {
      await administrationApi.linkAccountToPerson(
        account.id,
        person.id,
        String(values.get("identityVerificationId")),
        String(values.get("reason") ?? "").trim(),
      );
      await onLinked();
      onClose();
    } catch (failure) {
      setError(failure);
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4" role="presentation">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-white p-5 shadow-xl sm:rounded-xl" role="dialog" aria-modal="true" aria-labelledby="account-link-title">
        <h2 id="account-link-title" className="text-lg font-semibold text-slate-950">Recover account-person link</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Use a verified identity case for this exact account and person. The backend rejects self-linking, duplicate links, and mismatched verification cases.</p>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <PersonLookup label="Person to link" selected={person} onSelect={setPerson} />
          {person ? (
            <label>
              <span className={labelClassName}>Verified identity case</span>
              <select className={inputClassName} name="identityVerificationId" disabled={loadingVerifications} required>
                <option value="">{loadingVerifications ? "Loading verified cases…" : "Select a verified case"}</option>
                {verifications.map((verification) => (
                  <option key={verification.id} value={verification.id}>
                    {verification.verificationMethod} · {verification.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {person && !loadingVerifications && verifications.length === 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              No verified account-link case matches this account and person. <Link className="font-semibold underline" href={`/people/${person.id}`}>Open the person record</Link> to create and review one first.
            </p>
          ) : null}
          <label><span className={labelClassName}>Recovery reason</span><textarea className={inputClassName} name="reason" minLength={5} maxLength={500} rows={3} required /></label>
          {error ? <ErrorMessage error={error} /> : null}
          <div className="flex justify-end gap-2"><button type="button" className={secondaryButtonClassName} disabled={submitting} onClick={onClose}>Cancel</button><button className={primaryButtonClassName} disabled={!person || verifications.length === 0 || submitting}>{submitting ? "Linking…" : "Link verified account"}</button></div>
        </form>
      </div>
    </div>
  );
}
