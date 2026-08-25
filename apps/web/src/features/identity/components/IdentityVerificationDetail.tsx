"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui";
import { PERMISSIONS, usePermissions } from "@/features/auth";
import {
  ActionPanel,
  DefinitionList,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  Section,
  StatusBadge,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/features/people/components/people-ui";
import { formatDate, formatDateTime, humanize, personDisplayName } from "@/features/people/utils";
import { getIdentityError, identityApi, type IdentityApiError } from "../api";
import type { IdentityEvidence, IdentityVerificationDetail as VerificationDetail } from "../types";

export function IdentityVerificationDetail({ verificationId }: { verificationId: string }) {
  const confirm = useConfirm();
  const permissions = usePermissions();
  const [record, setRecord] = useState<VerificationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<IdentityApiError | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setRecord(await identityApi.get(verificationId)); }
    catch (failure) { setError(getIdentityError(failure)); }
    finally { setLoading(false); }
  }, [verificationId]);

  useEffect(() => { void load(); }, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      await action();
      setMessage(success);
      await load();
      return true;
    } catch (failure) {
      setError(getIdentityError(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (await run(() => identityApi.uploadEvidence(verificationId, evidenceForm(formElement)), "Identity evidence uploaded.")) formElement.reset();
  }

  async function replace(evidenceId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (await run(
      () => identityApi.replaceEvidence(verificationId, evidenceId, evidenceForm(formElement)),
      "Replacement evidence uploaded; the previous record remains in history.",
    )) formElement.reset();
  }

  async function invalidate(evidenceId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!(await confirm("Invalidate this evidence record? It can no longer support approval."))) return;
    await run(() => identityApi.invalidateEvidence(evidenceId, reason), "Evidence invalidated.");
  }

  async function decide(decision: "approve" | "reject", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const notes = String(values.get("notes") ?? "").trim();
    if (!(await confirm(`${decision === "approve" ? "Approve" : "Reject"} this identity verification?`))) return;
    await run(() => identityApi.decide(verificationId, decision, {
      reasonCode: String(values.get("reasonCode") ?? "").trim(),
      ...(notes ? { notes } : {}),
    }), `Identity verification ${decision === "approve" ? "approved" : "rejected"}.`);
  }

  if (loading) return <LoadingState label="Loading identity verification" />;
  if (error && !record) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!record) return null;
  const open = record.status === "PENDING" || record.status === "UNDER_REVIEW";
  const canManageEvidence = permissions.hasPermission(PERMISSIONS.IDENTITY_EVIDENCE_MANAGE);

  return (
    <div>
      <PageHeader
        title="Identity verification review"
        description={`${personDisplayName(record.person)} · ${humanize(record.purpose)}`}
        backHref="/identity/verifications"
        actions={<StatusBadge status={record.status} />}
      />
      {message ? <div className="mb-4"><Notice kind="success">{message}</Notice></div> : null}
      {error ? <div className="mb-4"><ErrorState error={error} compact /></div> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <Section
          title="Overview"
          description="Person identity and verification case details."
          featured
          actions={<Link className={secondaryButtonClass} href={`/people/${record.person.id}`}>Open person</Link>}
        >
          <div className="mb-5 flex flex-wrap gap-2">
            <StatusBadge status={record.person.status} />
            <StatusBadge status={record.status} />
          </div>
          <DefinitionList highlighted items={[
            { label: "Person", value: <Link className="font-semibold text-emerald-700 hover:underline" href={`/people/${record.person.id}`}>{personDisplayName(record.person)}</Link> },
            { label: "Birth date", value: formatDate(record.person.birthDate) },
            { label: "Verification method", value: record.verificationMethod },
            { label: "Purpose", value: humanize(record.purpose) },
            { label: "Submitted", value: formatDateTime(record.submittedAt) },
            { label: "Reviewed", value: formatDateTime(record.reviewedAt) },
            { label: "Existing account", value: record.account?.id },
            { label: "Account readiness", value: record.account ? `${humanize(record.account.status)} · identity ${humanize(record.account.identityStatus)} · MFA ${humanize(record.account.mfaStatus)}` : "No existing account attached" },
            { label: "Decision reason", value: record.rejectionReasonCode },
            { label: "Review notes", value: record.reviewNotes },
          ]} />
        </Section>
        <aside className="rounded-lg border border-slate-200 p-4">
          <h2 className="font-semibold text-slate-950">Decision rule</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Approval requires at least one active, non-expired evidence record. Only safe metadata is displayed; files remain protected in storage.</p>
          {record.account && !record.account.personLinks.some((link) => link.personId === record.person.id) ? <div className="mt-3"><Notice kind="warning">This account is not currently linked to the person. Approval verifies identity but does not create the link automatically.</Notice></div> : null}
        </aside>
      </div>

      <section className="mt-5 rounded-lg border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="text-lg font-semibold text-slate-950">Evidence history</h2><p className="mt-1 text-sm text-slate-600">Replacement and invalidation preserve the original metadata for audit history.</p></div>{open && canManageEvidence ? <EvidenceUpload busy={busy} onSubmit={upload} /> : null}</div>
        {record.evidence.length === 0 ? <div className="mt-4"><EmptyState title="No identity evidence" description="Upload evidence before approving this case." /></div> : (
          <ul className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
            {record.evidence.map((evidence) => <EvidenceRow key={evidence.id} evidence={evidence} open={open && canManageEvidence} busy={busy} onReplace={replace} onInvalidate={invalidate} />)}
          </ul>
        )}
      </section>

      {open ? (
        <section className="mt-5 grid gap-4 lg:grid-cols-2">
          <DecisionForm decision="approve" busy={busy} onSubmit={decide} />
          <DecisionForm decision="reject" busy={busy} onSubmit={decide} />
        </section>
      ) : null}
    </div>
  );
}

