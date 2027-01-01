import { vi } from "vitest";
import { DEFAULT_PDF_TEMPLATE, PDF_TEMPLATE_PRESETS } from "../lib/pdfTemplate";
import { safeFilenameSegment, saveCanvasAsPolishedPdf } from "./exportPdf";

const pdfCalls = {
  ctor: [] as unknown[],
  addPage: 0,
  addImage: 0,
  texts: [] as string[],
  saved: [] as string[],
};

vi.mock("jspdf", () => ({
  jsPDF: class MockJsPDF {
    private pages = 1;
    constructor(opts: unknown) {
      pdfCalls.ctor.push(opts);
    }
    setFillColor() {}
    rect() {}
    setDrawColor() {}
    setLineWidth() {}
    line() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    text(str: string) {
      pdfCalls.texts.push(str);
    }
    addImage() {
      pdfCalls.addImage += 1;
    }
    addPage() {
      this.pages += 1;
      pdfCalls.addPage += 1;
    }
    getNumberOfPages() {
      return this.pages;
    }
    setPage() {}
    save(name: string) {
      pdfCalls.saved.push(name);
    }
  },
}));

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  return {
    width,
    height,
    toDataURL: () => "data:image/png;base64,AAAA",
  } as unknown as HTMLCanvasElement;
}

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

describe("saveCanvasAsPolishedPdf", () => {
  beforeEach(() => {
    pdfCalls.ctor = [];
    pdfCalls.addPage = 0;
    pdfCalls.addImage = 0;
    pdfCalls.texts = [];
    pdfCalls.saved = [];
  });

  it("slices tall canvases across multiple pages in report mode", async () => {
    await saveCanvasAsPolishedPdf(makeCanvas(1200, 4800), "report.pdf", {
      subtitle: "@octocat",
      template: DEFAULT_PDF_TEMPLATE,
    });
    expect(pdfCalls.ctor[0]).toEqual({ orientation: "portrait", unit: "mm", format: "a4" });
    expect(pdfCalls.addPage).toBe(2);
    expect(pdfCalls.addImage).toBe(3);
    expect(pdfCalls.texts).toContain("Page 1 of 3");
    expect(pdfCalls.saved).toEqual(["report.pdf"]);
  });

  it("fits tall canvases onto a single page in resume mode and respects toggles", async () => {
    await saveCanvasAsPolishedPdf(makeCanvas(1200, 4800), "resume.pdf", {
      template: {
        ...PDF_TEMPLATE_PRESETS.resume,
        paperSize: "letter",
        orientation: "landscape",
        showHeader: false,
        showPageNumbers: false,
        showWatermark: false,
      },
    });
    expect(pdfCalls.ctor[0]).toEqual({ orientation: "landscape", unit: "mm", format: "letter" });
    expect(pdfCalls.addPage).toBe(0);
    expect(pdfCalls.addImage).toBe(1);
    expect(pdfCalls.texts).toEqual([]);
    expect(pdfCalls.saved).toEqual(["resume.pdf"]);
  });
});
