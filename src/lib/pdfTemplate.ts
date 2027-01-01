export type PdfLayoutMode = "report" | "resume";
export type PdfPaperSize = "a4" | "letter";
export type PdfOrientation = "portrait" | "landscape";
export type PdfMarginPreset = "compact" | "normal" | "wide";

export interface PdfTemplateSettings {
  layout: PdfLayoutMode;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
  margins: PdfMarginPreset;
  showHeader: boolean;
  showPageNumbers: boolean;
  showWatermark: boolean;
}

export interface PdfLayoutMetrics {
  pageW: number;
  pageH: number;
  marginX: number;
  headerBand: number;
  footerBand: number;
  innerW: number;
  innerH: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  pageCount: number;
}

export const DEFAULT_PDF_TEMPLATE: PdfTemplateSettings = {
  layout: "report",
  paperSize: "a4",
  orientation: "portrait",
  margins: "normal",
  showHeader: true,
  showPageNumbers: true,
  showWatermark: true,
};

export const PDF_TEMPLATE_PRESETS: Record<PdfLayoutMode, PdfTemplateSettings> = {
  report: DEFAULT_PDF_TEMPLATE,
  resume: {
    layout: "resume",
    paperSize: "a4",
    orientation: "portrait",
    margins: "compact",
    showHeader: true,
    showPageNumbers: false,
    showWatermark: false,
  },
};

export const PAPER_DIMENSIONS_MM: Record<PdfPaperSize, { width: number; height: number }> = {
  a4: { width: 210, height: 297 },
  letter: { width: 215.9, height: 279.4 },
};

export const MARGIN_MM: Record<PdfMarginPreset, number> = {
  compact: 6,
  normal: 9,
  wide: 14,
};

const isOneOf = <T extends string>(val: unknown, allowed: readonly T[]): val is T =>
  typeof val === "string" && (allowed as readonly string[]).includes(val);

/** Validates untrusted input (e.g. persisted storage) into safe PdfTemplateSettings. */
export function parsePdfTemplateSettings(raw: unknown): PdfTemplateSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PDF_TEMPLATE };
  const r = raw as Record<string, unknown>;
  return {
    layout: isOneOf(r.layout, ["report", "resume"] as const) ? r.layout : DEFAULT_PDF_TEMPLATE.layout,
    paperSize: isOneOf(r.paperSize, ["a4", "letter"] as const) ? r.paperSize : DEFAULT_PDF_TEMPLATE.paperSize,
    orientation: isOneOf(r.orientation, ["portrait", "landscape"] as const) ? r.orientation : DEFAULT_PDF_TEMPLATE.orientation,
    margins: isOneOf(r.margins, ["compact", "normal", "wide"] as const) ? r.margins : DEFAULT_PDF_TEMPLATE.margins,
    showHeader: typeof r.showHeader === "boolean" ? r.showHeader : DEFAULT_PDF_TEMPLATE.showHeader,
    showPageNumbers: typeof r.showPageNumbers === "boolean" ? r.showPageNumbers : DEFAULT_PDF_TEMPLATE.showPageNumbers,
    showWatermark: typeof r.showWatermark === "boolean" ? r.showWatermark : DEFAULT_PDF_TEMPLATE.showWatermark,
  };
}

/** Computes page dimensions, printable bounds, and image placement in mm. */
export function computePdfLayout(
  canvasWidth: number,
  canvasHeight: number,
  settings: PdfTemplateSettings,
): PdfLayoutMetrics {
  if (!Number.isFinite(canvasWidth) || !Number.isFinite(canvasHeight) || canvasWidth <= 0 || canvasHeight <= 0) {
    throw new Error("Invalid PDF layout");
  }

  const base = PAPER_DIMENSIONS_MM[settings.paperSize];
  const pageW = settings.orientation === "landscape" ? base.height : base.width;
  const pageH = settings.orientation === "landscape" ? base.width : base.height;
  const marginX = MARGIN_MM[settings.margins];
  const headerBand = settings.showHeader ? (settings.layout === "resume" ? 13 : 17) : marginX;
  const footerBand = settings.showPageNumbers ? 9 : marginX;
  const innerW = pageW - 2 * marginX;
  const innerH = pageH - headerBand - footerBand;

  if (settings.layout === "resume") {
    const scale = Math.min(innerW / canvasWidth, innerH / canvasHeight);
    const drawW = canvasWidth * scale;
    const drawH = canvasHeight * scale;
    return {
      pageW,
      pageH,
      marginX,
      headerBand,
      footerBand,
      innerW,
      innerH,
      drawX: marginX + (innerW - drawW) / 2,
      drawY: headerBand + (innerH - drawH) / 2,
      drawW,
      drawH,
      pageCount: 1,
    };
  }

  const drawW = innerW;
  const drawH = (canvasHeight * innerW) / canvasWidth;
  return {
    pageW,
    pageH,
    marginX,
    headerBand,
    footerBand,
    innerW,
    innerH,
    drawX: marginX,
    drawY: headerBand,
    drawW,
    drawH,
    pageCount: Math.max(1, Math.ceil(drawH / innerH)),
  };
}

export function formatPdfSummary(settings: PdfTemplateSettings, pageCount: number): string {
  const pages = pageCount === 1 ? "1 page" : `${pageCount} pages`;
  const paper = settings.paperSize === "a4" ? "A4" : "Letter";
  const orient = settings.orientation === "portrait" ? "Portrait" : "Landscape";
  return `${pages} · ${paper} ${orient}`;
}
