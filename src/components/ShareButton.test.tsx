import { act, fireEvent, render, screen } from "@testing-library/react";
import ShareButton from "./ShareButton";

const URL = "https://gitbuddy.example/card/Octocat";

/** jsdom has none of these, so each test defines what it needs and they are removed afterwards. */
function define(target: object, key: string, value: unknown) {
  const before = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { configurable: true, value });
  restore.push(() => (before ? Object.defineProperty(target, key, before) : Reflect.deleteProperty(target, key)));
}
const restore: (() => unknown)[] = [];

const pointer = (kind: "coarse" | "fine") => define(window, "matchMedia", (q: string) => ({ matches: kind === "coarse" && q === "(pointer: coarse)" }));
const shareSheet = (impl: () => Promise<void>) => {
  const share = vi.fn(impl);
  define(navigator, "share", share);
  return share;
};
const clipboard = (impl: () => Promise<void> = async () => {}) => {
  const writeText = vi.fn(impl);
  define(navigator, "clipboard", { writeText });
  return writeText;
};
const oldCopy = (ok: boolean) => {
  const execCommand = vi.fn(() => ok);
  define(document, "execCommand", execCommand);
  return execCommand;
};

const click = () => act(async () => void fireEvent.click(screen.getByRole("button", { name: /share/i })));

describe("ShareButton", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pointer("fine");
    render(<ShareButton url={URL} title="Octocat on GitBuddy" />);
  });
  afterEach(() => {
    vi.useRealTimers();
    restore.splice(0).reverse().forEach((undo) => undo());
  });

  it("opens the share sheet on a touch device and copies nothing", async () => {
    pointer("coarse");
    const share = shareSheet(async () => {});
    const writeText = clipboard();
    await click();
    expect(share).toHaveBeenCalledWith({ url: URL, title: "Octocat on GitBuddy" });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByText("Link copied")).toBeNull();
  });

  it("copies instead of opening the share sheet with a mouse", async () => {
    const share = shareSheet(async () => {});
    const writeText = clipboard();
    await click();
    expect(share).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenCalledWith(URL);
  });

  it("does nothing more when the share sheet is cancelled", async () => {
    pointer("coarse");
    shareSheet(async () => {
      throw new DOMException("cancelled", "AbortError");
    });
    const writeText = clipboard();
    const execCommand = oldCopy(true);
    await click();
    expect(writeText).not.toHaveBeenCalled();
    expect(execCommand).not.toHaveBeenCalled();
    expect(screen.getByText("Share")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Share link" })).toBeNull();
  });

  it("copies the link when the share sheet fails for another reason", async () => {
    pointer("coarse");
    shareSheet(async () => {
      throw new Error("not allowed");
    });
    const writeText = clipboard();
    await click();
    expect(writeText).toHaveBeenCalledWith(URL);
    expect(screen.getByText("Link copied")).toBeInTheDocument();
  });

  it("announces the copy politely and resets after 2 seconds", async () => {
    clipboard();
    await click();
    expect(screen.getByText("Link copied")).toHaveAttribute("aria-live", "polite");
    act(() => void vi.advanceTimersByTime(1999));
    expect(screen.getByText("Link copied")).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByText("Share")).toHaveAttribute("aria-live", "polite");
  });

  it.each([
    ["missing", () => define(navigator, "clipboard", undefined)],
    ["blocked", () => clipboard(async () => Promise.reject(new Error("blocked")))],
  ])("uses the older copy command when the clipboard API is %s", async (_, breakClipboard) => {
    breakClipboard();
    const execCommand = oldCopy(true);
    await click();
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(screen.getByText("Link copied")).toBeInTheDocument();
    // The hidden text box used for copying is removed again.
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("removes the temporary textarea and offers manual copying when the older copy command throws", async () => {
    const writeText = clipboard(async () => {
      throw new Error("blocked");
    });
    const execCommand = vi.fn(() => {
      throw new Error("copy unavailable");
    });
    define(document, "execCommand", execCommand);

    await click();

    expect(writeText).toHaveBeenCalledWith(URL);
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Copy this link" })).toHaveValue(URL);
  });

  it("shows the link, selected, to copy by hand when both ways fail", async () => {
    define(navigator, "clipboard", undefined);
    oldCopy(false);
    await click();
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Copy this link" });
    expect(input).toHaveValue(URL);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(URL.length);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("group", { name: "Share link" })).toBeNull();
  });
});
