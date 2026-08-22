import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { StaffShell } from "./staff-shell";

const mocks = vi.hoisted(() => ({ pathname: "/access-control/roles" }));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => <a href={href} {...props}>{children}</a>,
}));

describe("StaffShell navigation", () => {
  beforeEach(() => {
    mocks.pathname = "/access-control/roles";
  });

  it("opens the active group and allows other groups to collapse", () => {
    render(<StaffShell accountActions={<span>Account controls</span>}><p>Content</p></StaffShell>);

    expect(screen.getByRole("button", { name: "Administration" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Access control" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Workspace" })).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByRole("button", { name: "Administration" }));
    expect(screen.getByRole("button", { name: "Administration" })).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByRole("button", { name: "People" }));
    expect(screen.getByRole("button", { name: "People" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: "People" }));
    expect(screen.getByRole("button", { name: "People" })).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps the account controls in the shell bottom area", () => {
    render(<StaffShell accountActions={<span>Account controls</span>}><p>Content</p></StaffShell>);

    expect(screen.getByText("Account controls")).toBeInTheDocument();
    expect(screen.queryByText("Staff operations portal")).not.toBeInTheDocument();
  });
});
