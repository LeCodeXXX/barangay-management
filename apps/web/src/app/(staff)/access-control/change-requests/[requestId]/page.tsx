import { AccessChangeReviewPage } from "@/features/administration/access-control/AccessChangeReviewPage";

export default async function Page({ params }: { params: Promise<{ requestId: string }> }) {
  return <AccessChangeReviewPage requestId={(await params).requestId} />;
}
