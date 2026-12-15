import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AuthGate from "./AuthGate";
import { useAuthStore } from "../stores/auth";

type SessionState = { data: unknown; isPending: boolean; error: { status: number } | null };
let session: SessionState;
const getAccessToken = vi.fn();

vi.mock("../lib/authClient", () => ({
  authClient: { useSession: () => session, getAccessToken: (...args: unknown[]) => getAccessToken(...args) },
  signInWithGithub: vi.fn(async () => ({ error: null })),
  AUTH_UNAVAILABLE_STATUSES: new Set([404, 503]),
}));

function renderGate() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthGate>
        <p>Private app</p>
      </AuthGate>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ token: null, devBypass: false });
  getAccessToken.mockReset();
});

describe("AuthGate", () => {
  it("asks signed-out visitors to sign in with GitHub", () => {
    session = { data: null, isPending: false, error: null };
    renderGate();
    expect(screen.getByRole("button", { name: /continue with github/i })).toBeInTheDocument();
    expect(screen.queryByText("Private app")).not.toBeInTheDocument();
  });

  it("explains when the server has no sign-in configured", () => {
    session = { data: null, isPending: false, error: { status: 503 } };
    renderGate();
    expect(screen.getByText(/isn't set up on this deployment/i)).toBeInTheDocument();
    expect(screen.queryByText("Private app")).not.toBeInTheDocument();
  });

  it("renders the app once the session and its GitHub token are ready", async () => {
    session = { data: { user: { id: "u1", name: "Octo", login: "octocat" } }, isPending: false, error: null };
    getAccessToken.mockResolvedValue({ data: { accessToken: "gho_test" }, error: null });
    renderGate();
    expect(await screen.findByText("Private app")).toBeInTheDocument();
    expect(useAuthStore.getState().token).toBe("gho_test");
    expect(getAccessToken).toHaveBeenCalledWith({ useAccountCookie: true });
  });

  it("sends the user back to sign-in when the token can't be fetched", async () => {
    session = { data: { user: { id: "u1", name: "Octo" } }, isPending: false, error: null };
    getAccessToken.mockResolvedValue({ data: null, error: { message: "nope" } });
    renderGate();
    expect(await screen.findByText(/github access has expired/i, undefined, { timeout: 4000 })).toBeInTheDocument();
  });
});
