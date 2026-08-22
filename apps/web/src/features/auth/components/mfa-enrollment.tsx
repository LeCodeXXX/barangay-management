"use client";

import { useState, type FormEvent } from "react";
import { beginMfaEnrollment, confirmMfaEnrollment } from "../auth-api";
import { useAuth } from "../auth-provider";
import type { MfaEnrollmentSetup } from "../types";
import { FormError } from "./form-error";

interface MfaEnrollmentProps {
  onComplete?: () => void | Promise<void>;
}

export function MfaEnrollment({ onComplete }: MfaEnrollmentProps) {
  const auth = useAuth();
  const [setup, setSetup] = useState<MfaEnrollmentSetup | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function startEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const enrollment = await beginMfaEnrollment(currentPassword);
      setSetup(enrollment);
      setCurrentPassword("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "MFA enrollment could not be started.");
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const result = await confirmMfaEnrollment(code.trim());
      setRecoveryCodes(result.recoveryCodes);
      setSetup(null);
      setCode("");
      try {
        await auth.refresh();
      } catch {
        setNotice("MFA is enrolled. Sign in again if the updated session is not recognized.");
      }
      await onComplete?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "MFA enrollment could not be confirmed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyText(value: string, successMessage: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(successMessage);
      setError(null);
    } catch {
      setError("Copying is unavailable. Select and copy the value manually.");
    }
  }

  if (recoveryCodes) {
    return (
      <section className="space-y-4" aria-labelledby="mfa-recovery-title">
        <div className="border border-green-200 bg-green-50 p-4 text-sm text-green-900">
          <h2 id="mfa-recovery-title" className="font-semibold">MFA enrollment complete</h2>
          <p className="mt-1">
            Save these one-time recovery codes now. They will not be shown again.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-2 border border-slate-200 bg-slate-50 p-4 font-mono text-sm sm:grid-cols-2">
          {recoveryCodes.map((recoveryCode) => <li key={recoveryCode}>{recoveryCode}</li>)}
        </ul>
        <button
          type="button"
          onClick={() => void copyText(recoveryCodes.join("\n"), "Recovery codes copied.")}
          className="min-h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
        >
          Copy recovery codes
        </button>
        <LiveNotice message={notice} />
        <FormError message={error} />
      </section>
    );
  }

  if (!setup) {
    return (
      <form onSubmit={startEnrollment} className="space-y-4" noValidate>
        <p className="text-sm text-slate-600">
          Confirm your password before connecting an authenticator app.
        </p>
        <FormError message={error} />
        <div className="space-y-1.5">
          <label htmlFor="mfa-current-password" className="block text-sm font-medium text-slate-800">
            Current password
          </label>
          <input
            id="mfa-current-password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            maxLength={200}
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            disabled={submitting}
            className="min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100 disabled:bg-slate-100"
          />
        </div>
        <button
          type="submit"
          disabled={submitting || currentPassword.length < 8}
          className="min-h-11 rounded-md bg-green-700 px-4 font-medium text-white hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {submitting ? "Preparing setup…" : "Set up MFA"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={confirmEnrollment} className="space-y-4" noValidate>
      <div className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">Connect your authenticator</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>Open your authenticator app and add an account manually.</li>
          <li>Enter the setup key below, then enter the generated six-digit code.</li>
        </ol>
      </div>

      <div className="border border-slate-200 bg-slate-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Setup key</p>
        <code className="mt-1 block break-all text-base font-semibold text-slate-950">{setup.secret}</code>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copyText(setup.secret, "Setup key copied.")}
            className="min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
          >
            Copy setup key
          </button>
          <a
            href={setup.otpauthUri}
            className="inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
          >
            Open authenticator app
          </a>
        </div>
      </div>

      <LiveNotice message={notice} />
      <FormError message={error} />

      <div className="space-y-1.5">
        <label htmlFor="mfa-confirmation-code" className="block text-sm font-medium text-slate-800">
          Six-digit code
        </label>
        <input
          id="mfa-confirmation-code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          required
          minLength={6}
          maxLength={6}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          disabled={submitting}
          className="min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base tracking-widest text-slate-950 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100 disabled:bg-slate-100"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={submitting || code.length !== 6}
          className="min-h-11 rounded-md bg-green-700 px-4 font-medium text-white hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {submitting ? "Confirming…" : "Confirm MFA"}
        </button>
        <button
          type="button"
          onClick={() => {
            setSetup(null);
            setCode("");
            setError(null);
            setNotice(null);
          }}
          disabled={submitting}
          className="min-h-11 rounded-md border border-slate-300 bg-white px-4 font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:bg-slate-100"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function LiveNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return <p role="status" className="text-sm text-green-800">{message}</p>;
}
