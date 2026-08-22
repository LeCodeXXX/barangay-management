import { ResidentUpdateQueue } from "@/features/people/components/resident-update-queue";

const statuses = new Set(["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"]);

export default async function ResidentUpdateQueuePage({ searchParams }: { searchParams: Promise<{ status?: string | string[]; personId?: string | string[]; page?: string | string[] }> }) {
  const params = await searchParams;
  const candidate = typeof params.status === "string" ? params.status : "";
  const status = statuses.has(candidate) ? candidate : "";
  const personId = typeof params.personId === "string" ? params.personId : "";
  const requestedPage = typeof params.page === "string" ? Number.parseInt(params.page, 10) : 1;
  return <ResidentUpdateQueue initialStatus={status} initialPersonId={personId} initialPage={Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1} />;
}

