import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ManagedAccount } from "../types";
import { AccountDetailsDialog } from "./AccountDetailsDialog";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

const enrolledAccount: ManagedAccount = {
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
  _count: { sessions: 0, officialAssignments: 1 },
};

const handlers = {
  onClose: vi.fn(),
  onStatusAction: vi.fn(),
  onMfaRecovery: vi.fn(),
  onLink: vi.fn(),
  onUnlink: vi.fn(),
};

describe("AccountDetailsDialog MFA states", () => {
  it("separates ordinary MFA enrollment from forced re-enrollment", () => {
    render(
      <AccountDetailsDialog
        account={enrolledAccount}
        canManageLinks={false}
        canRequireMfaRecovery
        canViewSessions={false}
        {...handlers}
      />,
    );

    expect(screen.getByText("MFA enrollment")).toBeInTheDocument();
    expect(screen.getByText("Forced MFA re-enrollment")).toBeInTheDocument();
    expect(screen.getByText("Not required")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Force MFA re-enrollment/i })).toBeInTheDocument();
    expect(screen.queryByText("MFA recovery required")).not.toBeInTheDocument();
  });

  it("hides the reset action when forced re-enrollment is already required", () => {
    render(
      <AccountDetailsDialog
        account={{ ...enrolledAccount, mfaStatus: "RECOVERY_REQUIRED", recoveryRequiredAt: "2026-08-25T00:00:00.000Z" }}
        canManageLinks={false}
        canRequireMfaRecovery
        canViewSessions={false}
        {...handlers}
      />,
    );

    expect(screen.getByText(/Required since/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Force MFA re-enrollment/i })).not.toBeInTheDocument();
  });
});
