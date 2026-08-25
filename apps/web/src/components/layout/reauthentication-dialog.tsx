"use client";

import { LogOut, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/features/auth";

export function ReauthenticationDialog() {
  const auth = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  if (!auth.reauthenticationRequired && !auth.mfaEnrollmentRequired) return null;

  function openMfaEnrollment() {
    auth.continueToMfaEnrollment();
    router.push("/security/mfa");
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await auth.logout();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/55 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="reauthentication-title"
        aria-describedby="reauthentication-description"
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md bg-amber-100 text-amber-800">
            <ShieldAlert className="size-5" />
          </span>
          <div>
            <h2 id="reauthentication-title" className="text-lg font-semibold text-slate-950">{auth.mfaEnrollmentRequired ? "MFA required" : "Sign in again"}</h2>
            <p id="reauthentication-description" className="mt-1.5 text-sm leading-6 text-slate-600">
              {auth.mfaEnrollmentRequired
                ? "For first-time setup, open Account security. If MFA is already enrolled, sign out and sign in with your code."
                : "Your session is no longer valid or fresh MFA is required. Sign out, then sign in again to continue."}
            </p>
          </div>
        </div>
        {auth.mfaEnrollmentRequired ? <button
          type="button"
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          onClick={openMfaEnrollment}
          autoFocus
        >
          <ShieldAlert aria-hidden="true" className="mr-2 size-4" />
          Open account security
        </button> : null}
        <button
          type="button"
          className={`${auth.mfaEnrollmentRequired ? "mt-2 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50" : "mt-5 bg-emerald-700 text-white hover:bg-emerald-800"} inline-flex min-h-11 w-full items-center justify-center rounded-md px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:bg-slate-400`}
          onClick={() => void signOut()}
          disabled={signingOut}
          autoFocus={!auth.mfaEnrollmentRequired}
        >
          <LogOut aria-hidden="true" className="mr-2 size-4" />
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );
}
