import Link from "next/link";
import { PageHeader } from "@/components/ui";

const workflowGroups = [
  {
    title: "People operations",
    description: "Maintain person, resident, household, and supporting records.",
    links: [
      { label: "Find a person", href: "/people", detail: "Search the authoritative people directory." },
      { label: "Review resident updates", href: "/people/resident-updates", detail: "Compare and decide formal correction requests." },
      { label: "Review possible duplicates", href: "/people/duplicates", detail: "Inspect records before a controlled merge." },
      { label: "View registration queue", href: "/people/registrations", detail: "Monitor staff-assisted resident registrations." },
      { label: "Classification definitions", href: "/people/classifications", detail: "Maintain the controlled resident classification catalog." },
    ],
  },
  {
    title: "Administration",
    description: "Manage staff identity and temporary official authority.",
    links: [
      { label: "Manage accounts", href: "/accounts", detail: "Review masked accounts and active sessions." },
      { label: "Official assignments", href: "/access-control/assignments", detail: "Create and manage scoped appointments." },
      { label: "Pending access changes", href: "/access-control/change-requests", detail: "Independently approve or reject authority changes." },
      { label: "Audit log", href: "/audit", detail: "Trace sensitive actions and authority at the time." },
    ],
  },
];

export default function DashboardPage() {
  return (
    <div className="grid gap-7">
      <PageHeader
        title="Staff dashboard"
        description="Choose a workflow. Counts are intentionally omitted until the API provides authoritative operational summaries."
      />
      <div className="grid gap-8 xl:grid-cols-2">
        {workflowGroups.map((group) => (
          <section key={group.title} aria-labelledby={group.title.replaceAll(" ", "-")} className="min-w-0">
            <div className="mb-3">
              <h2 id={group.title.replaceAll(" ", "-")} className="text-lg font-semibold text-slate-950">{group.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{group.description}</p>
            </div>
            <div className="divide-y divide-slate-200 border-y border-slate-200 bg-white">
              {group.links.map((link) => (
                <Link key={link.href} href={link.href} className="group flex min-h-20 items-center justify-between gap-4 px-4 py-3 hover:bg-green-50">
                  <span>
                    <span className="block text-sm font-medium text-slate-950 group-hover:text-green-900">{link.label}</span>
                    <span className="mt-1 block text-xs leading-5 text-slate-600">{link.detail}</span>
                  </span>
                  <span aria-hidden="true" className="text-green-800">→</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
