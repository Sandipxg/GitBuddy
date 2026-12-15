import { useRecents } from "./recents";

describe("recents store", () => {
  beforeEach(() => useRecents.getState().clear());

  it("adds profiles most-recent-first, de-duplicated case-insensitively, capped at 8", () => {
    const { addProfile } = useRecents.getState();
    for (let i = 0; i < 10; i++) addProfile({ login: `u${i}`, avatarUrl: "", name: null });
    addProfile({ login: "U9", avatarUrl: "", name: null });
    const logins = useRecents.getState().profiles.map((p) => p.login);
    expect(logins[0]).toBe("U9");
    expect(logins).toHaveLength(8);
    expect(logins.filter((l) => l.toLowerCase() === "u9")).toHaveLength(1);
  });

  it("tracks comparisons and removes profiles", () => {
    const s = useRecents.getState();
    s.addComparison("a", "b");
    s.addComparison("A", "B");
    s.addProfile({ login: "x", avatarUrl: "", name: null });
    useRecents.getState().remove("X");
    expect(useRecents.getState().comparisons).toHaveLength(1);
    expect(useRecents.getState().profiles).toHaveLength(0);
  });
});
