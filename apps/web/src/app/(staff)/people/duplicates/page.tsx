import { DuplicateMerge } from "@/features/people/components/duplicate-merge";

export default async function DuplicateMergePage({ searchParams }: { searchParams: Promise<{ sourcePersonId?: string | string[] }> }) {
  const value = (await searchParams).sourcePersonId;
  return <DuplicateMerge initialSourcePersonId={typeof value === "string" ? value : undefined} />;
}

