import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./auth-provider";
import { notifySessionExpired } from "./session-events";

const mocks = vi.hoisted(() => ({
  getSessionStatus: vi.fn(),
  logoutSession: vi.fn(),
}));

vi.mock("./auth-api", () => ({
  getSessionStatus: mocks.getSessionStatus,
  logoutSession: mocks.logoutSession,
  loginSession: vi.fn(),
  refreshSession: vi.fn(),
  changePassword: vi.fn(),
}));

describe("AuthProvider reauthentication", () => {
  beforeEach(() => {
    mocks.getSessionStatus.mockReset();
    mocks.logoutSession.mockReset();
    mocks.getSessionStatus.mockResolvedValue({
      status: "authenticated",
      mustChangePassword: false,
      mfaVerified: true,
    });
    mocks.logoutSession.mockResolvedValue(undefined);
  });

  it("keeps the protected page mounted while requiring an explicit sign out", async () => {
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText("authenticated:false:false")).toBeInTheDocument());

    act(() => notifySessionExpired("session-expired"));

    expect(screen.getByText("authenticated:true:false")).toBeInTheDocument();
  });

  it("keeps an unverified first-time session available for MFA enrollment", async () => {
    mocks.getSessionStatus.mockResolvedValue({
      status: "authenticated",
      mustChangePassword: false,
      mfaVerified: false,
    });
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText("authenticated:false:false")).toBeInTheDocument());

    act(() => notifySessionExpired("mfa-required"));

    expect(screen.getByText("authenticated:false:true")).toBeInTheDocument();
  });
});

function AuthProbe() {
  const auth = useAuth();
  return <span>{auth.status}:{String(auth.reauthenticationRequired)}:{String(auth.mfaEnrollmentRequired)}</span>;
}
