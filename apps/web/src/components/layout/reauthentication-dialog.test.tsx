import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReauthenticationDialog } from "./reauthentication-dialog";

const mocks = vi.hoisted(() => ({
  logout: vi.fn(),
  continueToMfaEnrollment: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  reauthenticationRequired: true,
  mfaEnrollmentRequired: false,
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({
    reauthenticationRequired: mocks.reauthenticationRequired,
    mfaEnrollmentRequired: mocks.mfaEnrollmentRequired,
    continueToMfaEnrollment: mocks.continueToMfaEnrollment,
    logout: mocks.logout,
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push, refresh: mocks.refresh }),
}));

describe("ReauthenticationDialog", () => {
  beforeEach(() => {
    mocks.logout.mockReset();
    mocks.continueToMfaEnrollment.mockReset();
    mocks.replace.mockReset();
    mocks.push.mockReset();
    mocks.refresh.mockReset();
    mocks.reauthenticationRequired = true;
    mocks.mfaEnrollmentRequired = false;
    mocks.logout.mockResolvedValue(undefined);
  });

  it("cannot be dismissed and offers only sign out", async () => {
    render(<ReauthenticationDialog />);

    expect(screen.getByRole("alertdialog", { name: "Sign in again" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /close|cancel/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"));
    expect(mocks.logout).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("sends a first-time unverified session to MFA setup without signing out", () => {
    mocks.reauthenticationRequired = false;
    mocks.mfaEnrollmentRequired = true;
    render(<ReauthenticationDialog />);

    expect(screen.getByRole("alertdialog", { name: "MFA required" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open account security" }));

    expect(mocks.continueToMfaEnrollment).toHaveBeenCalledTimes(1);
    expect(mocks.push).toHaveBeenCalledWith("/security/mfa");
    expect(mocks.logout).not.toHaveBeenCalled();
  });
});
