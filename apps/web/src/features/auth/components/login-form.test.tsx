import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "./login-form";

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));

vi.mock("../auth-provider", () => ({
  useAuth: () => ({ login: mocks.login }),
}));

describe("LoginForm redirects", () => {
  beforeEach(() => {
    mocks.login.mockReset();
    mocks.replace.mockReset();
    mocks.refresh.mockReset();
    mocks.login.mockResolvedValue({
      status: "authenticated",
      mustChangePassword: false,
      mfaVerified: false,
    });
  });

  it("ignores a stale change-password destination after a successful login", async () => {
    render(<LoginForm redirectTo="/change-password" />);

    fireEvent.change(screen.getByLabelText("Email or account identifier"), {
      target: { value: "staff@example.gov.ph" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "new-password-value" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Sign in" }).closest("form")!);

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
    expect(mocks.replace).not.toHaveBeenCalledWith("/change-password");
  });

  it("still sends sessions flagged by the backend to change their password", async () => {
    mocks.login.mockResolvedValue({
      status: "authenticated",
      mustChangePassword: true,
      mfaVerified: false,
    });
    render(<LoginForm redirectTo="/people" />);

    fireEvent.change(screen.getByLabelText("Email or account identifier"), {
      target: { value: "bootstrap-admin" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "temporary-password" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Sign in" }).closest("form")!);

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/change-password"));
  });
});