function EvidenceRow({ evidence, open, busy, onReplace, onInvalidate }: {
  evidence: IdentityEvidence;
  open: boolean;
  busy: boolean;
  onReplace: (evidenceId: string, event: FormEvent<HTMLFormElement>) => void;
  onInvalidate: (evidenceId: string, event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <li className="py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900">{evidence.evidenceType}</p><StatusBadge status={evidence.status} /></div><p className="mt-1 break-all text-sm text-slate-600">{evidence.originalFileName} · {Math.ceil(evidence.fileSize / 1024)} KB</p><p className="mt-1 text-xs text-slate-500">{evidence.issuingAuthority ?? "No issuing authority"} · {evidence.maskedDocumentNumber ?? "No document number"} · Expires {formatDate(evidence.expiresAt)}</p>{evidence.statusReason ? <p className="mt-1 text-sm text-slate-600">Status reason: {evidence.statusReason}</p> : null}</div>
        {open && evidence.status === "ACTIVE" ? <div className="grid gap-2 sm:min-w-64"><EvidenceReplacement evidenceId={evidence.id} busy={busy} onSubmit={onReplace} /><ActionPanel summary="Invalidate" danger><form className="space-y-3" onSubmit={(event) => void onInvalidate(evidence.id, event)}><label><span className={labelClass}>Reason</span><textarea className={inputClass} name="reason" minLength={5} maxLength={500} rows={2} required /></label><button className={dangerButtonClass} disabled={busy}>Invalidate evidence</button></form></ActionPanel></div> : null}
      </div>
    </li>
  );
}

function EvidenceUpload({ busy, onSubmit }: { busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary="Upload evidence" modal><EvidenceForm busy={busy} submitLabel="Upload evidence" onSubmit={onSubmit} /></ActionPanel>;
}

function EvidenceReplacement({ evidenceId, busy, onSubmit }: { evidenceId: string; busy: boolean; onSubmit: (evidenceId: string, event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary="Replace evidence"><EvidenceForm busy={busy} submitLabel="Upload replacement" requireReason onSubmit={(event) => onSubmit(evidenceId, event)} /></ActionPanel>;
}

function EvidenceForm({ busy, submitLabel, requireReason = false, onSubmit }: { busy: boolean; submitLabel: string; requireReason?: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form className="grid gap-3" onSubmit={(event) => void onSubmit(event)}>{requireReason ? <label><span className={labelClass}>Replacement reason</span><textarea className={inputClass} name="reason" minLength={5} maxLength={500} rows={2} required /></label> : null}<label><span className={labelClass}>Evidence type</span><input className={inputClass} name="evidenceType" minLength={2} maxLength={80} required /></label><label><span className={labelClass}>Issuing authority</span><input className={inputClass} name="issuingAuthority" maxLength={120} /></label><label><span className={labelClass}>Masked document number</span><input className={inputClass} name="maskedDocumentNumber" maxLength={80} /></label><div className="grid gap-3 sm:grid-cols-2"><label><span className={labelClass}>Issued date</span><input className={inputClass} name="issuedAt" type="date" /></label><label><span className={labelClass}>Expiry date</span><input className={inputClass} name="expiresAt" type="date" /></label></div><label><span className={labelClass}>PDF, JPEG, or PNG</span><input className={inputClass} name="file" type="file" accept="application/pdf,image/jpeg,image/png" required /></label><button className={secondaryButtonClass} disabled={busy}>{submitLabel}</button></form>;
}

function DecisionForm({ decision, busy, onSubmit }: { decision: "approve" | "reject"; busy: boolean; onSubmit: (decision: "approve" | "reject", event: FormEvent<HTMLFormElement>) => void }) {
  return <ActionPanel summary={decision === "approve" ? "Approve identity" : "Reject identity verification"} danger={decision === "reject"} modal><form className="space-y-3" onSubmit={(event) => void onSubmit(decision, event)}><label><span className={labelClass}>Decision reason code</span><input className={inputClass} name="reasonCode" minLength={2} maxLength={80} defaultValue={decision === "approve" ? "IDENTITY_MATCH_CONFIRMED" : "IDENTITY_NOT_CONFIRMED"} required /></label><label><span className={labelClass}>Review notes</span><textarea className={inputClass} name="notes" maxLength={1000} rows={3} /></label><button className={decision === "approve" ? primaryButtonClass : dangerButtonClass} disabled={busy}>{busy ? "Processing…" : decision === "approve" ? "Approve identity" : "Reject verification"}</button></form></ActionPanel>;
}

function evidenceForm(formElement: HTMLFormElement): FormData {
  const form = new FormData(formElement);
  for (const key of ["issuingAuthority", "maskedDocumentNumber", "issuedAt", "expiresAt", "reason"]) {
    if (!String(form.get(key) ?? "").trim()) form.delete(key);
  }
  return form;
}
