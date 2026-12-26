import { fireEvent, render, screen } from "@testing-library/react";
import RankShare from "./RankShare";
import { rankShareLinks } from "../lib/leaderboard";

const shareUrl = "https://gitbuddy-project.vercel.app/leaderboard?user=Octocat";

describe("RankShare", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("generates exact public links without tracking data", () => {
    const links = rankShareLinks("Octocat");
    expect(links.url).toBe(shareUrl);
    expect(new URL(links.x).searchParams.get("url")).toBe(shareUrl);
    expect(new URL(links.linkedin).searchParams.get("url")).toBe(shareUrl);
    expect([...new URL(links.linkedin).searchParams.keys()]).toEqual(["url"]);
  });

  it("opens the desktop options and copies the exact rank link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share: undefined, clipboard: { writeText } });
    render(<RankShare login="Octocat" />);
    expect(screen.queryByRole("link", { name: "Share on X" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Share my rank" }));
    expect(screen.getByRole("link", { name: "Share on X" })).toHaveAttribute("href", rankShareLinks("Octocat").x);
    expect(screen.getByRole("link", { name: "Share on LinkedIn" })).toHaveAttribute("href", rankShareLinks("Octocat").linkedin);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(shareUrl);
  });

  it("offers a selectable link if the clipboard isn't available", async () => {
    vi.stubGlobal("navigator", { share: undefined });
    render(<RankShare login="Octocat" />);
    fireEvent.click(screen.getByRole("button", { name: "Share my rank" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("textbox", { name: /copy this link manually/i })).toHaveValue(shareUrl);
  });

  it("opens the native mobile share sheet when supported", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share });
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    render(<RankShare login="Octocat" />);
    fireEvent.click(screen.getByRole("button", { name: "Share my rank" }));
    expect(share).toHaveBeenCalledWith({ title: "My rank on GitBuddy", url: shareUrl });
    expect(screen.queryByRole("link", { name: "Share on X" })).toBeNull();
  });

  it("falls back to ordinary options if mobile sharing fails", async () => {
    vi.stubGlobal("navigator", { share: vi.fn().mockRejectedValue(new DOMException("not supported", "NotAllowedError")) });
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    render(<RankShare login="Octocat" />);
    fireEvent.click(screen.getByRole("button", { name: "Share my rank" }));
    expect(await screen.findByRole("link", { name: "Share on X" })).toBeInTheDocument();
  });
});
