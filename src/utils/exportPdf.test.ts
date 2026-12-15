import { safeFilenameSegment } from "./exportPdf";

describe("safeFilenameSegment", () => {
  it("keeps safe characters", () => {
    expect(safeFilenameSegment("octo-cat_1")).toBe("octo-cat_1");
  });

  it("replaces unsafe characters and trims dashes", () => {
    expect(safeFilenameSegment("  a/b\\c?  ")).toBe("a-b-c");
  });

  it("falls back for empty input", () => {
    expect(safeFilenameSegment("")).toBe("export");
    expect(safeFilenameSegment("///")).toBe("export");
  });

  it("caps length at 80 characters", () => {
    expect(safeFilenameSegment("x".repeat(200))).toHaveLength(80);
  });
});
