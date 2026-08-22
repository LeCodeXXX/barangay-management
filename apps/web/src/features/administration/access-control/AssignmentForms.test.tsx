import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AssignmentRole } from "../types";
import { ScopeReplacementDialog } from "./AssignmentForms";

const requestScopeReplacement = vi.hoisted(() => vi.fn());

vi.mock("../api", () => ({
  administrationApi: { requestScopeReplacement },
}));

const grant: AssignmentRole = {
  id: "grant-1",
  status: "ACTIVE",
  startsAt: "2026-01-01T00:00:00.000Z",
  endsAt: null,
  role: { id: "role-1", code: "CLERK", name: "Barangay clerk" },
  scopes: [
    { scopeType: "PUROK", scopeValue: "1", startsAt: null, endsAt: null },
    { scopeType: "PROGRAM", scopeValue: "SENIOR_SUPPORT", startsAt: null, endsAt: null },
  ],
};

describe("ScopeReplacementDialog", () => {
  it("preserves every current scope in a full replacement request", async () => {
    requestScopeReplacement.mockResolvedValue({ id: "request-1", status: "PENDING" });
    const onRequested = vi.fn();
    render(<ScopeReplacementDialog grant={grant} onClose={vi.fn()} onRequested={onRequested} />);

    expect(screen.getByLabelText("Scope 1 value")).toHaveValue("1");
    expect(screen.getByLabelText("Scope 2 value")).toHaveValue("SENIOR_SUPPORT");
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Align operational coverage" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit replacement" }));

    await waitFor(() => expect(requestScopeReplacement).toHaveBeenCalledWith(
      "grant-1",
      [
        { scopeType: "PUROK", scopeValue: "1" },
        { scopeType: "PROGRAM", scopeValue: "SENIOR_SUPPORT" },
      ],
      "Align operational coverage",
    ));
    expect(onRequested).toHaveBeenCalledOnce();
  });
});
