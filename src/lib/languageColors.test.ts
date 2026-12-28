import { languageColor } from "./languageColors";

describe("languageColor", () => {
  it("returns the color for a known language from LANGUAGE_COLORS", () => {
    expect(languageColor("TypeScript")).toBe("#3178c6");
    expect(languageColor("JavaScript")).toBe("#f1e05a");
    expect(languageColor("Python")).toBe("#3572A5");
    expect(languageColor("C++")).toBe("#f34b7d");
  });

  it("returns fallback color for null name with default index", () => {
    expect(languageColor(null)).toBe("#2f81f7");
  });

  it("returns fallback color for undefined name with default index", () => {
    expect(languageColor(undefined)).toBe("#2f81f7");
  });

  it("returns fallback color for unknown language name", () => {
    expect(languageColor("UnknownLanguage")).toBe("#2f81f7");
  });

  it("rotates fallback colors with index and wraps around", () => {
    expect(languageColor(null, 0)).toBe("#2f81f7");
    expect(languageColor(null, 1)).toBe("#238636");
    expect(languageColor(null, 8)).toBe("#2f81f7"); // wraps around
    expect(languageColor(null, 9)).toBe("#238636"); // wraps around
  });

  it("returns first fallback color when index is omitted (default 0)", () => {
    expect(languageColor(undefined)).toBe("#2f81f7");
  });

  it("known languages return their color regardless of index", () => {
    expect(languageColor("TypeScript", 5)).toBe("#3178c6");
    expect(languageColor("JavaScript", 100)).toBe("#f1e05a");
  });
});