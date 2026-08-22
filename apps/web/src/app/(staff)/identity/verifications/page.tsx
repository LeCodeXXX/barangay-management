import { IdentityVerificationQueue } from "@/features/identity/components/IdentityVerificationQueue";
import type { IdentityVerificationStatus } from "@/features/identity/types";

const statuses = new Set<IdentityVerificationStatus>(["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED", "EXPIRED"]);

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string | string[]; page?: string | string[] }> }) {
  const params = await searchParams;
  const candidate = typeof params.status === "string" ? params.status : "";
  const status = statuses.has(candidate as IdentityVerificationStatus) ? candidate as IdentityVerificationStatus : "";
  const requestedPage = typeof params.page === "string" ? Number.parseInt(params.page, 10) : 1;
  return <IdentityVerificationQueue initialStatus={status} initialPage={Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1} />;
}
