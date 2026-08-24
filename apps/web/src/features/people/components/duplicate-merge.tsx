"use client";

import Link from "next/link";
import { Info } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { MergeReview, PersonSummary } from "../types";
import { formatDate, humanize, personDisplayName } from "../utils";
import { PersonLookup } from "./person-lookup";
import { MergeHistory } from "./merge-history";
import {
  ErrorState,
  Notice,
  PageHeader,
  StatusBadge,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";

export function DuplicateMerge({ initialSourcePersonId }: { initialSourcePersonId?: string }) {
  const confirm = useConfirm();
  const [source, setSource] = useState<PersonSummary | null>(null);
  const [target, setTarget] = useState<PersonSummary | null>(null);
  const [review, setReview] = useState<MergeReview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [mergeId, setMergeId] = useState("");

  useEffect(() => {
    if (!initialSourcePersonId) return;
    void peopleApi.getPerson(initialSourcePersonId).then(setSource).catch((failure) => setError(getPeopleError(failure)));
  }, [initialSourcePersonId]);

  async function runReview() {
    if (!source || !target) return;
    setBusy(true); setError(null); setReview(null);
    try { setReview(await peopleApi.getMergeReview(source.id, target.id)); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setBusy(false); }
  }

  async function merge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!review || review.blockers.length || !(await confirm(`Merge ${personDisplayName(review.source)} into ${personDisplayName(review.target)}? The record to merge will become inactive, and all new work will use the record you keep.`))) return;
    setBusy(true); setError(null);
    try { setMergeId((await peopleApi.mergePeople(review, reason)).id); }
    catch (failure) {
      const mergeError = getPeopleError(failure);
      setError(mergeError);
      if (mergeError.status === 409) setReview(null);
    } finally { setBusy(false); }
  }

  function chooseSource(person: PersonSummary) { setSource(person); setReview(null); setMergeId(""); }
  function chooseTarget(person: PersonSummary) { setTarget(person); setReview(null); setMergeId(""); }
  return (
    <div>
      <PageHeader title="Duplicate-person merge" description="Choose the duplicate record to merge and the person record to keep. After merging, new work uses the record you keep while existing history remains traceable." backHref="/people" />
      <Notice kind="warning" title="Confirm which record to keep">The record to merge becomes inactive. The record to keep stays active and is used for all new work. Check both selections before you continue.</Notice>
      {error ? <div className="mt-4"><ErrorState error={error} compact /></div> : null}
      {error?.status === 409 ? <div className="mt-3"><Notice kind="warning">A record changed after review or another lifecycle rule blocked the merge. Select both records and review them again.</Notice></div> : null}
      {mergeId ? (
        <div className="mt-5"><Notice kind="success" title="People merged">Merge record {mergeId} was created. <Link className="font-semibold underline" href={`/people/${target!.id}`}>Open the kept person record.</Link></Notice></div>
      ) : (
        <>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="rounded-lg border border-red-200 bg-red-50/30 p-4"><PersonLookup label={<MergeTerm label="1. Record to merge" description="This is the duplicate record that becomes inactive after merging. Its existing history remains connected to it." />} selected={source} excludeId={target?.id} onSelect={chooseSource} /></div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/30 p-4"><PersonLookup label={<MergeTerm label="2. Record to keep" description="This record stays active after merging and must be used for all new work." />} selected={target} excludeId={source?.id} onSelect={chooseTarget} /></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={primaryButtonClass} type="button" disabled={!source || !target || busy} onClick={() => void runReview()}>{busy ? "Reviewing…" : "Review merge impact"}</button>
            {source && target ? <button className={secondaryButtonClass} type="button" onClick={() => { const oldSource = source; setSource(target); setTarget(oldSource); setReview(null); }}>Swap direction</button> : null}
          </div>
        </>
      )}

      {review && !mergeId ? (
        <div className="mt-6 space-y-5">
          <div className="grid gap-4 lg:grid-cols-2"><MergePersonCard title="Record to merge (becomes inactive)" person={review.source} /><MergePersonCard title="Record to keep (stays active)" person={review.target} /></div>
          {review.blockers.length ? <Notice kind="error" title="Merge blocked"><ul className="list-disc space-y-1 pl-5">{review.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul></Notice> : <Notice kind="success">No active-authority blocker was found at review time. The backend will validate both records again during merge.</Notice>}
          <section className="rounded-lg border border-slate-200 p-4"><h2 className="font-semibold text-slate-950">Downstream impact availability</h2><div className="mt-3 overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th className="py-2 pr-4">Module</th><th className="py-2 pr-4">Count</th><th className="py-2">Note</th></tr></thead><tbody className="divide-y divide-slate-200">{review.downstreamImpact.map((impact) => <tr key={impact.module}><td className="py-3 pr-4 font-medium">{humanize(impact.module.replaceAll("-", " "))}</td><td className="py-3 pr-4">{impact.available ? impact.affectedRecordCount : "Unavailable"}</td><td className="py-3 text-slate-600">{impact.note}</td></tr>)}</tbody></table></div></section>
          <Notice title="What happens after merging">{review.mergeBehavior}</Notice>
          {!review.blockers.length ? <form className="max-w-2xl space-y-3 rounded-lg border border-red-200 p-4" onSubmit={merge}><label><span className={labelClass}>Merge reason</span><textarea className={inputClass} name="reason" minLength={10} maxLength={1000} rows={4} required /></label><button className={dangerButtonClass} disabled={busy}>{busy ? "Merging…" : "Confirm merge"}</button></form> : null}
        </div>
      ) : null}
      <div className="mt-10 border-t border-slate-200 pt-8"><MergeHistory key={mergeId || "merge-history"} /></div>
    </div>
  );
}

function MergeTerm({ label, description }: { label: string; description: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {label}
      <span className="group relative inline-flex">
        <button type="button" className="rounded-sm text-slate-500 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" aria-label={`${label}: ${description}`}>
          <Info aria-hidden="true" className="size-4" />
        </button>
        <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-64 -translate-x-1/2 rounded-md bg-slate-900 px-3 py-2 text-xs font-normal leading-5 text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          {description}
        </span>
      </span>
    </span>
  );
}

function MergePersonCard({ title, person }: { title: string; person: MergeReview["source"] }) {
  return <section className="rounded-lg border border-slate-200 p-4"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-slate-950">{title}</h2><StatusBadge status={person.status} /></div><p className="mt-3 text-lg font-semibold text-slate-950">{personDisplayName(person)}</p><p className="text-sm text-slate-600">Birth date: {formatDate(person.birthDate)} · Resident: {person.residentProfile?.residentNumber ?? "No"}</p><dl className="mt-3 grid grid-cols-2 gap-2 text-sm">{Object.entries(person._count).map(([label, count]) => <div key={label}><dt className="text-xs uppercase text-slate-500">{humanize(label)}</dt><dd className="font-semibold text-slate-900">{count}</dd></div>)}</dl>{person.activeOfficialAssignments ? <p className="mt-3 text-sm font-semibold text-red-700">{person.activeOfficialAssignments} current official assignment(s)</p> : null}</section>;
}
