import { PersonWorkspace } from "@/features/people/components/person-workspace";

export default async function PersonPage({ params }: { params: Promise<{ personId: string }> }) {
  return <PersonWorkspace personId={(await params).personId} />;
}

