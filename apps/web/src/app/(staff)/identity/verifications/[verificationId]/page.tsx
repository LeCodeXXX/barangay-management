import { IdentityVerificationDetail } from "@/features/identity/components/IdentityVerificationDetail";

export default async function Page({ params }: { params: Promise<{ verificationId: string }> }) {
  return <IdentityVerificationDetail verificationId={(await params).verificationId} />;
}
