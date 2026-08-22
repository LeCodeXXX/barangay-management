import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("defaults to a non-submitting accessible button", () => {
    render(<Button>Save record</Button>);
    expect(screen.getByRole("button", { name: "Save record" })).toHaveAttribute("type", "button");
  });

  it("preserves disabled state", () => {
    render(<Button disabled>Saving</Button>);
    expect(screen.getByRole("button", { name: "Saving" })).toBeDisabled();
  });
});
