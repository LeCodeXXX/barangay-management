"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert, Button, FieldFrame, Input, useConfirm } from "@/components/ui";
import { AuthApiError, disableMfaEnrollment } from "../auth-api";
import { useAuth } from "../auth-provider";

export function MfaDisableForm() {
  const auth = useAuth();
  const confirm = useConfirm();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!(await confirm("Disable MFA and revoke all current sessions? You will need to sign in again."))) return;
    setBusy(true);
    setError("");
    try {
      await disableMfaEnrollment(
        String(form.get("currentPassword") ?? ""),
        String(form.get("code") ?? ""),
      );
      await auth.logout();
      router.replace("/login");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof AuthApiError ? failure.message : "MFA could not be disabled.");
      setBusy(false);
    }
  }

  return (
    <details className="border-t border-slate-200 pt-5">
      <summary className="text-sm font-medium text-red-800">Disable an existing MFA enrollment</summary>
      <form onSubmit={submit} className="mt-4 grid max-w-lg gap-4">
        <Alert tone="warning">
          This removes the authenticator credential, revokes every session, and reduces account security. Use it only when replacing or recovering an authenticator.
        </Alert>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <FieldFrame label="Current password" name="disable-mfa-password" required>
          <Input id="disable-mfa-password" name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={200} required disabled={busy} />
        </FieldFrame>
        <FieldFrame label="Authenticator or recovery code" name="disable-mfa-code" required>
          <Input id="disable-mfa-code" name="code" type="text" autoComplete="one-time-code" minLength={6} maxLength={32} required disabled={busy} />
        </FieldFrame>
        <div><Button type="submit" variant="danger" disabled={busy}>{busy ? "Disabling…" : "Disable MFA"}</Button></div>
      </form>
    </details>
  );
}
