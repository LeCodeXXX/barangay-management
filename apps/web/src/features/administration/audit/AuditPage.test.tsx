import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuditEvent } from "../types";
import { AuditPage } from "./AuditPage";

const mocks = vi.hoisted(() => ({ listAuditEvents: vi.fn() }));

vi.mock("../api", () => ({ administrationApi: { listAuditEvents: mocks.listAuditEvents } }));

const auditEvent: AuditEvent = {
  id: "audit-1",
  actorAccountId: "ad0696eb-6bb3-4e45-bf6b-78bcee7a35d0",
  actorPersonId: "96e8a71d-11bc-4a62-bd4b-4a26b87a1e02",
  officialAssignmentId: "4fa7e2c1-50b3-482d-a5c3-5db16d203712",
  officialAssignmentIds: ["4fa7e2c1-50b3-482d-a5c3-5db16d203712"],
  actingRoleCodes: ["ACCESS_APPROVER"],
  actingPositionCode: "PUNONG_BARANGAY",
  actingPositionCodes: ["PUNONG_BARANGAY"],
  authorizationPermissionCode: "ACCESS_CONTROL_APPROVE_CHANGES",
  authorizationScopeType: "BARANGAY",
  authorizationScopeValue: "barangay-1",
  subjectPersonId: "56fa7b1c-013e-49f9-8695-685499521dd1",
  action: "ASSIGNMENT_APPROVED",
  targetType: "OfficialAssignment",
  targetId: "0849d710-9a6d-4cd0-ae35-3b1487198e89",
  intakeChannel: "STAFF_ASSISTED",
  contextType: "OfficialAssignment",
  contextId: "0849d710-9a6d-4cd0-ae35-3b1487198e89",
  reason: "Verified eligibility and approved the appointment.",
  occurredAt: "2026-08-24T08:00:00.000Z",
};

describe("AuditPage", () => {
  beforeEach(() => {
    mocks.listAuditEvents.mockReset();
    mocks.listAuditEvents.mockResolvedValue({ items: [auditEvent], page: 1, pageSize: 25, total: 1 });
  });

  it("keeps the list compact and opens complete details when a row is selected", async () => {
    render(<AuditPage />);

    await waitFor(() => expect(mocks.listAuditEvents).toHaveBeenCalled());
    expect(screen.getByText("Assignment Approved")).toBeInTheDocument();
    expect(screen.queryByText("Authority snapshot")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open details for Assignment Approved/ }));

    expect(screen.getByRole("dialog", { name: "Assignment Approved" })).toBeInTheDocument();
    expect(screen.getByText("Authority snapshot")).toBeInTheDocument();
    expect(screen.getByText(auditEvent.targetId)).toBeInTheDocument();
    expect(screen.getByText(auditEvent.reason!)).toBeInTheDocument();
  });
});
