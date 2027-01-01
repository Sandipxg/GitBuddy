import type { MouseEvent } from "react";
import { onNavClick } from "./navClick";
import { navigate } from "./router";

vi.mock("./router");

const to = { name: "leaderboard" } as const;

function click(overrides: Partial<MouseEvent<HTMLAnchorElement>> = {}) {
  const preventDefault = vi.fn();
  const after = vi.fn();
  const event = { button: 0, preventDefault, ...overrides } as MouseEvent<HTMLAnchorElement>;
  onNavClick(to, after)(event);
  return { preventDefault, after };
}

describe("onNavClick", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("navigates in-app and calls after on a plain left click", () => {
    const { preventDefault, after } = click();

    expect(preventDefault).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(to);
    expect(after).toHaveBeenCalledOnce();
  });

  it.each([
    ["Ctrl+click", { ctrlKey: true }],
    ["Meta+click", { metaKey: true }],
    ["Shift+click", { shiftKey: true }],
    ["Alt+click", { altKey: true }],
    ["middle click", { button: 1 }],
    ["right click", { button: 2 }],
  ] as const)("leaves %s to the browser", (_, overrides) => {
    const { preventDefault, after } = click(overrides);

    expect(preventDefault).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });
});
