import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui";
import { ClassificationDefinitionsManager } from "./classification-definitions-manager";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

const api = vi.hoisted(() => ({
  listClassificationDefinitions: vi.fn(),
  createClassificationDefinition: vi.fn(),
  updateClassificationDefinition: vi.fn(),
  setClassificationDefinitionActive: vi.fn(),
}));

vi.mock("../services/people-api", () => ({
  peopleApi: api,
  getPeopleError: (error: unknown) => error,
}));

const definition = {
  id: "definition-1",
  code: "SENIOR_CITIZEN",
  name: "Senior citizen",
  description: "Barangay-maintained senior classification.",
  sensitivity: "LOW" as const,
  requiresEvidence: true,
  active: true,
};

describe("ClassificationDefinitionsManager", () => {
  beforeEach(() => {
    api.listClassificationDefinitions.mockResolvedValue([definition]);
    api.createClassificationDefinition.mockResolvedValue(definition);
  });

  it("loads the controlled definition catalog", async () => {
    render(<ConfirmProvider><ClassificationDefinitionsManager /></ConfirmProvider>);

    expect(await screen.findByText("Senior citizen")).toBeInTheDocument();
    expect(screen.getByText("SENIOR_CITIZEN")).toBeInTheDocument();
    expect(api.listClassificationDefinitions).toHaveBeenCalledWith(false);
  });

  it("normalizes codes and creates a definition", async () => {
    render(<ConfirmProvider><ClassificationDefinitionsManager /></ConfirmProvider>);
    await screen.findByText("Senior citizen");

    fireEvent.click(screen.getByText("Add a classification definition"));
    const createButton = screen.getByRole("button", { name: "Create definition" });
    const createForm = createButton.closest("form");
    expect(createForm).not.toBeNull();
    const form = within(createForm as HTMLFormElement);
    fireEvent.change(form.getByLabelText("Code"), { target: { value: "pwd_member" } });
    fireEvent.change(form.getByLabelText("Name"), { target: { value: "PWD member" } });
    fireEvent.change(form.getByLabelText("Description (optional)"), { target: { value: "Verified PWD record" } });
    fireEvent.click(form.getByLabelText("Evidence required"));
    fireEvent.click(createButton);

    await waitFor(() => expect(api.createClassificationDefinition).toHaveBeenCalledWith({
      code: "PWD_MEMBER",
      name: "PWD member",
      description: "Verified PWD record",
      sensitivity: "LOW",
      requiresEvidence: true,
    }));
  });
});
