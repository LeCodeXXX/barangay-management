"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ActionPanel,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  Section,
  StatusBadge,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/features/people/components/people-ui";
import { formatDateTime, humanize } from "@/features/people/utils";
import { getIdentityError, identityApi, type IdentityApiError } from "../api";
import type { IdentityVerificationPurpose, IdentityVerificationSummary } from "../types";

export function PersonIdentityPanel({ personId }: { personId: string }) {
  const [items, setItems] = useState<IdentityVerificationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<IdentityApiError | null>(null);
  const [createdId, setCreatedId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems((await identityApi.list({ personId, pageSize: 20 })).items);
    } catch (failure) {
      setError(getIdentityError(failure));
    } finally {
      setLoading(false);
    }
  }, [personId]);

  useEffect(() => { void load(); }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    const accountId = String(values.get("accountId") ?? "").trim();
    setBusy(true);
    setError(null);
    setCreatedId("");
    try {
      const verification = await identityApi.create({
        personId,
        purpose: String(values.get("purpose")) as IdentityVerificationPurpose,
        verificationMethod: String(values.get("verificationMethod") ?? "").trim(),
        ...(accountId ? { accountId } : {}),
      });
      formElement.reset();
      setCreatedId(verification.id);
      await load();
    } catch (failure) {
      setError(getIdentityError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section
      title="Identity verification"
      description="Verify the person and supporting evidence before provisioning staff access or recovering an account link."
    >
      {createdId ? <div className="mb-4"><Notice kind="success">Verification case created. <Link className="font-semibold underline" href={`/identity/verifications/${createdId}`}>Open the case and add evidence.</Link></Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} onRetry={error.status === 403 ? undefined : () => void load()} compact /></div> : null}
      {loading ? <LoadingState label="Loading identity cases" /> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="No identity verification" description="Open a case before creating staff access for this person." /> : null}
      {!loading && items.length ? (
        <ul className="mb-5 divide-y divide-slate-200 border-y border-slate-200">
          {items.map((item) => (
            <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between" key={item.id}>
              <div>
                <div className="flex flex-wrap items-center gap-2"><p className="font-medium text-slate-900">{humanize(item.purpose)}</p><StatusBadge status={item.status} /></div>
                <p className="mt-1 text-sm text-slate-600">{item.verificationMethod} · {item._count.evidence} evidence record(s) · {formatDateTime(item.submittedAt)}</p>
              </div>
              <Link className="text-sm font-semibold text-emerald-700 hover:underline" href={`/identity/verifications/${item.id}`}>Open case</Link>
            </li>
          ))}
        </ul>
      ) : null}
      {error?.status === 403 ? null : (
        <ActionPanel summary="Open an identity-verification case">
          <form className="grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={create}>
            <label><span className={labelClass}>Purpose</span><select className={inputClass} name="purpose" defaultValue="GENERAL_IDENTITY" required><option value="GENERAL_IDENTITY">General identity / staff onboarding</option><option value="OFFICIAL_ASSIGNMENT">Official assignment</option><option value="ACCOUNT_LINK">Account-link recovery</option></select></label>
            <label><span className={labelClass}>Verification method</span><input className={inputClass} name="verificationMethod" minLength={3} maxLength={80} required placeholder="In-person document review" /></label>
            <label className="sm:col-span-2"><span className={labelClass}>Account ID (only when verifying an existing account)</span><input className={inputClass} name="accountId" pattern="[0-9a-fA-F-]{36}" placeholder="Leave blank for staff onboarding before account creation" /></label>
            <div className="sm:col-span-2"><button className={primaryButtonClass} disabled={busy}>{busy ? "Creating…" : "Create verification case"}</button></div>
          </form>
        </ActionPanel>
      )}
    </Section>
  );
}
