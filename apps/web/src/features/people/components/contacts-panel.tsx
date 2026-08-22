"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { ContactRecord } from "../types";
import { formatDateTime } from "../utils";
import {
  ActionPanel,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  Section,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";

export function ContactsPanel({ personId }: { personId: string }) {
  const [items, setItems] = useState<ContactRecord[]>([]);
  const [includeHistory, setIncludeHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems((await peopleApi.listContacts(personId, includeHistory)).items); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [includeHistory, personId]);

  useEffect(() => { void load(); }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSubmitting(true); setError(null); setMessage("");
    try {
      await peopleApi.createContact(personId, {
        type: String(form.get("type")),
        value: String(form.get("value") ?? "").trim(),
        isPrimary: form.get("isPrimary") === "on",
      });
      formElement.reset();
      setMessage("Contact added. Only its masked value is returned by the server.");
      await load();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setSubmitting(false); }
  }

  async function act(contact: ContactRecord, action: "verify" | "make-primary" | "invalidate" | "replace", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const reason = String(form.get("reason") ?? "").trim();
    if ((action === "invalidate" || action === "replace") && !window.confirm(`Confirm ${action.replace("-", " ")} for ${contact.maskedValue}?`)) return;
    setSubmitting(true); setError(null); setMessage("");
    try {
      await peopleApi.contactAction(contact.id, action, {
        reason,
        ...(action === "verify" ? { verificationMethod: String(form.get("verificationMethod") ?? "") } : {}),
        ...(action === "replace" ? { value: String(form.get("value") ?? "").trim() } : {}),
      });
      setMessage(`Contact ${action.replace("-", " ")} completed.`);
      await load();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setSubmitting(false); }
  }

  return (
    <Section
      title="Contacts"
      description="Contact values remain masked after entry. Verification and replacement preserve an audit history."
      actions={<label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={includeHistory} onChange={(event) => setIncludeHistory(event.target.checked)} /> Show history</label>}
    >
      {message ? <div className="mb-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} onRetry={error.status === 403 ? undefined : () => void load()} compact /></div> : null}
      {loading ? <LoadingState label="Loading contacts" /> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="No contacts recorded" description="Add a mobile number, email address, or landline below." /> : null}
      {!loading && items.length ? (
        <ul className="mb-5 divide-y divide-slate-200 border-y border-slate-200">
          {items.map((contact) => (
            <li key={contact.id} className="py-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{contact.maskedValue} <span className="ml-1 text-xs font-medium text-slate-500">{contact.type}</span></p>
                  <p className="mt-1 text-xs text-slate-500">{contact.isPrimary ? "Primary · " : ""}{contact.verifiedAt ? `Verified ${formatDateTime(contact.verifiedAt)}` : "Not verified"}{contact.validTo ? ` · Ended ${formatDateTime(contact.validTo)}` : ""}</p>
                </div>
                {!contact.validTo ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {!contact.verifiedAt ? <ContactAction summary="Verify" action="verify" contact={contact} busy={submitting} onSubmit={act} /> : null}
                    {!contact.isPrimary ? <ContactAction summary="Make primary" action="make-primary" contact={contact} busy={submitting} onSubmit={act} /> : null}
                    <ContactAction summary="Replace" action="replace" contact={contact} busy={submitting} onSubmit={act} />
                    <ContactAction summary="Invalidate" action="invalidate" contact={contact} busy={submitting} onSubmit={act} danger />
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {error?.status === 403 ? null : (
        <ActionPanel summary="Add a contact">
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={create}>
            <label><span className={labelClass}>Contact type</span><select className={inputClass} name="type" required><option value="MOBILE">Mobile</option><option value="EMAIL">Email</option><option value="LANDLINE">Landline</option></select></label>
            <label><span className={labelClass}>Contact value</span><input className={inputClass} name="value" minLength={5} maxLength={320} autoComplete="off" required /></label>
            <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" name="isPrimary" /> Make this the primary contact of its type</label>
            <div className="sm:col-span-2"><button className={primaryButtonClass} disabled={submitting}>{submitting ? "Saving…" : "Add contact"}</button></div>
          </form>
        </ActionPanel>
      )}
    </Section>
  );
}

function ContactAction({ summary, action, contact, busy, onSubmit, danger = false }: {
  summary: string;
  action: "verify" | "make-primary" | "invalidate" | "replace";
  contact: ContactRecord;
  busy: boolean;
  onSubmit: (contact: ContactRecord, action: "verify" | "make-primary" | "invalidate" | "replace", event: FormEvent<HTMLFormElement>) => void;
  danger?: boolean;
}) {
  return (
    <ActionPanel summary={summary} danger={danger}>
      <form className="min-w-56 space-y-3" onSubmit={(event) => void onSubmit(contact, action, event)}>
        {action === "verify" ? <label><span className={labelClass}>Verification method</span><input className={inputClass} name="verificationMethod" minLength={3} maxLength={80} required placeholder="e.g. OTP witnessed" /></label> : null}
        {action === "replace" ? <label><span className={labelClass}>Replacement value</span><input className={inputClass} name="value" minLength={5} maxLength={320} required /></label> : null}
        <label><span className={labelClass}>Reason</span><textarea className={inputClass} name="reason" minLength={5} maxLength={500} rows={2} required /></label>
        <button className={danger ? "inline-flex min-h-10 items-center rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60" : secondaryButtonClass} disabled={busy}>Confirm</button>
      </form>
    </ActionPanel>
  );
}
