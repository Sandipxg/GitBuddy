import { cardPng } from "./cardPng";
import { renderCard } from "./card";

describe("cardPng", () => {
  it("renders the card SVG as a 1200 px wide PNG", () => {
    const png = cardPng(renderCard(null, { login: "octocat", avatar: null }));
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1200);
  });
});
