import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RequireAuth } from "./require-auth";

const mocks = vi.hoisted(() => ({
  pathname: "/change-password",
  replace: vi.fn(),
  auth: {
    status: "unauthenticated",
    mustChangePassword: false,
    mfaVerified: false,
    restore: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("./auth-provider", () => ({
  useAuth: () => mocks.auth,
}));

describe("RequireAuth redirects", () => {
  beforeEach(() => {
    mocks.pathname = "/change-password";
    mocks.auth.status = "unauthenticated";
    mocks.auth.mustChangePassword = false;
    mocks.replace.mockReset();
  });

  it("does not preserve the password-remediation route after that session is revoked", async () => {
    render(
      <RequireAuth allowPasswordChangeRequired>
        <div>Change password</div>
      </RequireAuth>,
    );

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"));
    expect(mocks.replace).not.toHaveBeenCalledWith(expect.stringContaining("next="));
  });

  it("continues preserving ordinary protected destinations", async () => {
    mocks.pathname = "/people";

    render(
      <RequireAuth>
        <div>People directory</div>
      </RequireAuth>,
    );

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login?next=%2Fpeople"));
  });

  it("sends a forced-password session to the remediation route", async () => {
    mocks.pathname = "/dashboard";
    mocks.auth.status = "authenticated";
    mocks.auth.mustChangePassword = true;

    render(
      <RequireAuth>
        <div>Dashboard</div>
      </RequireAuth>,
    );

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/change-password"));
  });
});
