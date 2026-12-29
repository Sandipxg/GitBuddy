// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Medal, Shape } from "./Medal";

describe("Medal", () => {
  let callback: IntersectionObserverCallback | null = null;
  const observe = vi.fn();
  const disconnect = vi.fn();

  beforeEach(() => {
    callback = null;
    observe.mockClear();
    disconnect.mockClear();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: IntersectionObserverCallback) {
          callback = cb;
        }
        observe = observe;
        disconnect = disconnect;
        unobserve = vi.fn();
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("toggles bp--paused when a Legendary medal leaves and re-enters the viewport", () => {
    const { container } = render(<Medal id="streak" icon="flame" tier={4} />);
    const span = container.querySelector("span.bp");
    expect(span).not.toBeNull();
    expect(observe).toHaveBeenCalledWith(span);
    expect(span?.classList.contains("bp--paused")).toBe(false);

    act(() => {
      callback?.([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    });
    expect(span?.classList.contains("bp--paused")).toBe(true);

    act(() => {
      callback?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    });
    expect(span?.classList.contains("bp--paused")).toBe(false);
  });
  it("renders an accessible medal when label is provided", () => {
    const { container } = render(
      <Medal
        id="commits"
        icon="git-commit-horizontal"
        tier={2}
        label="Silver commits medal"
      />,
    );

    const wrapper = container.querySelector(".bp");
    const svg = screen.getByRole("img", {
      name: "Silver commits medal",
    });

    expect(wrapper).toHaveAttribute("title", "Silver commits medal");
    expect(svg).toBeInTheDocument();
  });

  it("renders a decorative medal without a label", () => {
    const { container } = render(
      <Medal
        id="commits"
        icon="git-commit-horizontal"
        tier={1}
      />,
    );

    const wrapper = container.querySelector(".bp");
    const svg = container.querySelector("svg");

    expect(wrapper).not.toHaveAttribute("title");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("role");
  });

  it.each([1, 2, 3, 4] as const)(
    "uses the correct class and dimensions for unlocked tier %i",
    (tier) => {
      const { container } = render(
        <Medal
          id="commits"
          icon="git-commit-horizontal"
          tier={tier}
          size={48}
        />,
      );

      const medal = container.querySelector(".bp");

      expect(medal).toHaveClass(`bp--t${tier}`);
      expect(medal).toHaveStyle({
        width: "48px",
        height: "48px",
      });
    },
  );

  it("uses t0 for locked medals and applies the requested size", () => {
    const { container } = render(
      <Medal
        id="commits"
        icon="git-commit-horizontal"
        tier={4}
        size={60}
        locked
      />,
    );

    const medal = container.querySelector(".bp");

    expect(medal).toHaveClass("bp--t0");
    expect(medal).toHaveStyle({
      width: "60px",
      height: "60px",
    });
  });

  it("generates unique SVG ids for multiple unlocked medals", () => {
    const { container } = render(
      <>
        <Medal
          id="commits"
          icon="git-commit-horizontal"
          tier={2}
        />
        <Medal
          id="reviews"
          icon="git-pull-request"
          tier={3}
        />
      </>,
    );

    const svgs = container.querySelectorAll("svg");

    expect(svgs).toHaveLength(2);

    const ids = Array.from(svgs, (svg) =>
      Array.from(svg.querySelectorAll("[id]"), (element) => element.id),
    );

    expect(ids[0].length).toBeGreaterThan(0);
    expect(ids[1].length).toBeGreaterThan(0);
    expect(ids[0].some((id) => ids[1].includes(id))).toBe(false);
  });
});

describe("Shape", () => {
  it("renders an aria-hidden SVG with the requested size", () => {
    const { container } = render(
      <Shape name="git-commit-horizontal" size={24} />,
    );

    const svg = container.querySelector("svg");

    expect(svg).toHaveAttribute("aria-hidden");
    expect(svg).toHaveAttribute("width", "24");
    expect(svg).toHaveAttribute("height", "24");
>>>>>>> upstream/Contributors-branch
  });
});
