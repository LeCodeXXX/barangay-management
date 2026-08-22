import type { Metadata } from "next";
import { LoginForm } from "@/features/auth";

export const metadata: Metadata = { title: "Staff sign in" };

interface LoginPageProps {
  searchParams: Promise<{ next?: string; passwordChanged?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const query = await searchParams;
  const nextPath = safeNextPath(query.next);

  return (
    <main className="grid min-h-screen bg-slate-100 lg:grid-cols-[minmax(300px,0.85fr)_minmax(420px,1.15fr)]">
      <section className="hidden bg-green-900 px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md bg-white font-semibold text-green-900">BM</div>
          <span className="font-semibold">Barangay Management System</span>
        </div>
        <div className="max-w-lg">
          <p className="text-sm font-medium text-green-200">Authorized staff access</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight">Reliable records for responsible barangay service.</h1>
          <p className="mt-4 text-sm leading-7 text-green-100">
            Access to personal records and administration tools is permission-controlled and audited.
          </p>
        </div>
        <p className="text-xs text-green-200">Use only the account issued to you.</p>
      </section>
      <section className="grid place-items-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 lg:hidden">
            <p className="text-sm font-semibold text-green-900">Barangay Management System</p>
          </div>
          <h1 className="text-2xl font-semibold text-slate-950">Staff sign in</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Enter your staff account credentials to continue.</p>
          {query.passwordChanged === "1" ? (
            <p role="status" className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900">
              Password changed. Sign in again with your new password.
            </p>
          ) : null}
          <div className="mt-6"><LoginForm redirectTo={nextPath} /></div>
        </div>
      </section>
    </main>
  );
}

function safeNextPath(value?: string): string {
  return value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/dashboard";
}
