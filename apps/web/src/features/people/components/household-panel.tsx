"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { PERMISSIONS, usePermissions } from "@/features/auth";
import { getPeopleError, peopleApi, PeopleApiError } from "../services/people-api";
import type { Household, HouseholdRelationship, PersonDetail } from "../types";
import { formatAddress, formatDate, personDisplayName, todayDateInput } from "../utils";
import { AddressFields, RelationshipSelect, addressFromForm } from "./form-fields";
import {
  ActionPanel,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  Section,
  StatusBadge,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";

export function HouseholdPanel({ person, onChanged }: { person: PersonDetail; onChanged: () => Promise<void> }) {
  const confirm = useConfirm();
  const permissions = usePermissions();
  const canManage = permissions.hasPermission(PERMISSIONS.HOUSEHOLD_MANAGE);
  const membership = person.householdMemberships?.[0];
  const [household, setHousehold] = useState<Household | null>(null);
  const [loading, setLoading] = useState(Boolean(membership));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<Array<{ validFrom: string; validTo: string; relocationReason: string; address: Household["address"] }> | null>(null);

  const load = useCallback(async () => {
    if (!membership) { setLoading(false); setError(null); return; }
    setLoading(true); setError(null);
    try { setHousehold(await peopleApi.getHousehold(membership.household.id)); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [membership]);
  useEffect(() => { void load(); }, [load]);

  async function refresh(messageText: string) {
    setMessage(messageText);
    await onChanged();
    await load();
  }

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(null); setMessage("");
    try {
      await peopleApi.addHouseholdMember(String(form.get("householdId")), {
        personId: person.id,
        relationshipToHead: String(form.get("relationship")) as HouseholdRelationship,
        joinedAt: String(form.get("joinedAt")),
      });
      await refresh("Person added to the selected household.");
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function createHousehold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(null); setMessage("");
    let created: { id: string; householdNumber: string } | null = null;
    try {
      created = await peopleApi.createHousehold(addressFromForm(form, "newHousehold"));
      await peopleApi.addHouseholdMember(created.id, { personId: person.id, relationshipToHead: "HEAD", joinedAt: String(form.get("joinedAt")) });
      await refresh(`Household ${created.householdNumber} created with this person as head.`);
    } catch (failure) {
      const apiError = getPeopleError(failure);
      setError(created
        ? new PeopleApiError(`Household ${created.householdNumber} was created, but this person could not be added: ${apiError.message}`, apiError.status, apiError.code)
        : apiError);
    } finally { setBusy(false); }
  }

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!household) return;
    const form = new FormData(event.currentTarget);
    await run(async () => peopleApi.addHouseholdMember(household.id, {
      personId: String(form.get("personId")),
      relationshipToHead: String(form.get("relationship")) as HouseholdRelationship,
      joinedAt: String(form.get("joinedAt")),
    }), "Household member added.");
  }

  async function transferHead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!household || !(await confirm("Transfer household-head responsibility to the selected member?"))) return;
    await run(
      async () => peopleApi.householdAction(household.id, "head-transfer", {
        newHeadMemberId: String(form.get("newHeadMemberId")),
        formerHeadRelationship: String(form.get("formerHeadRelationship")),
        reason: String(form.get("reason")),
      }),
      "Household head transferred.",
    );
  }

  async function relocate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!household) return;
    const form = new FormData(event.currentTarget);
    const remainsInBarangay = form.get("remainsInBarangay") === "true";
    if (!remainsInBarangay && !(await confirm("This will end all current memberships and mark the household relocated. Continue?"))) return;
    await run(
      async () => peopleApi.householdAction(household.id, "relocate", {
        address: addressFromForm(form, "relocate"),
        effectiveAt: String(form.get("effectiveAt")),
        remainsInBarangay,
        reason: String(form.get("reason")),
      }),
      remainsInBarangay ? "Household address changed." : "Household marked as relocated out.",
      true,
    );
  }

  async function lifecycle(action: "dissolve" | "archive" | "restore", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!household || !(await confirm(`Confirm household ${action}?`))) return;
    await run(
      async () => peopleApi.householdAction(household.id, action, {
        ...(action === "dissolve" ? { effectiveAt: String(form.get("effectiveAt")) } : {}),
        reason: String(form.get("reason")),
      }),
      `Household ${action === "dissolve" ? "dissolved" : action === "archive" ? "archived" : "restored"}.`,
      true,
    );
  }

  async function memberAction(memberId: string, action: "end" | "correct", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!household) return;
    const form = new FormData(event.currentTarget);
    if (action === "end" && !(await confirm("End this person’s household membership?"))) return;
    await run(
      action === "end"
        ? async () => peopleApi.endHouseholdMember(household.id, memberId, { leftAt: String(form.get("leftAt")), reason: String(form.get("reason")) })
        : async () => peopleApi.correctHouseholdRelationship(household.id, memberId, String(form.get("relationship")) as HouseholdRelationship, String(form.get("reason"))),
      action === "end" ? "Membership ended." : "Relationship corrected.",
      true,
    );
  }

  async function run(operation: () => Promise<unknown>, success: string, personChanged = false) {
    setBusy(true); setError(null); setMessage("");
    try {
      await operation();
      setMessage(success);
      if (personChanged) await onChanged();
      await load();
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function loadHistory() {
    if (!household) return;
    setBusy(true); setError(null);
    try { setHistory((await peopleApi.getHouseholdAddressHistory(household.id)).addressHistory); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  return (
    <Section title="Household" description="Household membership and address changes preserve their prior history.">
      {message ? <div className="mb-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} onRetry={error.status === 403 ? undefined : () => void load()} compact /></div> : null}
      {loading ? <LoadingState label="Loading household" /> : null}
      {!loading && !membership && !household && !error ? (
        <div className="space-y-3">
          <EmptyState title="No active household membership" description={canManage ? "Join a known active household or create a new one with this person as its head." : "This person has no active household membership."} />
          {canManage ? <div className="grid gap-3 lg:grid-cols-2">
            <ActionPanel summary="Join an existing household">
              <form className="space-y-4" onSubmit={join}>
                <label><span className={labelClass}>Household ID</span><input className={inputClass} name="householdId" required placeholder="UUID" /></label>
                <label><span className={labelClass}>Relationship to head</span><RelationshipSelect /></label>
                <label><span className={labelClass}>Joined date</span><input className={inputClass} name="joinedAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label>
                <button className={primaryButtonClass} disabled={busy}>Join household</button>
              </form>
            </ActionPanel>
            <ActionPanel summary="Create a household">
              <form className="space-y-4" onSubmit={createHousehold}>
                <AddressFields prefix="newHousehold" verified={false} />
                <label><span className={labelClass}>Membership start date</span><input className={inputClass} name="joinedAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label>
                <Notice kind="warning">This performs two audited operations: create the household, then add this person as head. If the second action fails, the error will include the created household number.</Notice>
                <button className={primaryButtonClass} disabled={busy}>Create household</button>
              </form>
            </ActionPanel>
          </div> : null}
        </div>
      ) : null}
      {!loading && household ? (
        <div className="space-y-5">
          {!membership ? <Notice kind="warning">This person is no longer a current member. The household remains open here so its post-relocation, archival, or restoration workflow can be completed; restoration does not recreate membership.</Notice> : null}
          <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-start sm:justify-between">
            <div><div className="flex items-center gap-2"><p className="font-semibold text-slate-950">Household {household.householdNumber}</p><StatusBadge status={household.status} /></div><p className="mt-1 text-sm text-slate-600">{formatAddress(household.address)}</p></div>
            {canManage ? <button className={secondaryButtonClass} disabled={busy} type="button" onClick={() => void loadHistory()}>Address history</button> : null}
          </div>
          {history ? <AddressHistory items={history} /> : null}
          <div>
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-semibold text-slate-900">Current members</h3>
              {canManage ? <HouseholdActions household={household} busy={busy} onAddMember={addMember} onTransferHead={transferHead} onRelocate={relocate} onLifecycle={lifecycle} /> : null}
            </div>
            <ul className="divide-y divide-slate-200 border-y border-slate-200">
              {household.members.map((member) => (
                <li key={member.id} className="py-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div><p className="font-medium text-slate-900">{personDisplayName(member.person)}</p><p className="text-xs text-slate-500">{member.relationshipToHead.replaceAll("_", " ")} · Joined {formatDate(member.joinedAt)}</p></div>
                    {canManage ? <div className="flex flex-wrap gap-2">
                      {member.relationshipToHead !== "HEAD" ? <MemberRelationship memberId={member.id} busy={busy} onSubmit={memberAction} /> : null}
                      <EndMember memberId={member.id} busy={busy} onSubmit={memberAction} />
                    </div> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </Section>
  );
}

function HouseholdActions({ household, busy, onAddMember, onTransferHead, onRelocate, onLifecycle }: {
  household: Household;
  busy: boolean;
  onAddMember: (event: FormEvent<HTMLFormElement>) => void;
  onTransferHead: (event: FormEvent<HTMLFormElement>) => void;
  onRelocate: (event: FormEvent<HTMLFormElement>) => void;
  onLifecycle: (action: "dissolve" | "archive" | "restore", event: FormEvent<HTMLFormElement>) => void;
}) {
  if (household.status === "ACTIVE") {
    return <div className="flex flex-wrap gap-2"><AddMember busy={busy} onSubmit={onAddMember} /><TransferHead household={household} busy={busy} onSubmit={onTransferHead} /><Relocate busy={busy} onSubmit={onRelocate} /><LifecycleAction action="dissolve" busy={busy} onSubmit={onLifecycle} /></div>;
  }
  return <div className="flex flex-wrap gap-2">{(household.status === "RELOCATED" || household.status === "DISSOLVED") ? <LifecycleAction action="archive" busy={busy} onSubmit={onLifecycle} /> : null}<LifecycleAction action="restore" busy={busy} onSubmit={onLifecycle} /></div>;
}

function AddMember({ busy, onSubmit }: { busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary="Add a member"><form className="space-y-3" onSubmit={onSubmit}><label><span className={labelClass}>Person ID</span><input className={inputClass} name="personId" required /></label><label><span className={labelClass}>Relationship</span><RelationshipSelect /></label><label><span className={labelClass}>Joined date</span><input className={inputClass} name="joinedAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label><button className={secondaryButtonClass} disabled={busy}>Add member</button></form></ActionPanel>;
}

function TransferHead({ household, busy, onSubmit }: { household: Household; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const candidates = household.members.filter((member) => member.relationshipToHead !== "HEAD");
  if (!candidates.length) return null;
  return <ActionPanel summary="Transfer household head"><form className="space-y-3" onSubmit={onSubmit}><label><span className={labelClass}>New head</span><select className={inputClass} name="newHeadMemberId" required><option value="">Select member</option>{candidates.map((member) => <option key={member.id} value={member.id}>{personDisplayName(member.person)}</option>)}</select></label><label><span className={labelClass}>Former head’s new relationship</span><RelationshipSelect name="formerHeadRelationship" includeHead={false} /></label><ReasonField /><button className={secondaryButtonClass} disabled={busy}>Transfer head</button></form></ActionPanel>;
}

function MemberRelationship({ memberId, busy, onSubmit }: { memberId: string; busy: boolean; onSubmit: (memberId: string, action: "correct", event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary="Correct relationship"><form className="min-w-56 space-y-3" onSubmit={(event) => void onSubmit(memberId, "correct", event)}><RelationshipSelect includeHead={false} /><ReasonField /><button className={secondaryButtonClass} disabled={busy}>Save</button></form></ActionPanel>;
}

function EndMember({ memberId, busy, onSubmit }: { memberId: string; busy: boolean; onSubmit: (memberId: string, action: "end", event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary="End membership" danger><form className="min-w-56 space-y-3" onSubmit={(event) => void onSubmit(memberId, "end", event)}><label><span className={labelClass}>End date</span><input className={inputClass} name="leftAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label><ReasonField /><button className={dangerButtonClass} disabled={busy}>End membership</button></form></ActionPanel>;
}

function Relocate({ busy, onSubmit }: { busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary="Relocate household"><form className="space-y-4" onSubmit={onSubmit}><AddressFields prefix="relocate" /><label><span className={labelClass}>Effective date</span><input className={inputClass} name="effectiveAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label><label><span className={labelClass}>Residency outcome</span><select className={inputClass} name="remainsInBarangay"><option value="true">Remains in barangay</option><option value="false">Relocated outside barangay</option></select></label><ReasonField /><button className={secondaryButtonClass} disabled={busy}>Record relocation</button></form></ActionPanel>;
}

function LifecycleAction({ action, busy, onSubmit }: { action: "dissolve" | "archive" | "restore"; busy: boolean; onSubmit: (action: "dissolve" | "archive" | "restore", event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary={`${action[0].toUpperCase()}${action.slice(1)} household`} danger={action !== "restore"}><form className="space-y-3" onSubmit={(event) => void onSubmit(action, event)}>{action === "dissolve" ? <label><span className={labelClass}>Effective date</span><input className={inputClass} name="effectiveAt" type="date" max={todayDateInput()} defaultValue={todayDateInput()} required /></label> : null}<ReasonField /><button className={secondaryButtonClass} disabled={busy}>Confirm {action}</button></form></ActionPanel>;
}

function ReasonField() { return <label><span className={labelClass}>Reason</span><textarea className={inputClass} name="reason" minLength={5} maxLength={500} rows={2} required /></label>; }

function AddressHistory({ items }: { items: Array<{ validFrom: string; validTo: string; relocationReason: string; address: Household["address"] }> }) {
  if (!items.length) return <Notice>No prior household addresses are recorded.</Notice>;
  return <div className="rounded-lg border border-slate-200 p-4"><h3 className="font-semibold text-slate-900">Prior addresses</h3><ul className="mt-2 divide-y divide-slate-200">{items.map((item, index) => <li className="py-2 text-sm text-slate-600" key={`${item.validTo}-${index}`}><p className="font-medium text-slate-800">{formatAddress(item.address)}</p><p>{formatDate(item.validFrom)}–{formatDate(item.validTo)} · {item.relocationReason}</p></li>)}</ul></div>;
}
