import { SessionsPage } from "@/features/administration/accounts/SessionsPage";

export default async function Page({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  return <SessionsPage accountId={accountId} />;
}

