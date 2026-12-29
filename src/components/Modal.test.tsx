import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Modal from "./Modal";

it("keeps Tab and Shift+Tab inside the dialog", async () => {
  const user = userEvent.setup();
  render(
    <>
      <button type="button">Behind</button>
      <Modal open title="Example" onClose={() => {}}>
        <a href="/docs">Guide</a>
        <button type="button" disabled>
          Off
        </button>
      </Modal>
    </>,
  );
  const close = screen.getByRole("button", { name: "Close" });
  const guide = screen.getByRole("link", { name: "Guide" });
  expect(close).toHaveFocus();
  await user.tab();
  expect(guide).toHaveFocus();
  await user.tab();
  expect(close).toHaveFocus();
  await user.tab({ shift: true });
  expect(guide).toHaveFocus();
});

it("closes on the backdrop without letting the press move focus", () => {
  const onClose = vi.fn();
  render(
    <Modal open title="Example" onClose={onClose}>
      Text
    </Modal>,
  );
  expect(fireEvent.mouseDown(screen.getByRole("dialog"))).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
  // false: the default action was prevented.
  expect(fireEvent.mouseDown(screen.getByRole("dialog").parentElement!)).toBe(false);
  expect(onClose).toHaveBeenCalledOnce();
});
