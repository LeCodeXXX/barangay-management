"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { PersonSummary } from "../types";
import { personDisplayName } from "../utils";
import { EmptyState, ErrorState, StatusBadge, inputClass, secondaryButtonClass } from "./people-ui";

export function PersonLookup({ label, selected, excludeId, onSelect }: {
  label: ReactNode;
  selected: PersonSummary | null;
  excludeId?: string;
  onSelect: (person: PersonSummary) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PersonSummary[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<PeopleApiError | null>(null);

  async function search(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await peopleApi.searchPeople(query.trim(), 1, 10);
      setResults(response.items.filter((person) => person.id !== excludeId));
      setSearched(true);
    } catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-slate-900">{label}</p>
      {selected ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3">
          <div><p className="font-semibold text-emerald-950">{personDisplayName(selected)}</p><p className="text-xs text-emerald-800">{selected.id}</p></div>
          <StatusBadge status={selected.status} />
        </div>
      ) : null}
      <form className="flex gap-2" onSubmit={search}>
        <input className={inputClass} value={query} onChange={(event) => setQuery(event.target.value)} maxLength={200} placeholder="Enter a name" aria-label="Search for a person" />
        <button className={secondaryButtonClass} disabled={loading} type="submit">{loading ? "Searching…" : "Search"}</button>
      </form>
      {error ? <div className="mt-2"><ErrorState error={error} compact /></div> : null}
      {searched && results.length === 0 ? <div className="mt-2"><EmptyState title="No matches" description="Try a broader name search." /></div> : null}
      {results.length ? (
        <ul className="mt-2 max-h-64 divide-y divide-slate-200 overflow-auto rounded-lg border border-slate-200">
          {results.map((person) => (
            <li key={person.id}>
              <button type="button" className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left hover:bg-slate-50" onClick={() => { onSelect(person); setResults([]); }}>
                <span><span className="block font-medium text-slate-900">{personDisplayName(person)}</span><span className="block text-xs text-slate-500">{person.residentProfile?.residentNumber ?? "No resident number"}</span></span>
                <StatusBadge status={person.status} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
