import Link from "next/link";

type AlertTone = "info" | "success" | "warning" | "danger";

const tones: Record<AlertTone, string> = {
  info: "border-blue-200 bg-blue-50 text-blue-900",
  success: "border-green-200 bg-green-50 text-green-900",
  warning: "border-amber-200 bg-amber-50 text-amber-950",
  danger: "border-red-200 bg-red-50 text-red-900",
};

export function Alert({ tone = "info", title, children }: { tone?: AlertTone; title?: string; children: React.ReactNode }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}>
      {title ? <p className="font-semibold">{title}</p> : null}
      <div className={title ? "mt-1" : ""}>{children}</div>
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="border-y border-slate-200 px-4 py-10 text-center">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function PageLoading({ label = "Loading records…" }: { label?: string }) {
  return (
    <div role="status" className="grid gap-3 py-4" aria-label={label}>
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((item) => <div key={item} className="h-12 animate-pulse rounded-md bg-slate-200" />)}
    </div>
  );
}

export function PermissionDenied() {
  return (
    <EmptyState
      title="Permission required"
      description="Your account does not have permission to view this area. If you believe this is incorrect, contact an access-control administrator."
      action={<Link href="/dashboard" className="text-sm font-medium text-green-800 underline underline-offset-4">Return to dashboard</Link>}
    />
  );
}
