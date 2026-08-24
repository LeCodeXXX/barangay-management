import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui";
import type { RegistrationDetail as RegistrationRecord } from "../types";
import { RegistrationDetail } from "./registration-detail";

const api = vi.hoisted(() => ({
  getRegistration: vi.fn(),
  uploadRegistrationEvidence: vi.fn(),
  submitRegistration: vi.fn(),
  startRegistrationReview: vi.fn(),
  decideRegistration: vi.fn(),
  createNonresidentAssessment: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

vi.mock("../services/people-api", () => ({
  peopleApi: api,
  getPeopleError: (error: unknown) => error,
}));

const draft: RegistrationRecord = {
  id: "registration-1",
  status: "DRAFT",
  submissionChannel: "STAFF_ASSISTED",
  residentSince: "2026-01-01T00:00:00.000Z",
  submittedByAccountId: null,
  receivedByAccountId: "staff-1",
  submittedAt: null,
  reviewedByAccountId: null,
  reviewedAt: null,
  decisionReasonCode: null,
  reviewNotes: null,
  resultingResidentProfileId: null,
  createdAt: "2026-08-23T00:00:00.000Z",
  updatedAt: "2026-08-23T00:00:00.000Z",
  applicantPerson: {
    id: "person-1",
    legalFirstName: "Ana",
    legalLastName: "Santos",
    unstructuredName: null,
    birthDate: "1990-01-01T00:00:00.000Z",
    sexAtBirth: "FEMALE",
    status: "ACTIVE",
    residentProfile: null,
  },
  account: null,
  proposedAddress: { purok: "1", street: "Mabini Street" },
  proposedHouseholdId: null,
  proposedHousehold: null,
  proposedHouseholdRelationship: null,
  evidence: [],
  assessments: [],
};

describe("RegistrationDetail draft recovery", () => {
  beforeEach(() => {
    for (const method of Object.values(api)) method.mockReset();
    api.getRegistration.mockResolvedValue(draft);
    api.uploadRegistrationEvidence.mockResolvedValue({ id: "evidence-1" });
    api.submitRegistration.mockResolvedValue({ id: draft.id, status: "SUBMITTED" });
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("allows staff to upload evidence and submit a recovered draft", async () => {
    render(<ConfirmProvider><RegistrationDetail requestId={draft.id} /></ConfirmProvider>);
    expect(await screen.findByText("Evidence metadata")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Upload evidence" }));
    fireEvent.change(screen.getByLabelText("Evidence type"), { target: { value: "Barangay certification" } });
    const file = new File(["evidence"], "evidence.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("PDF, JPEG, or PNG"), { target: { files: [file] } });
    fireEvent.submit(within(screen.getByRole("dialog")).getByRole("button", { name: "Upload evidence" }).closest("form")!);

    await waitFor(() => expect(api.uploadRegistrationEvidence).toHaveBeenCalledWith(draft.id, expect.any(FormData)));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close dialog" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));
    const confirmationDialog = screen.getByText("Please confirm").closest('[role="dialog"]') as HTMLElement | null;
    fireEvent.click(within(confirmationDialog!).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(api.submitRegistration).toHaveBeenCalledWith(draft.id));
  });
});
