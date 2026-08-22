import { AuditPage, type AuditFilters } from "@/features/administration/audit/AuditPage";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const values = await searchParams;
  const filters: AuditFilters = {
    ...filterValue(values.targetType, "targetType"),
    ...filterValue(values.targetId, "targetId"),
    ...filterValue(values.subjectPersonId, "subjectPersonId"),
  };
  const requestedPage = Number(single(values.page) ?? "1");
  const initialPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  return <AuditPage initialFilters={filters} initialPage={initialPage} />;
}

function single(input: string | string[] | undefined): string | undefined {
  return typeof input === "string" ? input : undefined;
}

function filterValue(input: string | string[] | undefined, key: keyof AuditFilters): AuditFilters {
  const parsed = single(input)?.trim();
  return parsed ? { [key]: parsed } : {};
}
