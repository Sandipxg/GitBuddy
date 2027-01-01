import { describe, expect, it } from "vitest";
import {
  computePdfLayout,
  DEFAULT_PDF_TEMPLATE,
  formatPdfSummary,
  MARGIN_MM,
  parsePdfTemplateSettings,
  PDF_TEMPLATE_PRESETS,
} from "./pdfTemplate";

describe("parsePdfTemplateSettings", () => {
  it("falls back to defaults for null or non-objects", () => {
    expect(parsePdfTemplateSettings(null)).toEqual(DEFAULT_PDF_TEMPLATE);
    expect(parsePdfTemplateSettings("resume")).toEqual(DEFAULT_PDF_TEMPLATE);
    expect(parsePdfTemplateSettings(123)).toEqual(DEFAULT_PDF_TEMPLATE);
  });

  it("keeps valid fields and falls back per-field for invalid values", () => {
    expect(
      parsePdfTemplateSettings({
        layout: "resume",
        paperSize: "letter",
        orientation: "diagonal",
        margins: "wide",
        showHeader: false,
        showPageNumbers: "yes",
        showWatermark: false,
      }),
    ).toEqual({
      layout: "resume",
      paperSize: "letter",
      orientation: "portrait",
      margins: "wide",
      showHeader: false,
      showPageNumbers: true,
      showWatermark: false,
    });
  });
});

describe("computePdfLayout", () => {
  it("slices tall canvases across multiple pages in report mode", () => {
    const m = computePdfLayout(1200, 4800, DEFAULT_PDF_TEMPLATE);
    expect(m.pageW).toBe(210);
    expect(m.pageH).toBe(297);
    expect(m.marginX).toBe(MARGIN_MM.normal);
    expect(m.drawX).toBe(9);
    expect(m.drawY).toBe(17);
    expect(m.drawW).toBe(192);
    expect(m.drawH).toBe(768);
    expect(m.pageCount).toBe(Math.ceil(768 / (297 - 17 - 9)));
    expect(m.pageCount).toBeGreaterThan(1);
  });

  it("swaps dimensions for landscape Letter and applies compact/wide margins", () => {
    const m = computePdfLayout(1200, 800, {
      ...DEFAULT_PDF_TEMPLATE,
      paperSize: "letter",
      orientation: "landscape",
      margins: "wide",
      showHeader: false,
      showPageNumbers: false,
    });
    expect(m.pageW).toBe(279.4);
    expect(m.pageH).toBe(215.9);
    expect(m.marginX).toBe(MARGIN_MM.wide);
    expect(m.headerBand).toBe(MARGIN_MM.wide);
    expect(m.footerBand).toBe(MARGIN_MM.wide);
    expect(m.pageCount).toBe(1);
  });

  it("fits tall and wide canvases onto a single centered page in resume mode", () => {
    const tall = computePdfLayout(1200, 4800, PDF_TEMPLATE_PRESETS.resume);
    expect(tall.pageCount).toBe(1);
    expect(tall.drawH).toBeCloseTo(tall.innerH);
    expect(tall.drawW).toBeLessThan(tall.innerW);
    expect(tall.drawX).toBeCloseTo(tall.marginX + (tall.innerW - tall.drawW) / 2);

    const wide = computePdfLayout(2400, 600, {
      ...PDF_TEMPLATE_PRESETS.resume,
      orientation: "landscape",
    });
    expect(wide.pageCount).toBe(1);
    expect(wide.drawW).toBeCloseTo(wide.innerW);
    expect(wide.drawH).toBeLessThan(wide.innerH);
    expect(wide.drawY).toBeCloseTo(wide.headerBand + (wide.innerH - wide.drawH) / 2);
  });

  it("throws on zero or negative dimensions", () => {
    expect(() => computePdfLayout(0, 100, DEFAULT_PDF_TEMPLATE)).toThrow("Invalid PDF layout");
    expect(() => computePdfLayout(100, -5, DEFAULT_PDF_TEMPLATE)).toThrow("Invalid PDF layout");
  });
});

describe("formatPdfSummary", () => {
  it("formats singular and plural page counts with paper and orientation", () => {
    expect(formatPdfSummary(PDF_TEMPLATE_PRESETS.resume, 1)).toBe("1 page · A4 Portrait");
    expect(
      formatPdfSummary(
        { ...DEFAULT_PDF_TEMPLATE, paperSize: "letter", orientation: "landscape" },
        3,
      ),
    ).toBe("3 pages · Letter Landscape");
  });
});
