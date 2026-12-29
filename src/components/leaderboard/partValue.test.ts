import { formatNumber } from "../../lib/format";
import { PULSE_PARTS } from "../../server/scoring";
import { partValue } from "./partValue";

describe("partValue", () => {
  it("starts with the formatted number for every PULSE_PARTS label", () => {
    for (const part of PULSE_PARTS) {
      expect(partValue(part.label, 1234).startsWith(formatNumber(1234))).toBe(true);
    }
  });

  it("formats Streak as best streak days", () => {
    expect(partValue("Streak", 12)).toBe("12-day best streak");
    expect(partValue("Streak", 1234)).toBe("1,234-day best streak");
  });

  it("groups large numbers with units", () => {
    expect(partValue("Regularity", 1234)).toBe("1,234 active weeks");
    expect(partValue("Pull requests", 1234)).toBe("1,234 pull requests");
    expect(partValue("Commits", 1234)).toBe("1,234 commits");
    expect(partValue("Reviews", 1234)).toBe("1,234 reviews");
    expect(partValue("Repositories", 1234)).toBe("1,234 repositories");
  });

  it("returns only the formatted number for unknown labels", () => {
    expect(partValue("Unknown", 42)).toBe("42");
    expect(partValue("Unknown", 1234)).toBe("1,234");
  });
});
