import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { StaffShell } from "./staff-shell";

const mocks = vi.hoisted(() => ({
  pathname: "/access-control/roles",
  allowAll: true,
  granted: new Set<string>(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));

vi.mock("@/features/auth", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/features/auth")>();
  return {
    ...original,
    usePermissions: () => ({
      status: "ready",
      hasPermission: (permission: string) => mocks.allowAll || mocks.granted.has(permission),
      hasAnyPermission: (permissions: readonly string[]) => mocks.allowAll || permissions.some((permission) => mocks.granted.has(permission)),
    }),
    useAuth: () => ({ reauthenticationRequired: false, logout: vi.fn() }),
  };
});

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => <a href={href} {...props}>{children}</a>,
}));

describe("StaffShell navigation", () => {
  beforeEach(() => {
    mocks.pathname = "/access-control/roles";
    mocks.allowAll = true;
    mocks.granted.clear();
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

  it("hides navigation and page content when authority is missing", () => {
    mocks.allowAll = false;
    mocks.pathname = "/audit";

    render(<StaffShell accountActions={<span>Account controls</span>}><p>Sensitive audit content</p></StaffShell>);

    expect(screen.queryByRole("link", { name: "Audit log" })).not.toBeInTheDocument();
    expect(screen.queryByText("Sensitive audit content")).not.toBeInTheDocument();
    expect(screen.getByText("You do not have access to this page.")).toBeInTheDocument();
  });
});
