// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Medal } from "./Medal";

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
});
