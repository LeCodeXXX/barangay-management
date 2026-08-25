import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AssignmentListView, OfficialAssignment, PaginatedResponse } from "../types";
import { AssignmentsPage } from "./AssignmentsPage";

const api = vi.hoisted(() => ({
  listAssignments: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => <a href={href} {...props}>{children}</a>,
}));

vi.mock("@/features/auth", () => ({
  PERMISSIONS: {
    ACCESS_CONTROL_CREATE_ASSIGNMENT: "create-assignment",
    IDENTITY_ACCOUNT_ADMIN: "account-admin",
    ACCESS_CONTROL_MANAGE_POSITIONS: "manage-positions",
    ACCESS_CONTROL_MANAGE_ROLES: "manage-roles",
  },
  usePermissions: () => ({ hasPermission: () => false }),
}));

vi.mock("../api", () => ({ administrationApi: api }));

const scheduledAssignment = assignmentFixture({
  id: "scheduled-assignment",
  status: "ACTIVE",
  effectiveStatus: "SCHEDULED",
  name: "Demo Clerk",
});
const revokedAssignment = assignmentFixture({
  id: "revoked-assignment",
  status: "REVOKED",
  effectiveStatus: "REVOKED",
  name: "Former Secretary",
});

describe("AssignmentsPage lifecycle views", () => {
  beforeEach(() => {
    api.listAssignments.mockReset();
    api.listAssignments.mockImplementation(async (_page: number, view: AssignmentListView) => (
      page(view === "history" ? revokedAssignment : scheduledAssignment)
    ));
  });

  it("separates current assignments from history and labels only meaningful statuses", async () => {
    render(<AssignmentsPage />);

    const currentArticle = await screen.findByRole("article");
    expect(within(currentArticle).getByText("Demo Clerk")).toBeInTheDocument();
    expect(within(currentArticle).getByText("Scheduled")).toBeInTheDocument();
    expect(within(currentArticle).queryByText("Account")).not.toBeInTheDocument();
    expect(within(currentArticle).getByText(/Starts Sep 1, 2026/)).toBeInTheDocument();
    expect(api.listAssignments).toHaveBeenCalledWith(1, "current");

    fireEvent.click(screen.getByRole("tab", { name: "Assignment history" }));

    await waitFor(() => expect(api.listAssignments).toHaveBeenCalledWith(1, "history"));
    const historyArticle = await screen.findByRole("article");
    expect(within(historyArticle).getByText("Former Secretary")).toBeInTheDocument();
    expect(within(historyArticle).getByText("Revoked")).toBeInTheDocument();
    expect(within(historyArticle).getByRole("link", { name: /View history/i })).toBeInTheDocument();
  });
});

function assignmentFixture({ id, status, effectiveStatus, name }: {
  id: string;
  status: OfficialAssignment["status"];
  effectiveStatus: NonNullable<OfficialAssignment["effectiveStatus"]>;
  name: string;
}): OfficialAssignment {
  const [legalFirstName, legalLastName] = name.split(" ");
  return {
    id,
    status,
    effectiveStatus,
    startAt: "2026-09-01T00:00:00.000Z",
    endAt: null,
    person: { id: `${id}-person`, legalFirstName: legalFirstName ?? null, legalLastName: legalLastName ?? null, unstructuredName: null },
    account: { id: `${id}-account`, status: "ACTIVE" },
    position: { id: `${id}-position`, code: "RECORDS_CLERK", name: "Records Clerk" },
    roles: [{
      id: `${id}-role`,
      status: status === "REVOKED" ? "REVOKED" : "ACTIVE",
      startsAt: "2026-09-01T00:00:00.000Z",
      endsAt: null,
      role: { id: "role-1", code: "PEOPLE_ENCODER", name: "People Encoder" },
      scopes: [{ scopeType: "BARANGAY", scopeValue: "CURRENT", startsAt: null, endsAt: null }],
    }],
  };
}

function page(item: OfficialAssignment): PaginatedResponse<OfficialAssignment> {
  return { items: [item], page: 1, pageSize: 25, total: 1 };
}
