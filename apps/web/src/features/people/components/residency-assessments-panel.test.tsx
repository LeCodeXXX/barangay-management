import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui";
import { ResidencyAssessmentsPanel } from "./residency-assessments-panel";

const api = vi.hoisted(() => ({
  listResidencyAssessments: vi.fn(),
  createNonresidentAssessment: vi.fn(),
}));

vi.mock("../services/people-api", () => ({
  peopleApi: api,
  getPeopleError: (error: unknown) => error,
}));

describe("ResidencyAssessmentsPanel", () => {
  beforeEach(() => {
    api.listResidencyAssessments.mockResolvedValue([]);
    api.createNonresidentAssessment.mockResolvedValue({ id: "assessment-1" });
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("records only a standalone contextual assessment", async () => {
    render(<ConfirmProvider><ResidencyAssessmentsPanel personId="person-1" canAssess /></ConfirmProvider>);
    expect(await screen.findByText("No residency assessments")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Record a non-resident assessment"));
    expect(screen.queryByLabelText(/registration request/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Result"), { target: { value: "CONFIRMED_NON_RESIDENT" } });
    fireEvent.change(screen.getByLabelText("Reason code"), { target: { value: "OUTSIDE_BARANGAY" } });
    fireEvent.change(screen.getByLabelText("Notes (optional)"), { target: { value: "Validated during staff review." } });
    fireEvent.click(screen.getByRole("button", { name: "Record assessment" }));
    const confirmationDialog = screen.getByText("Please confirm").closest('[role="dialog"]') as HTMLElement | null;
    fireEvent.click(within(confirmationDialog!).getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(api.createNonresidentAssessment).toHaveBeenCalledWith("person-1", {
      result: "CONFIRMED_NON_RESIDENT",
      reasonCode: "OUTSIDE_BARANGAY",
      notes: "Validated during staff review.",
    }));
  });

  it("does not offer a new assessment for an active resident", async () => {
    render(<ConfirmProvider><ResidencyAssessmentsPanel personId="person-1" canAssess={false} /></ConfirmProvider>);
    await screen.findByText("No residency assessments");
    expect(screen.queryByText("Record a non-resident assessment")).not.toBeInTheDocument();
    expect(screen.getByText(/only be recorded for an active person/i)).toBeInTheDocument();
  });
});
