import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { rankEntries, type Badge, type BadgeId } from "../../server/scoring";
import { DEFAULT_CARD_PREFS, type CardPrefs } from "../../server/cardPrefs";
import { saveCardPrefs } from "../../lib/cardPrefsApi";
import CardCustomizer from "./CardCustomizer";

vi.mock("../../lib/cardPrefsApi", () => ({ saveCardPrefs: vi.fn() }));
const save = vi.mocked(saveCardPrefs);

const [me] = rankEntries([
  { login: "octocat", displayLogin: "Octocat", name: "The Octocat", avatarUrl: "https://example.com/a.png", checks: 1, firstCheckedAt: "2026-12-20T00:00:00Z", lastCheckedAt: "2026-12-28T00:00:00Z", activeWeeks: 30, currentStreak: 4, longestStreak: 12, contributions: 560, commits: 480, prs: 17, reviews: 2, repos: 9 },
]);
// Today there are exactly ten badge families, so reaching the limit of ten needs a made-up eleventh.
const badges: Badge[] = Array.from({ length: 11 }, (_, i) => ({ ...me.badges[0], id: (i === 0 ? me.badges[0].id : `extra-${i}`) as BadgeId, label: `Badge ${i + 1}` }));

function open(initial: Partial<CardPrefs> = {}, entry = me) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  render(<CardCustomizer open onClose={onClose} onSaved={onSaved} entry={entry} total={140} initial={{ ...DEFAULT_CARD_PREFS, ...initial }} />);
  return { onClose, onSaved };
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const badge = (n: number) => screen.getByTitle(new RegExp(`· Badge ${n}$`));
const saveCard = () => act(async () => void fireEvent.click(button("Save card")));
const savedPrefs = () => save.mock.lastCall?.[0];

describe("CardCustomizer", () => {
  beforeEach(() => {
    save.mockReset();
    save.mockImplementation(async (prefs) => prefs);
  });

  it("adds and removes badges, keeping the order they were picked in", async () => {
    open({ badges: [] }, { ...me, badges });
    fireEvent.click(badge(2));
    fireEvent.click(badge(3));
    fireEvent.click(badge(1));
    fireEvent.click(badge(3));
    expect(badge(3)).toHaveAttribute("aria-pressed", "false");
    expect(within(badge(2)).getByText("1")).toBeInTheDocument();
    expect(within(badge(1)).getByText("2")).toBeInTheDocument();
    await saveCard();
    expect(savedPrefs()?.badges).toEqual([badges[1].id, badges[0].id]);
  });

  it("does not add an eleventh badge", async () => {
    const ten = badges.slice(0, 10).map((b) => b.id);
    open({ badges: ten }, { ...me, badges });
    fireEvent.click(badge(11));
    expect(badge(11)).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText(/10 of 11 shown/)).toBeInTheDocument();
    await saveCard();
    expect(savedPrefs()?.badges).toEqual(ten);
  });

  it("saves the chosen colour, theme and stats", async () => {
    open();
    fireEvent.click(button("Purple"));
    fireEvent.click(button("Light"));
    fireEvent.click(screen.getByRole("checkbox", { name: /best streak/ }));
    expect(button("Purple")).toHaveAttribute("aria-pressed", "true");
    await saveCard();
    expect(save).toHaveBeenCalledWith({ color: "purple", theme: "light", badges: null, stats: false });
  });

  it("hands the saved result to onSaved, then closes", async () => {
    const result: CardPrefs = { ...DEFAULT_CARD_PREFS, color: "mono" };
    save.mockResolvedValue(result);
    const { onClose, onSaved } = open();
    await saveCard();
    expect(onSaved).toHaveBeenCalledWith(result);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSaved.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0]);
  });

  it("disables Save while saving", async () => {
    let finish!: (prefs: CardPrefs) => void;
    save.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { onClose } = open();
    fireEvent.click(button("Save card"));
    expect(button("Saving…")).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => finish(DEFAULT_CARD_PREFS));
    expect(button("Save card")).toBeEnabled();
  });

  it("shows why a save failed and stays open", async () => {
    save.mockRejectedValue(new Error("Sign in again to save your card."));
    const { onClose, onSaved } = open();
    await saveCard();
    expect(screen.getByRole("alert")).toHaveTextContent("Sign in again to save your card.");
    expect(button("Save card")).toBeEnabled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes on Cancel without saving", () => {
    const { onClose, onSaved } = open();
    fireEvent.click(button("Purple"));
    fireEvent.click(button("Cancel"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
