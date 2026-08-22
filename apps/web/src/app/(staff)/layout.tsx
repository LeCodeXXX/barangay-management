import { StaffShell } from "@/components/layout/staff-shell";
import { RequireAuth } from "@/features/auth";
import { StaffAccountActions } from "@/components/layout/staff-account-actions";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth fallback={<StaffSessionLoading />}>
      <StaffShell accountActions={<StaffAccountActions />}>{children}</StaffShell>
    </RequireAuth>
  );
}

function StaffSessionLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4">
      <p role="status" className="text-sm text-slate-600">Checking your staff session…</p>
    </main>
  );
}
