import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { PwaRegistrationContext } from "../lib/pwaRegistrationContext";
import AppShell from "./AppShell";

vi.mock("../lib/router", () => ({
  buildPath: () => "/",
  navigate: vi.fn(),
}));
vi.mock("./BrandMark", () => ({ default: () => null }));
vi.mock("./RateLimitIndicator", () => ({ default: () => null }));
vi.mock("./SettingsDialog", () => ({
  default: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="Settings" /> : null),
}));
vi.mock("./ThemeToggle", () => ({ default: () => null }));
vi.mock("./UserMenu", () => ({ default: () => null }));

const defaultPlatform = navigator.platform;

afterEach(() => {
  Object.defineProperty(navigator, "platform", { configurable: true, value: defaultPlatform });
});

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

function renderShell(children: ReactNode = <button type="button">Focus target</button>) {
  return render(
    <PwaRegistrationContext.Provider value={{ needRefresh: false, updateServiceWorker: vi.fn() }}>
      <AppShell route={{ name: "home" }}>
        {children}
      </AppShell>
    </PwaRegistrationContext.Provider>,
  );
}

describe("AppShell command-palette shortcut", () => {
  it("opens with Ctrl+K and Cmd+K and closes with the shortcut while open", () => {
    renderShell();
    const trigger = screen.getByRole("button", { name: "Open command palette" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "k", metaKey: true });
    expect(screen.queryByRole("dialog", { name: "Command palette" })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
  });

  it("handles uppercase K and a non-element event target", () => {
    renderShell();

    fireEvent.keyDown(window, { key: "K", ctrlKey: true });

    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
  });

  it.each([
    { platform: "MacIntel", hint: "K", hasCommandIcon: true },
    { platform: "Win32", hint: "Ctrl K", hasCommandIcon: false },
  ])("shows the matching shortcut hint on $platform", ({ platform, hint, hasCommandIcon }) => {
    Object.defineProperty(navigator, "platform", { configurable: true, value: platform });
    renderShell();
    const trigger = screen.getByRole("button", { name: "Open command palette" });

    expect(within(trigger).getByText(hint)).toBeInTheDocument();
    if (hasCommandIcon) {
      expect(trigger.querySelector("svg")).toBeInTheDocument();
    } else {
      expect(trigger.querySelector("svg")).toBeNull();
    }
  });

  it.each([
    { name: "input", label: "Protected input", control: <input aria-label="Protected input" /> },
    { name: "textarea", label: "Protected textarea", control: <textarea aria-label="Protected textarea" /> },
    { name: "contenteditable", label: "Protected editor", control: <div aria-label="Protected editor" contentEditable /> },
  ])("does not open while typing in a $name", ({ label, control }) => {
    renderShell(control);
    const target = screen.getByLabelText(label);

    fireEvent.keyDown(target, { key: "k", ctrlKey: true });

    expect(screen.queryByRole("dialog", { name: "Command palette" })).not.toBeInTheDocument();
  });

  it("does not open the palette over the Settings dialog", () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Command palette" })).not.toBeInTheDocument();
  });
});

describe("AppShell back-to-top button", () => {
  const defaultScrollY = window.scrollY;
  const defaultMatchMedia = window.matchMedia;

  function setScrollY(value: number) {
    Object.defineProperty(window, "scrollY", { configurable: true, value });
  }

  function mockReducedMotion(reduced: boolean) {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: reduced && query === "(prefers-reduced-motion: reduce)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  afterEach(() => {
    setScrollY(defaultScrollY);
    Object.defineProperty(window, "matchMedia", { configurable: true, value: defaultMatchMedia });
    vi.restoreAllMocks();
  });

  it("stays hidden at the top and appears after scrolling past 800 px", () => {
    setScrollY(0);
    const { container } = renderShell();

    const button = container.querySelector("button.back-to-top");
    expect(button).not.toBeNull();
    expect(button).not.toHaveClass("is-visible");
    expect(button).toHaveAttribute("aria-label", "Back to top");
    expect(button).toHaveAttribute("aria-hidden", "true");
    expect(button).toHaveAttribute("tabindex", "-1");
    expect(button).toHaveAttribute("data-pdf-hide");

    setScrollY(800);
    fireEvent.scroll(window);
    expect(button).not.toHaveClass("is-visible");

    setScrollY(801);
    fireEvent.scroll(window);
    expect(button).toHaveClass("is-visible");
    expect(button).toHaveAttribute("aria-hidden", "false");
    expect(button).not.toHaveAttribute("tabindex");

    setScrollY(0);
    fireEvent.scroll(window);
    expect(button).not.toHaveClass("is-visible");
  });

  it("smoothly scrolls to top when reduced motion is not preferred", () => {
    mockReducedMotion(false);
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    setScrollY(1000);
    renderShell();

    fireEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("scrolls instantly when prefers-reduced-motion is reduced", () => {
    mockReducedMotion(true);
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    setScrollY(1000);
    renderShell();

    fireEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
  });

  it("hides from assistive tech and tab order when the mobile drawer is open", () => {
    setScrollY(1000);
    renderShell();

    const button = screen.getByRole("button", { name: "Back to top" });
    expect(button).toHaveAttribute("aria-hidden", "false");

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));

    expect(button).toHaveAttribute("aria-hidden", "true");
    expect(button).toHaveAttribute("tabindex", "-1");
  });
});
