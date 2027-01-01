import { describe, expect, it } from "vitest";
import { formatNumber } from "../../lib/format";
import { PULSE_PARTS } from "../../server/scoring";
import { partValue } from "./partValue";

describe("partValue", () => {
  it("starts every Pulse label with the formatted number", () => {
    for (const part of PULSE_PARTS) {
      expect(partValue(part.label, 17).startsWith(formatNumber(17))).toBe(true);
    }
  });

  it("describes the streak as a best-streak day count", () => {
    expect(partValue("Streak", 12)).toBe("12-day best streak");
  });

  it("groups large numbers", () => {
    expect(partValue("Commits", 1234)).toBe("1,234 commits");
  });

  it("returns only the number for an unknown label", () => {
    expect(partValue("Unknown", 9)).toBe("9");
  });
});
