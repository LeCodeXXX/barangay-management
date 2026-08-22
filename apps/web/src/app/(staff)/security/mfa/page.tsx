import type { Metadata } from "next";
import { MfaEnrollment } from "@/features/auth";
import { PageHeader } from "@/components/ui";
import { MfaDisableForm } from "@/features/auth/components/mfa-disable-form";
import Link from "next/link";

export const metadata: Metadata = { title: "Account security" };

export default function AccountSecurityPage() {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Account security"
        description="Enroll a time-based authenticator for privileged staff operations. Recovery codes are shown once."
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Security" }]}
      />
      <section className="max-w-2xl rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <MfaEnrollment />
        <div className="mt-6"><MfaDisableForm /></div>
      </section>
      <section className="max-w-2xl border-t border-slate-200 pt-5">
        <h2 className="text-base font-semibold text-slate-950">Password</h2>
        <p className="mt-1 text-sm text-slate-600">Changing your password revokes current sessions and requires a fresh sign-in.</p>
        <Link href="/change-password" className="mt-3 inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">Change password</Link>
      </section>
    </div>
  );
}
