import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { navigate } from "../lib/router";
import { useRecents } from "../stores/recents";
import CommandPalette from "./CommandPalette";

vi.mock("../lib/router", () => ({ navigate: vi.fn() }));

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  useRecents.getState().clear();
  vi.mocked(navigate).mockReset();
});

describe("CommandPalette", () => {
  it("uses combobox and listbox relationships for its results", () => {
    render(<CommandPalette onClose={() => {}} />);
    const combobox = screen.getByRole("combobox");
    const listbox = screen.getByRole("listbox", { name: "Suggestions" });
    const activeId = combobox.getAttribute("aria-activedescendant");

    expect(combobox).toHaveAttribute("aria-expanded", "true");
    expect(combobox).toHaveAttribute("aria-controls", listbox.id);
    expect(document.getElementById(activeId ?? "")).toHaveAttribute("role", "option");
  });

  it("moves through results with arrows and selects with Enter", async () => {
    const user = userEvent.setup();
    render(<CommandPalette onClose={() => {}} />);

    await user.keyboard("{ArrowDown}{Enter}");

    expect(navigate).toHaveBeenCalledWith({ name: "leaderboard" });
  });

  it("wraps upward to the last result", async () => {
    const user = userEvent.setup();
    render(<CommandPalette onClose={() => {}} />);

    await user.keyboard("{ArrowUp}");

    expect(screen.getByRole("option", { name: /Programs/ })).toHaveAttribute("aria-selected", "true");
  });

  it("announces an empty result set without exposing a selectable option", async () => {
    const user = userEvent.setup();
    render(<CommandPalette onClose={() => {}} />);
    const combobox = screen.getByRole("combobox");

    await user.type(combobox, "!");

    expect(screen.getByRole("status")).toHaveTextContent(/No results/);
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(combobox).toHaveAttribute("aria-expanded", "false");
    expect(combobox).not.toHaveAttribute("aria-activedescendant");
  });

  it("closes on Escape and restores focus", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const trigger = document.createElement("button");
    document.body.append(trigger);
    trigger.focus();

    function ClosablePalette() {
      const [open, setOpen] = useState(true);
      return open ? (
        <CommandPalette
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        />
      ) : null;
    }

    render(<ClosablePalette />);
    expect(screen.getByRole("combobox")).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    trigger.remove();
  });
});
