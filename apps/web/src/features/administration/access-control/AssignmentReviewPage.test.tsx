import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui";
import type { OfficialAssignmentReview } from "../types";
import { AssignmentReviewPage } from "./AssignmentReviewPage";

const api = vi.hoisted(() => ({
  getAssignment: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

vi.mock("@/features/auth", () => ({
  PERMISSIONS: {
    ACCESS_CONTROL_APPROVE_ASSIGNMENT: "approve",
    ACCESS_CONTROL_MANAGE_ASSIGNMENT_ROLES: "manage-roles",
    ACCESS_CONTROL_MANAGE_OVERRIDES: "manage-overrides",
    ACCESS_CONTROL_MANAGE_ROLES: "load-roles",
    ACCESS_CONTROL_SUSPEND_ASSIGNMENT: "suspend",
    ACCESS_CONTROL_RESUME_ASSIGNMENT: "resume",
    ACCESS_CONTROL_END_ASSIGNMENT: "end",
    ACCESS_CONTROL_REVOKE_ASSIGNMENT: "revoke",
  },
  usePermissions: () => ({ hasPermission: () => false }),
}));

vi.mock("../api", () => ({ administrationApi: api }));

const assignment: OfficialAssignmentReview = {
  id: "assignment-1",
  status: "ACTIVE",
  effectiveStatus: "SCHEDULED",
  startAt: "2026-09-01T00:00:00.000Z",
  endAt: null,
  sourceOfAuthority: "Barangay appointment",
  notes: null,
  createdByAccountId: "creator-1",
  createdAt: "2026-08-25T00:00:00.000Z",
  approvedByAccountId: "approver-1",
  approvedAt: "2026-08-25T01:00:00.000Z",
  suspendedAt: null,
  suspensionReason: null,
  endedAt: null,
  endReason: null,
  revokedAt: null,
  revocationReason: null,
  person: { id: "person-1", legalFirstName: "Demo", legalLastName: "Clerk", unstructuredName: null, status: "ACTIVE" },
  account: {
    id: "account-1",
    status: "ACTIVE",
    identityStatus: "VERIFIED",
    mfaStatus: "ENROLLED",
    mustChangePassword: false,
    personLinks: [{ personId: "person-1" }],
  },
  position: { id: "position-1", code: "RECORDS_CLERK", name: "Records Clerk", active: true },
  roles: [{
    id: "grant-1",
    status: "ACTIVE",
    startsAt: "2026-09-01T00:00:00.000Z",
    endsAt: null,
    role: { id: "role-1", code: "PEOPLE_ENCODER", name: "People Encoder", active: true, requiresMfa: false },
    scopes: [{ scopeType: "BARANGAY", scopeValue: "CURRENT", startsAt: null, endsAt: null }],
  }],
  overrides: [],
  review: { canApprove: false, temporaryPasswordChanged: true, checks: [] },
};

describe("AssignmentReviewPage effective dates", () => {
  beforeEach(() => {
    api.getAssignment.mockReset();
    api.getAssignment.mockResolvedValue(assignment);
  });

  it("shows assignment and role start dates with the role MFA requirement", async () => {
    render(<ConfirmProvider><AssignmentReviewPage assignmentId={assignment.id} /></ConfirmProvider>);

    expect(await screen.findByText("Assignment starts")).toBeInTheDocument();
    expect(screen.getByText("Role starts")).toBeInTheDocument();
    expect(screen.getByText("Role MFA")).toBeInTheDocument();
    expect(screen.getByText("Not required")).toBeInTheDocument();
    expect(screen.getAllByText(/Sep 1, 2026/)).toHaveLength(2);
  });
});
