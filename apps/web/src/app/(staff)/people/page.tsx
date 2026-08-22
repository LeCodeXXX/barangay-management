import { PeopleDirectory } from "@/features/people/components/people-directory";

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ query?: string | string[]; page?: string | string[] }> }) {
  const params = await searchParams;
  const query = typeof params.query === "string" ? params.query.slice(0, 200) : "";
  const requestedPage = typeof params.page === "string" ? Number.parseInt(params.page, 10) : 1;
  return <PeopleDirectory initialQuery={query} initialPage={Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1} />;
}

