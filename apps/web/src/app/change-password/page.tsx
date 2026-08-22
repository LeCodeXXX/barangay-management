import type { Metadata } from "next";
import { ChangePasswordForm, RequireAuth } from "@/features/auth";

export const metadata: Metadata = { title: "Change password" };

export default function ChangePasswordPage() {
  return (
    <RequireAuth allowPasswordChangeRequired fallback={<SessionCheck />}>
      <main className="grid min-h-screen place-items-center bg-slate-100 px-4 py-10">
        <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold text-green-900">Barangay Management System</p>
          <h1 className="mt-4 text-2xl font-semibold text-slate-950">Change your password</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Temporary passwords must be replaced before privileged work can continue. Changing it signs out all current sessions.
          </p>
          <div className="mt-6"><ChangePasswordForm /></div>
        </section>
      </main>
    </RequireAuth>
  );
}

function SessionCheck() {
  return <main className="grid min-h-screen place-items-center"><p role="status" className="text-sm text-slate-600">Checking your session…</p></main>;
}
