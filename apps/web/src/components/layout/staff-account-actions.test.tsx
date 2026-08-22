import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { StaffAccountActions } from "./staff-account-actions";

const mocks = vi.hoisted(() => ({
  logout: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => <a href={href} {...props}>{children}</a>,
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ logout: mocks.logout }),
}));

describe("StaffAccountActions", () => {
  beforeEach(() => {
    mocks.logout.mockReset();
    mocks.replace.mockReset();
    mocks.refresh.mockReset();
    mocks.logout.mockResolvedValue(undefined);
  });

  it("opens account navigation beside the profile", () => {
    render(<StaffAccountActions />);

    expect(screen.getByText("Staff account")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open account navigation" }));
    expect(screen.getByRole("menuitem", { name: "Account security" })).toHaveAttribute("href", "/security/mfa");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("signs out from the bottom account action", async () => {
    render(<StaffAccountActions />);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(mocks.logout).toHaveBeenCalledTimes(1));
    expect(mocks.replace).toHaveBeenCalledWith("/login");
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });
});
