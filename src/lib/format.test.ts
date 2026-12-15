import { formatCompact, formatDate, formatNumber, formatRelative, formatSizeKb } from "./format";

describe("format", () => {
  it("formats numbers", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
    expect(formatNumber(undefined)).toBe("0");
    expect(formatCompact(9999)).toBe("9,999");
    expect(formatCompact(12_345)).toBe("12.3K");
  });

  it("formats sizes", () => {
    expect(formatSizeKb(512)).toBe("512 KB");
    expect(formatSizeKb(2048)).toBe("2.00 MB");
    expect(formatSizeKb(3 * 1024 * 1024)).toBe("3.00 GB");
  });

  it("formats dates defensively", () => {
    expect(formatDate(null)).toBe("Unknown");
    expect(formatDate("nope")).toBe("Unknown");
    expect(formatDate("2020-01-15T00:00:00Z")).toMatch(/2020/);
  });

  it("formats relative times", () => {
    const now = Date.parse("2024-01-10T00:00:00Z");
    expect(formatRelative("2024-01-07T00:00:00Z", now)).toBe("3 days ago");
    expect(formatRelative(now + 5 * 60_000, now)).toBe("in 5 minutes");
    expect(formatRelative(now, now)).toBe("just now");
  });
});
