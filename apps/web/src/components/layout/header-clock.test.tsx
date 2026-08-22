import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeaderClock } from "./header-clock";

describe("HeaderClock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-23T00:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders the Manila weekday, date, and seconds", async () => {
    render(<HeaderClock />);

    const clock = screen.getByLabelText("Current date and time");
    expect(clock).toHaveTextContent("Sunday, August 23, 2026");
    expect(clock.textContent).toMatch(/\d{1,2}:\d{2}:\d{2}/u);
  });
});
