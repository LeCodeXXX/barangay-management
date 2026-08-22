"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../auth-provider";
import { FormError } from "./form-error";

interface ChangePasswordFormProps {
  onSuccess?: () => void | Promise<void>;
}

export function ChangePasswordForm({ onSuccess }: ChangePasswordFormProps) {
  const auth = useAuth();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (newPassword !== confirmation) {
      setError("The new password and confirmation do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("The new password must be different from the current password.");
      return;
    }

    setSubmitting(true);
    try {
      await auth.changePassword({ currentPassword, newPassword });
      if (onSuccess) {
        await onSuccess();
      } else {
        router.replace("/login?passwordChanged=1");
        router.refresh();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The password could not be changed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormError message={error} />

      <PasswordField
        id="current-password"
        label="Current password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={setCurrentPassword}
        minLength={8}
        disabled={submitting}
      />
      <PasswordField
        id="new-password"
        label="New password"
        autoComplete="new-password"
        value={newPassword}
        onChange={setNewPassword}
        minLength={12}
        disabled={submitting}
        help="Use at least 12 characters."
      />
      <PasswordField
        id="confirm-password"
        label="Confirm new password"
        autoComplete="new-password"
        value={confirmation}
        onChange={setConfirmation}
        minLength={12}
        disabled={submitting}
      />

      <button
        type="submit"
        disabled={submitting || currentPassword.length < 8 || newPassword.length < 12 || confirmation.length < 12}
        className="min-h-11 w-full rounded-md bg-green-700 px-4 font-medium text-white hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {submitting ? "Changing password…" : "Change password"}
      </button>
    </form>
  );
}

interface PasswordFieldProps {
  id: string;
  label: string;
  autoComplete: string;
  value: string;
  onChange(value: string): void;
  minLength: number;
  disabled: boolean;
  help?: string;
}

function PasswordField({
  id,
  label,
  autoComplete,
  value,
  onChange,
  minLength,
  disabled,
  help,
}: PasswordFieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">{label}</label>
      <input
        id={id}
        name={id}
        type="password"
        autoComplete={autoComplete}
        required
        minLength={minLength}
        maxLength={200}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100 disabled:bg-slate-100"
        aria-describedby={help ? `${id}-help` : undefined}
      />
      {help ? <p id={`${id}-help`} className="text-xs text-slate-500">{help}</p> : null}
    </div>
  );
}
