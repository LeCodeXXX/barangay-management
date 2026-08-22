"use client";

import { useState, type FormEvent } from "react";
import { getPeopleError, peopleApi, PeopleApiError } from "../services/people-api";
import type { HouseholdRelationship, PersonDetail } from "../types";
import { formatAddress, optionalText, todayDateInput } from "../utils";
import { AddressFields, RelationshipSelect, addressFromForm } from "./form-fields";
import {
  ActionPanel,
  DefinitionList,
  ErrorState,
  Notice,
  Section,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "./people-ui";

export function ResidencyPanel({ person, onChanged }: { person: PersonDetail; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");
  const currentAddress = person.addresses?.find((item) => item.type === "CURRENT_RESIDENCE");
  const activeResident = person.residentProfile?.status === "ACTIVE";

  async function endResidency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!window.confirm("End this person’s current residency? This also closes the current address and household membership.")) return;
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.endResidency(person.id, {
        endedAt: String(form.get("endedAt")),
        endReason: String(form.get("endReason")),
        notes: optionalText(form, "notes"),
      });
      setMessage("Residency ended and related current records were closed.");
      await onChanged();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function reactivate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const householdId = optionalText(form, "householdId");
    const relationship = optionalText(form, "householdRelationship");
    if (Boolean(householdId) !== Boolean(relationship)) {
      setError(new PeopleApiError("Provide both a household ID and relationship, or leave both blank.", 400, "LOCAL_VALIDATION"));
      return;
    }
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.reactivateResidency(person.id, {
        startedAt: String(form.get("startedAt")),
        address: addressFromForm(form, "reactivate"),
        ...(householdId ? { householdId, householdRelationship: relationship as HouseholdRelationship } : {}),
        notes: optionalText(form, "notes"),
      });
      setMessage("Residency reactivated with a newly verified period and address.");
      await onChanged();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  return (
    <Section title="Residency" description="Residency lifecycle actions preserve prior periods, addresses, and household history.">
      {message ? <div className="mb-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} compact /></div> : null}
      <DefinitionList items={[
        { label: "Resident number", value: person.residentProfile?.residentNumber ?? "Not registered as a resident" },
        { label: "Resident status", value: person.residentProfile?.status ?? "No resident profile" },
        { label: "Official address", value: currentAddress ? formatAddress(currentAddress.address) : "No current official address" },
        { label: "Address verification", value: currentAddress?.verificationStatus },
      ]} />
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {activeResident ? (
          <ActionPanel summary="End current residency" danger>
            <form className="space-y-4" onSubmit={endResidency}>
              <label><span className={labelClass}>Effective date</span><input className={inputClass} name="endedAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label>
              <label><span className={labelClass}>End reason</span><select className={inputClass} name="endReason" required><option value="MOVED_OUT">Moved out</option><option value="TRANSFERRED">Transferred</option><option value="DECEASED">Deceased</option><option value="CORRECTION">Correction</option><option value="OTHER">Other</option></select></label>
              <label><span className={labelClass}>Notes</span><textarea className={inputClass} name="notes" maxLength={1000} rows={3} /></label>
              <Notice kind="warning">A deceased decision also marks the person record as deceased. All current household memberships will end.</Notice>
              <button className="inline-flex min-h-10 items-center rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={busy}>{busy ? "Processing…" : "End residency"}</button>
            </form>
          </ActionPanel>
        ) : person.residentProfile && person.status === "ACTIVE" ? (
          <ActionPanel summary="Reactivate returning resident">
            <form className="space-y-4" onSubmit={reactivate}>
              <label><span className={labelClass}>New residency start date</span><input className={inputClass} name="startedAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label>
              <AddressFields prefix="reactivate" />
              <div className="grid gap-4 sm:grid-cols-2">
                <label><span className={labelClass}>Existing household ID (optional)</span><input className={inputClass} name="householdId" placeholder="UUID" /></label>
                <label><span className={labelClass}>Household relationship</span><RelationshipSelect name="householdRelationship" required={false} /></label>
              </div>
              <label><span className={labelClass}>Notes</span><textarea className={inputClass} name="notes" maxLength={1000} rows={3} /></label>
              <button className={primaryButtonClass} disabled={busy}>{busy ? "Processing…" : "Reactivate residency"}</button>
            </form>
          </ActionPanel>
        ) : (
          <Notice>This person does not have a resident profile that can be ended or reactivated. Start a resident registration request when appropriate.</Notice>
        )}
      </div>
    </Section>
  );
}
