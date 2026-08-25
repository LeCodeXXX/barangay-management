import Link from "next/link";
import { PERMISSIONS, type PermissionCode } from "@/features/auth/permission-codes";
import { PermissionGate } from "@/features/auth/permission-provider";
import { PageHeading, Panel } from "../ui";

const sections: Array<{ href: string; title: string; description: string; permission: PermissionCode }> = [
  { href: "/access-control/assignments", title: "Official assignments", description: "Create, approve, suspend, restore, end, or revoke time-bound staff authority.", permission: PERMISSIONS.ACCESS_CONTROL_VIEW_ASSIGNMENTS },
  { href: "/access-control/change-requests", title: "Access-change queue", description: "Independently review requested role, scope, and permission changes.", permission: PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES },
  { href: "/access-control/roles", title: "Roles and permissions", description: "Maintain role definitions and submit permission bundles for separate approval.", permission: PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES },
  { href: "/access-control/positions", title: "Positions", description: "Maintain descriptive positions and their recommended default roles.", permission: PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS },
  { href: "/access-control/conflict-policies", title: "Role conflicts", description: "Prevent incompatible duties on the same assignment or account.", permission: PERMISSIONS.ACCESS_CONTROL_MANAGE_CONFLICT_POLICIES },
  { href: "/access-control/bootstrap-governance", title: "Bootstrap governance", description: "Perform the one-time transition to separated access administration and approval.", permission: PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES },
];

export function AccessControlHome() {
  return (
    <div className="space-y-6">
      <PageHeading title="Access control" description="Manage staff authority through explicit assignments, scoped roles, independent approvals, and auditable lifecycle actions." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sections.map((section) => (
          <PermissionGate key={section.href} permission={section.permission}>
          <Link href={section.href} className="group rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2">
            <Panel className="h-full p-5 transition-colors group-hover:border-green-950 group-hover:bg-green-900">
              <h2 className="font-semibold text-slate-950 group-hover:text-white">{section.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 group-hover:text-green-50">{section.description}</p>
              <span className="mt-4 inline-block text-sm font-medium text-emerald-700 group-hover:text-white">Open section →</span>
            </Panel>
          </Link>
          </PermissionGate>
        ))}
      </div>
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        <strong>Separation of duties:</strong> authority-increasing requests stay pending until a different authorized staff member approves them. Position titles alone do not grant permissions.
      </div>
    </div>
  );
}
