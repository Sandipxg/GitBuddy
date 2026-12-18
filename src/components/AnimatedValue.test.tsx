import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AnimatedValue from "./AnimatedValue";

class MockIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AnimatedValue", () => {
  it("renders a plain integer", () => {
    const { container } = render(<AnimatedValue value="42" />);
    expect(container.textContent).toBe("42");
  });

  it("preserves thousands separators", () => {
    const { container } = render(<AnimatedValue value="333,968" />);
    expect(container.textContent).toBe("333,968");
  });

  it("preserves decimals and trailing zeros with a unit", () => {
    const first = render(<AnimatedValue value="6.46 GB" />);
    expect(first.container.textContent).toBe("6.46 GB");

    const second = render(<AnimatedValue value="12.50 MB" />);
    expect(second.container.textContent).toBe("12.50 MB");
  });

  it("preserves a text suffix after the number", () => {
    const repos = render(<AnimatedValue value="4 repos" />);
    expect(repos.container.textContent).toBe("4 repos");

    const percent = render(<AnimatedValue value="100%" />);
    expect(percent.container.textContent).toBe("100%");
  });

  it("renders non-numeric values as-is", () => {
    const dash = render(<AnimatedValue value="—" />);
    expect(dash.container.textContent).toBe("—");

    const underDay = render(<AnimatedValue value="< 1 day" />);
    expect(underDay.container.textContent).toBe("< 1 day");
  });

  it("accepts raw numbers passed as a number prop", () => {
    const zero = render(<AnimatedValue value={0} />);
    expect(zero.container.textContent).toBe("0");

    const integer = render(<AnimatedValue value={1234} />);
    expect(integer.container.textContent).toBe("1234");

    const decimal = render(<AnimatedValue value={6.46} />);
    expect(decimal.container.textContent).toBe("6.46");
  });
});
