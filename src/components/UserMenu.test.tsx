import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UserMenu from "./UserMenu";

const mockUseSession = vi.fn();
const mockSignOut = vi.fn();
const mockNavigate = vi.fn();

vi.mock("../lib/authClient", () => ({
  authClient: {
    useSession: () => mockUseSession(),
  },
  signOut: () => mockSignOut(),
}));

vi.mock("../lib/router", () => ({
  navigate: (...args: unknown[]) => mockNavigate(...args),
}));

const signedInSession = {
  data: {
    user: {
      name: "Octo Cat",
      login: "octocat",
      image: "https://avatars.githubusercontent.com/u/1",
    },
  },
};

describe("UserMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSession.mockReturnValue(signedInSession);
    mockSignOut.mockResolvedValue(undefined);
  });

  it("renders nothing when there is no signed-in user", () => {
    mockUseSession.mockReturnValue({ data: null });
    const { container } = render(<UserMenu onSettings={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("toggles the menu and updates aria-expanded, closing on Escape and outside mousedown", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <UserMenu onSettings={vi.fn()} />
        <button type="button">Outside</button>
      </div>,
    );

    const trigger = screen.getByRole("button", { name: "Account menu for Octo Cat" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    // Toggle open and closed via trigger.
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    // Close on Escape.
    await user.click(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    // Close on outside mousedown (but not inside mousedown).
    await user.click(trigger);
    fireEvent.mouseDown(screen.getByRole("menu"));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("button", { name: "Outside" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("dispatches navigation, settings, and sign-out actions from menu items", async () => {
    const user = userEvent.setup();
    const onSettings = vi.fn();
    const onNavigate = vi.fn();
    render(<UserMenu onSettings={onSettings} onNavigate={onNavigate} />);

    const trigger = screen.getByRole("button", { name: "Account menu for Octo Cat" });

    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Analyze my profile" }));
    expect(mockNavigate).toHaveBeenLastCalledWith({ name: "analyze", username: "octocat" });
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "My contributions" }));
    expect(mockNavigate).toHaveBeenLastCalledWith({ name: "contributions", username: "octocat" });
    expect(onNavigate).toHaveBeenCalledTimes(2);

    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Settings" }));
    expect(onSettings).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledTimes(3);

    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenLastCalledWith({ name: "landing" });
    });
  });

  it("removes document listeners when unmounted while open", async () => {
    const user = userEvent.setup();
    const addSpy = vi.spyOn(document, "addEventListener");
    const removeSpy = vi.spyOn(document, "removeEventListener");

    const { unmount } = render(<UserMenu onSettings={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Account menu for Octo Cat" }));

    const mousedownCall = addSpy.mock.calls.find(([event]) => event === "mousedown");
    const keydownCall = addSpy.mock.calls.find(([event]) => event === "keydown");
    expect(mousedownCall).toBeDefined();
    expect(keydownCall).toBeDefined();

    unmount();
    expect(removeSpy).toHaveBeenCalledWith("mousedown", mousedownCall?.[1]);
    expect(removeSpy).toHaveBeenCalledWith("keydown", keydownCall?.[1]);

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });
});
