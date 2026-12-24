import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RelativeTime } from "./RelativeTime";

describe("RelativeTime", () => {
  it("displays relative time", () => {
    const date = new Date(Date.now() - 3 * 60 * 60 * 1000);

    render(<RelativeTime date={date} />);

    expect(screen.getByText("3 hours ago")).toBeInTheDocument();
  });

  it("shows the exact local date and time on hover", () => {
    const date = new Date("2026-05-04T12:30:00Z");

    render(<RelativeTime date={date} />);

    const time = screen.getByTitle(date.toLocaleString());

    expect(time.tagName).toBe("TIME");
    expect(time).toHaveAttribute("datetime", date.toISOString());
  });

  it("handles invalid dates", () => {
    render(<RelativeTime date="invalid-date" />);

    expect(screen.getByText("Unknown")).toBeInTheDocument();
  });

  it("handles missing dates", () => {
    render(<RelativeTime date={null} />);

    expect(screen.getByText("Unknown")).toBeInTheDocument();
  });

  it("handles empty dates", () => {
    render(<RelativeTime date="" />);

    expect(screen.getByText("Unknown")).toBeInTheDocument();
  });

  it("accepts timestamp strings", () => {
    const date = new Date(Date.now() - 60 * 60 * 1000);

    render(<RelativeTime date={date.toISOString()} />);

    expect(screen.getByText("1 hour ago")).toBeInTheDocument();
  });
});
