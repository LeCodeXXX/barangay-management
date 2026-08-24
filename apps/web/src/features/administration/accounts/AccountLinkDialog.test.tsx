import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui";
import type { ManagedAccount } from "../types";
import { AccountLinkDialog } from "./AccountLinkDialog";

const mocks = vi.hoisted(() => ({
  listVerifications: vi.fn(),
  linkAccountToPerson: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

vi.mock("@/features/people/components/person-lookup", () => ({
  PersonLookup: ({ onSelect }: { onSelect: (person: object) => void }) => (
    <button type="button" onClick={() => onSelect({
      id: "49da755f-17c3-4118-b436-a25574bc0036",
      legalFirstName: "Ana",
      legalLastName: "Santos",
      legalMiddleName: null,
      legalSuffix: null,
      unstructuredName: null,
      status: "ACTIVE",
      mergedIntoPersonId: null,
      residentProfile: null,
      createdAt: "2026-08-23T00:00:00.000Z",
      updatedAt: "2026-08-23T00:00:00.000Z",
    })}>Select Ana Santos</button>
  ),
}));

vi.mock("@/features/identity/api", () => ({
  identityApi: { list: mocks.listVerifications },
  getIdentityError: (error: unknown) => error,
}));

vi.mock("../api", () => ({
  administrationApi: { linkAccountToPerson: mocks.linkAccountToPerson },
}));

const account: ManagedAccount = {
  id: "5802ecb9-7cf3-4efd-aafc-f21d4123f221",
  status: "ACTIVE",
  identityStatus: "VERIFIED",
  mfaStatus: "ENROLLED",
  mustChangePassword: false,
  statusChangedAt: null,
  statusReason: null,
  recoveryRequiredAt: null,
  lastLoginAt: null,
  createdAt: "2026-08-23T00:00:00.000Z",
  identifiers: [],
  personLinks: [],
  _count: { sessions: 0, officialAssignments: 0 },
};

describe("AccountLinkDialog", () => {
  beforeEach(() => {
    mocks.listVerifications.mockReset();
    mocks.linkAccountToPerson.mockReset();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mocks.listVerifications.mockResolvedValue({
      items: [{
        id: "d80ce2ab-2763-4e9f-b66f-dd5898020f11",
        purpose: "ACCOUNT_LINK",
        status: "VERIFIED",
        verificationMethod: "In-person document review",
        submittedAt: "2026-08-23T00:00:00.000Z",
        reviewedAt: "2026-08-23T01:00:00.000Z",
        expiresAt: null,
        person: { id: "49da755f-17c3-4118-b436-a25574bc0036", legalFirstName: "Ana", legalLastName: "Santos", unstructuredName: null, status: "ACTIVE" },
        account: { id: account.id, status: "ACTIVE", identityStatus: "VERIFIED", mfaStatus: "ENROLLED" },
        _count: { evidence: 1 },
      }],
      page: 1,
      pageSize: 25,
      total: 1,
    });
    mocks.linkAccountToPerson.mockResolvedValue({ id: "link-1" });
  });

  it("uses a matching verified case instead of asking staff to paste its ID", async () => {
    const onLinked = vi.fn().mockResolvedValue(undefined);
    render(<ConfirmProvider><AccountLinkDialog account={account} onClose={vi.fn()} onLinked={onLinked} /></ConfirmProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Select Ana Santos" }));
    await waitFor(() => expect(mocks.listVerifications).toHaveBeenCalledWith({
      accountId: account.id,
      personId: "49da755f-17c3-4118-b436-a25574bc0036",
      status: "VERIFIED",
      pageSize: 25,
    }));
    fireEvent.change(await screen.findByLabelText("Verified identity case"), {
      target: { value: "d80ce2ab-2763-4e9f-b66f-dd5898020f11" },
    });
    fireEvent.change(screen.getByLabelText("Recovery reason"), { target: { value: "Restore the verified staff account link" } });
    fireEvent.click(screen.getByRole("button", { name: "Link verified account" }));
    const confirmationDialog = screen.getByText("Please confirm").closest('[role="dialog"]') as HTMLElement | null;
    fireEvent.click(within(confirmationDialog!).getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(mocks.linkAccountToPerson).toHaveBeenCalledWith(
      account.id,
      "49da755f-17c3-4118-b436-a25574bc0036",
      "d80ce2ab-2763-4e9f-b66f-dd5898020f11",
      "Restore the verified staff account link",
    ));
    expect(onLinked).toHaveBeenCalledOnce();
  });
});
