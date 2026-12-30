import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signInWithGithub } from "../lib/authClient";
import { useAuthStore } from "../stores/auth";
import SignIn from "./SignIn";

vi.mock("../lib/authClient", () => ({ signInWithGithub: vi.fn() }));
// The background needs WebGL, which jsdom doesn't have.
vi.mock("../components/reactbits/Aurora/Aurora", () => ({ default: () => null }));

type SignInResult = Awaited<ReturnType<typeof signInWithGithub>>;

const result = (error: { message?: string } | null) => ({ data: null, error }) as SignInResult;

const visit = (url: string) => window.history.replaceState(null, "", url);

const githubButton = () => screen.getByRole("button", { name: "Continue with GitHub" });

beforeEach(() => {
  visit("/signin");
  useAuthStore.setState(useAuthStore.getInitialState(), true);
  vi.mocked(signInWithGithub).mockReset().mockResolvedValue(result(null));
});

afterEach(() => {
  visit("/");
  useAuthStore.setState(useAuthStore.getInitialState(), true);
  vi.unstubAllEnvs();
});

describe("SignIn error codes", () => {
  it.each([
    ["access_denied", "Sign-in was cancelled on GitHub. Try again when you're ready."],
    ["state_mismatch", "That sign-in link expired. Please try again."],
    ["something_else", "Sign-in didn't complete. Please try again."],
  ])("explains ?error=%s", (code, text) => {
    visit(`/signin?error=${code}`);
    render(<SignIn />);
    expect(screen.getByRole("alert")).toHaveTextContent(text);
  });

  it("shows no alert without an error", () => {
    render(<SignIn />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("SignIn with GitHub", () => {
  it.each([
    ["/signin", "/app"],
    ["/signin?next=%2Fanalyze%2Foctocat", "/analyze/octocat"],
    ["/signin?next=https%3A%2F%2Fevil.example", "/app"],
    ["/signin?next=%2F%2Fevil.example", "/app"],
  ])("from %s signs in with the target %s", async (url, target) => {
    visit(url);
    render(<SignIn />);
    await userEvent.click(githubButton());
    expect(signInWithGithub).toHaveBeenCalledTimes(1);
    expect(signInWithGithub).toHaveBeenCalledWith(target);
  });

  it("prefers the next prop over the query string", async () => {
    visit("/signin?next=%2Fdocs");
    render(<SignIn next="/me" />);
    await userEvent.click(githubButton());
    expect(signInWithGithub).toHaveBeenCalledWith("/me");
  });

  it.each([
    ["the error's message", { message: "GitHub is unreachable" }, "GitHub is unreachable"],
    ["a fallback when the error has no message", {}, "Couldn't start sign-in. Please try again."],
  ])("disables the button while starting, then shows %s", async (_, error, text) => {
    let finish!: (value: SignInResult) => void;
    vi.mocked(signInWithGithub).mockReturnValue(new Promise<SignInResult>((resolve) => (finish = resolve)));
    render(<SignIn />);

    await userEvent.click(githubButton());
    expect(screen.getByRole("button", { name: "Redirecting to GitHub…" })).toBeDisabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await act(async () => finish(result(error)));
    expect(screen.getByRole("alert")).toHaveTextContent(text);
    expect(githubButton()).toBeEnabled();
  });

  it("stays busy after a successful start, while the browser leaves for GitHub", async () => {
    render(<SignIn />);
    await userEvent.click(githubButton());
    expect(screen.getByRole("button", { name: "Redirecting to GitHub…" })).toBeDisabled();
  });
});

describe("SignIn development shortcut", () => {
  const shortcut = () => screen.queryByRole("button", { name: "Continue without signing in (development only)" });

  it.each([
    { dev: true, unavailable: true, shown: true },
    { dev: true, unavailable: false, shown: false },
    { dev: false, unavailable: true, shown: false },
    { dev: false, unavailable: false, shown: false },
  ])("DEV=$dev, unavailable=$unavailable: shown=$shown", ({ dev, unavailable, shown }) => {
    vi.stubEnv("DEV", dev);
    render(<SignIn unavailable={unavailable} />);
    expect(shortcut() !== null).toBe(shown);
  });

  it("enables the bypass once when clicked", async () => {
    vi.stubEnv("DEV", true);
    const enableDevBypass = vi.fn();
    useAuthStore.setState({ enableDevBypass });
    render(<SignIn unavailable />);
    await userEvent.click(shortcut()!);
    expect(enableDevBypass).toHaveBeenCalledTimes(1);
    expect(signInWithGithub).not.toHaveBeenCalled();
  });
});
