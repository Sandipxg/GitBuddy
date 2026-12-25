import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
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
    <AppShell route={{ name: "home" }}>
      {children}
    </AppShell>,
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
