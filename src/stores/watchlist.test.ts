import { useWatches } from "./watchlist";

const watchedAt = Date.UTC(2027, 0, 1);
const visitedAt = Date.UTC(2027, 0, 2);

describe("watchlist store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(watchedAt);
    useWatches.setState({ accounts: {} });
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sets since to the current time when adding a repository", () => {
    useWatches.getState().toggle("a", "Acme/Proj");

    expect(useWatches.getState().accounts.a).toEqual([
      { fullName: "Acme/Proj", since: watchedAt },
    ]);
  });

  it("removes only the repository toggled a second time", () => {
    const { toggle } = useWatches.getState();
    toggle("a", "Acme/Proj");
    toggle("a", "Acme/Other");
    toggle("a", "Acme/Proj");

    expect(useWatches.getState().accounts.a).toEqual([
      { fullName: "Acme/Other", since: watchedAt },
    ]);
  });

  it("matches repository names case-insensitively when toggling", () => {
    const { toggle } = useWatches.getState();
    toggle("a", "acme/proj");
    toggle("a", "Acme/Proj");

    expect(useWatches.getState().accounts.a).toEqual([]);
  });

  it("keeps watches for the same repository independent across accounts", () => {
    const { toggle } = useWatches.getState();
    toggle("b", "Acme/Proj");
    toggle("a", "Acme/Proj");
    vi.setSystemTime(visitedAt);
    useWatches.getState().visit("a", "Acme/Proj");

    expect(useWatches.getState().accounts).toEqual({
      a: [{ fullName: "Acme/Proj", since: visitedAt }],
      b: [{ fullName: "Acme/Proj", since: watchedAt }],
    });

    toggle("a", "Acme/Proj");
    expect(useWatches.getState().accounts.b).toEqual([
      { fullName: "Acme/Proj", since: watchedAt },
    ]);
  });

  it("updates since only for the visited repository, ignoring case", () => {
    const { toggle, visit } = useWatches.getState();
    toggle("a", "Acme/Other");
    toggle("a", "Acme/Proj");
    vi.setSystemTime(visitedAt);
    visit("a", "acme/proj");

    expect(useWatches.getState().accounts.a).toEqual([
      { fullName: "Acme/Other", since: watchedAt },
      { fullName: "Acme/Proj", since: visitedAt },
    ]);
  });

  it.each([
    ["a", "Acme/Other"],
    ["b", "Acme/Proj"],
  ])("keeps the same state reference when %s visits unwatched %s", (account, fullName) => {
    useWatches.getState().toggle("a", "Acme/Proj");
    const before = useWatches.getState();
    vi.setSystemTime(visitedAt);
    before.visit(account, fullName);

    expect(useWatches.getState()).toBe(before);
  });

  it("persists the updated watch under gitbuddy-watchlist", () => {
    const { toggle, visit } = useWatches.getState();
    toggle("a", "Acme/Proj");
    vi.setSystemTime(visitedAt);
    visit("a", "Acme/Proj");

    const stored = localStorage.getItem("gitbuddy-watchlist");
    expect(JSON.parse(stored ?? "null")).toMatchObject({
      state: { accounts: { a: [{ fullName: "Acme/Proj", since: visitedAt }] } },
    });
  });
});
