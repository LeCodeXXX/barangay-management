import { RegistrationDetail } from "@/features/people/components/registration-detail";

export default async function Page({ params }: { params: Promise<{ requestId: string }> }) {
  return <RegistrationDetail requestId={(await params).requestId} />;
}
