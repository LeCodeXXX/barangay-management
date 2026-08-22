import { EditPersonForm } from "@/features/people/components/person-form";

export default async function EditPersonPage({ params }: { params: Promise<{ personId: string }> }) {
  return <EditPersonForm personId={(await params).personId} />;
}

