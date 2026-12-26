import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Landing from "./Landing";

vi.mock("../components/reactbits/Aurora/Aurora", () => ({ default: () => null }));

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!globalThis.IntersectionObserver) {
    globalThis.IntersectionObserver = class {
      root = null;
      rootMargin = "";
      scrollMargin = "";
      thresholds = [];
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    };
  }
});

describe("Landing FAQ", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("explains how the leaderboard ranks people and links to /leaderboard", async () => {
    const user = userEvent.setup();
    render(<Landing />);

    const summary = screen.getByText("How does the leaderboard rank people?");
    const details = summary.closest("details");
    expect(details).not.toBeNull();

    expect(details).toHaveTextContent(/Pulse, a score out of 100/i);
    expect(details).toHaveTextContent(/last 12 months/i);
    expect(details).toHaveTextContent(
      /Regularity \(25\), Pull requests \(25\), Commits \(20\), Reviews \(10\), Repositories \(10\), and Streak \(10\)/,
    );

    const link = details!.querySelector("a");
    expect(link).not.toBeNull();
    expect(link).toHaveAttribute("href", "/leaderboard");

    await user.click(link!);
    expect(window.location.pathname).toBe("/leaderboard");
  });
});
