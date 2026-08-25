import { StaffShell } from "@/components/layout/staff-shell";
import { PermissionProvider, RequireAuth } from "@/features/auth";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth fallback={<StaffSessionLoading />}>
      <PermissionProvider>
        <StaffShell>{children}</StaffShell>
      </PermissionProvider>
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
