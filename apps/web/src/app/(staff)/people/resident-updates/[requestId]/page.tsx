import { ResidentUpdateDetail } from "@/features/people/components/resident-update-detail";

export default async function ResidentUpdateDetailPage({ params }: { params: Promise<{ requestId: string }> }) {
  return <ResidentUpdateDetail requestId={(await params).requestId} />;
}

