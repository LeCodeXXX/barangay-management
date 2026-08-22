import { ResidentUpdateForm } from "@/features/people/components/resident-update-form";

export default async function CreateResidentUpdatePage({ params }: { params: Promise<{ personId: string }> }) {
  return <ResidentUpdateForm personId={(await params).personId} />;
}

