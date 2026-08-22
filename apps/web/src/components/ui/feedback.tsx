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

export function PageLoading({ label = "Loading records…" }: { label?: string }) {
  return (
    <div role="status" className="grid gap-3 py-4" aria-label={label}>
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((item) => <div key={item} className="h-12 animate-pulse rounded-md bg-slate-200" />)}
    </div>
  );
}
