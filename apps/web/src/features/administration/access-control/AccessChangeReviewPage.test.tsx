import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui";
import type { AccessChangeReview } from "../types";
import { AccessChangeReviewPage } from "./AccessChangeReviewPage";

const api = vi.hoisted(() => ({
  getChangeRequestReview: vi.fn(),
  approveChangeRequest: vi.fn(),
  reviewChangeRequest: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

vi.mock("../api", () => ({ administrationApi: api }));

const review: AccessChangeReview = {
  id: "change-1",
  type: "PERMISSION_OVERRIDE_GRANT",
  status: "PENDING",
  reason: "Temporary election encoding support",
  requestedAt: "2026-08-23T00:00:00.000Z",
  reviewedAt: null,
  reviewReason: null,
  appliedAt: null,
  requester: { id: "requester-1", person: { id: "person-1", name: "Requesting Officer" } },
  reviewer: null,
  reviewerIsRequester: false,
  canApprove: true,
  canReject: true,
  stale: false,
  warnings: [],
  target: { kind: "OFFICIAL_ASSIGNMENT", id: "assignment-1", label: "Ana Santos · Secretary" },
  changes: [
    { key: "effect", label: "Effect", currentValue: null, proposedValue: "ALLOW" },
    { key: "dates", label: "Effective dates", currentValue: null, proposedValue: "2026-08-23T00:00:00.000Z to 2026-09-01T00:00:00.000Z" },
  ],
};

describe("AccessChangeReviewPage", () => {
  beforeEach(() => {
    api.getChangeRequestReview.mockReset();
    api.approveChangeRequest.mockReset();
    api.reviewChangeRequest.mockReset();
    api.getChangeRequestReview.mockResolvedValue(review);
    api.approveChangeRequest.mockResolvedValue({ id: review.id, status: "APPROVED" });
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("shows a readable authority comparison and applies an approved request", async () => {
    render(<ConfirmProvider><AccessChangeReviewPage requestId={review.id} /></ConfirmProvider>);

    expect(await screen.findByText("Effective dates")).toBeInTheDocument();
    expect(screen.getByText("Allow")).toBeInTheDocument();
    expect(screen.getByText("2026-08-23T00:00:00.000Z to 2026-09-01T00:00:00.000Z")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Approve and apply" }));
    const confirmationDialog = screen.getByText("Please confirm").closest('[role="dialog"]') as HTMLElement | null;
    fireEvent.click(within(confirmationDialog!).getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(api.approveChangeRequest).toHaveBeenCalledWith(review.id));
    expect(await screen.findByText("Access-control change approved and applied.")).toBeInTheDocument();
  });
});
