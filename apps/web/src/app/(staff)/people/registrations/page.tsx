import { RegistrationQueue } from "@/features/people/components/registration-queue";
import type { RequestStatus } from "@/features/people/types";

const statuses = new Set<RequestStatus>(["DRAFT", "SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"]);

export default async function RegistrationQueuePage({ searchParams }: { searchParams: Promise<{ status?: string | string[]; page?: string | string[] }> }) {
  const params = await searchParams;
  const candidate = typeof params.status === "string" ? params.status : "";
  const status = statuses.has(candidate as RequestStatus) ? candidate as RequestStatus : "";
  const requestedPage = typeof params.page === "string" ? Number.parseInt(params.page, 10) : 1;
  return <RegistrationQueue initialStatus={status} initialPage={Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1} />;
}

