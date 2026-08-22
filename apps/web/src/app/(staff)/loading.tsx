import { PageLoading } from "@/components/ui";

export default function StaffLoading() {
  return (
    <div className="grid gap-5">
      <div className="h-10 w-64 animate-pulse rounded-md bg-slate-200" />
      <PageLoading label="Loading staff workspace…" />
    </div>
  );
}
