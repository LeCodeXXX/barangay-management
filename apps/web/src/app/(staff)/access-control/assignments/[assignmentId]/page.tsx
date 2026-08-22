import { AssignmentReviewPage } from "@/features/administration/access-control/AssignmentReviewPage";

export default async function Page({ params }: { params: Promise<{ assignmentId: string }> }) {
  return <AssignmentReviewPage assignmentId={(await params).assignmentId} />;
}
