"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../auth-provider";
import type { AuthenticatedState } from "../types";
import { FormError } from "./form-error";

interface LoginFormProps {
  redirectTo?: string;
  onSuccess?: (state: AuthenticatedState) => void | Promise<void>;
}

export function LoginForm({ redirectTo = "/dashboard", onSuccess }: LoginFormProps) {
  const auth = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const state = await auth.login({
        identifier: identifier.trim(),
        password,
        ...(mfaCode.trim() ? { mfaCode: mfaCode.trim() } : {}),
      });
      if (onSuccess) {
        await onSuccess(state);
      } else {
        router.replace(state.mustChangePassword ? "/change-password" : safeInternalPath(redirectTo));
        router.refresh();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign in could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormError message={error} />

      <div className="space-y-1.5">
        <label htmlFor="login-identifier" className="block text-sm font-medium text-slate-800">
          Email or account identifier
        </label>
        <input
          id="login-identifier"
          name="identifier"
          type="text"
          autoComplete="username"
          required
          minLength={3}
          maxLength={320}
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          disabled={submitting}
          className="min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100 disabled:bg-slate-100"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">
          Password
        </label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={8}
          maxLength={200}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={submitting}
          className="min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100 disabled:bg-slate-100"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="login-mfa-code" className="block text-sm font-medium text-slate-800">
          Authenticator or recovery code <span className="font-normal text-slate-500">(if enrolled)</span>
        </label>
        <input
          id="login-mfa-code"
          name="mfaCode"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          minLength={6}
          maxLength={32}
          value={mfaCode}
          onChange={(event) => setMfaCode(event.target.value)}
          disabled={submitting}
          className="min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base tracking-wide text-slate-950 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100 disabled:bg-slate-100"
          aria-describedby="login-mfa-help"
        />
        <p id="login-mfa-help" className="text-xs text-slate-500">
          Enter the current six-digit code or a one-time recovery code when using MFA.
        </p>
      </div>

      <button
        type="submit"
        disabled={submitting || !identifier.trim() || password.length < 8}
        className="min-h-11 w-full rounded-md bg-green-700 px-4 font-medium text-white hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {submitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

function safeInternalPath(path: string): string {
  const pathname = path.split(/[?#]/u, 1)[0];
  const isAuthenticationRoute = pathname === "/login" || pathname === "/change-password";

  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") && !isAuthenticationRoute
    ? path
    : "/dashboard";
}
