import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Assessment, CheckStatus } from "../../lib/repoBuddy";
import { VerdictCard } from "./RepoReport";

const check = (id: string, label: string, status: CheckStatus) => ({ id, label, status, points: 10, max: 20, detail: "Details" });

const assessment = {
  score: 50,
  verdict: { id: "maybe", title: "Maybe", summary: "Summary" },
  checks: [
    check("activity", "Activity", "good"),
    check("maintainers", "Maintainers", "ok"),
    check("issues", "Newcomer issues", "bad"),
    check("onboarding", "Onboarding", "unknown"),
  ],
  warnings: [],
} as unknown as Assessment;

class MockIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
});

describe("VerdictCard", () => {
  it.each([
    ["Activity", "Passed"],
    ["Maintainers", "Partly"],
    ["Newcomer issues", "Failed"],
    ["Onboarding", "Unknown"],
  ])("says in text that %s is %s, and hides the icon", (label, status) => {
    render(<VerdictCard a={assessment} />);
    const item = screen.getAllByRole("listitem").find((li) => li.textContent?.includes(label))!;
    expect(within(item).getByText(`${status}:`)).toHaveClass("sr-only");
    expect(item.querySelector("strong")).toHaveTextContent(`${status}: ${label}`);
    expect(item.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
