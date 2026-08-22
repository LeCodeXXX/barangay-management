import { ResidentRegistrationWizard } from "@/features/people/components/resident-registration-wizard";

export default async function ResidentRegistrationPage({ params }: { params: Promise<{ personId: string }> }) {
  return <ResidentRegistrationWizard personId={(await params).personId} />;
}

