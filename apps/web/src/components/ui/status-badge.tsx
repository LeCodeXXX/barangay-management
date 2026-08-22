const statusColors: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-800",
  APPROVED: "bg-green-100 text-green-800",
  VERIFIED: "bg-green-100 text-green-800",
  SUBMITTED: "bg-blue-100 text-blue-800",
  UNDER_REVIEW: "bg-blue-100 text-blue-800",
  PENDING: "bg-amber-100 text-amber-900",
  DRAFT: "bg-slate-100 text-slate-700",
  INACTIVE: "bg-slate-100 text-slate-700",
  SUSPENDED: "bg-amber-100 text-amber-900",
  EXPIRED: "bg-slate-100 text-slate-700",
  ENDED: "bg-slate-100 text-slate-700",
  REJECTED: "bg-red-100 text-red-800",
  REVOKED: "bg-red-100 text-red-800",
  DISABLED: "bg-red-100 text-red-800",
  CLOSED: "bg-red-100 text-red-800",
};

export function StatusBadge({ status }: { status: string }) {
  const label = status.replaceAll("_", " ").toLowerCase().replace(/^./, (character) => character.toUpperCase());
  return <span className={`inline-flex rounded px-2 py-1 text-xs font-medium ${statusColors[status] ?? "bg-slate-100 text-slate-700"}`}>{label}</span>;
}
