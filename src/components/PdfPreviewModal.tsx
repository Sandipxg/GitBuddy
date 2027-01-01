import { useEffect } from "react";
import { Files, FileText, RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  computePdfLayout,
  formatPdfSummary,
  MARGIN_MM,
  type PdfLayoutMode,
  type PdfMarginPreset,
  type PdfOrientation,
  type PdfPaperSize,
  type PdfTemplateSettings,
} from "../lib/pdfTemplate";
import { PdfGlyph } from "./PdfIcons";

const LAYOUT_OPTIONS: readonly {
  id: PdfLayoutMode;
  title: string;
  desc: string;
  icon: typeof Files;
}[] = [
  { id: "report", title: "Multi-page report", desc: "Full width, flows across pages", icon: Files },
  { id: "resume", title: "One-page resume", desc: "Fits cleanly on a single page", icon: FileText },
];

export default function PdfPreviewModal({
  open,
  previewUrl,
  busy,
  disabledActions,
  settings,
  canvasSize,
  onUpdateSettings,
  onApplyPreset,
  onResetSettings,
  onClose,
  onDownload,
  onPrint,
  filename,
  subtitle,
}: {
  open: boolean;
  previewUrl: string;
  busy: boolean;
  disabledActions: boolean;
  settings: PdfTemplateSettings;
  canvasSize: { width: number; height: number } | null;
  onUpdateSettings: (patch: Partial<PdfTemplateSettings>) => void;
  onApplyPreset: (layout: PdfLayoutMode) => void;
  onResetSettings: () => void;
  onClose: () => void;
  onDownload: () => void;
  onPrint: () => void;
  filename?: string;
  subtitle?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const actionsDisabled = disabledActions || busy;
  const cancelDisabled = (busy && !previewUrl) || disabledActions;
  const metrics =
    canvasSize && canvasSize.width > 0 && canvasSize.height > 0
      ? computePdfLayout(canvasSize.width, canvasSize.height, settings)
      : null;
  const summary = metrics ? formatPdfSummary(settings, metrics.pageCount) : null;
  const marginPx = MARGIN_MM[settings.margins];

  return (
    <div
      className="pdf-preview-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
      onClick={onClose}
    >
      <div
        className="pdf-preview-dialog pdf-preview-dialog--wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pdf-preview-header">
          <h2 id="pdf-preview-title">Print &amp; PDF template</h2>
          <p className="pdf-preview-sub">
            Choose a layout style, paper format, and page elements before downloading.
          </p>
          <button
            type="button"
            className="pdf-preview-close"
            onClick={onClose}
            aria-label="Close preview"
          >
            ×
          </button>
        </div>

        <div className="pdf-preview-workspace">
          <aside className="pdf-settings" aria-label="PDF template settings">
            <div className="pdf-settings__head">
              <span>
                <SlidersHorizontal size={14} aria-hidden />
                Template
              </span>
              <button
                type="button"
                className="pdf-settings__reset"
                onClick={onResetSettings}
                title="Reset template to defaults"
              >
                <RotateCcw size={13} aria-hidden />
                Reset
              </button>
            </div>

            <div className="pdf-settings__group">
              <span className="pdf-settings__label">Layout style</span>
              <div className="pdf-presets" role="group" aria-label="Layout style">
                {LAYOUT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = settings.layout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`pdf-preset-card${active ? " is-active" : ""}`}
                      aria-pressed={active}
                      onClick={() => onApplyPreset(opt.id)}
                    >
                      <Icon size={16} aria-hidden />
                      <span>
                        <strong>{opt.title}</strong>
                        <small>{opt.desc}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pdf-settings__group">
              <span className="pdf-settings__label">Paper size</span>
              <div className="pdf-seg" role="group" aria-label="Paper size">
                {(["a4", "letter"] as PdfPaperSize[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={settings.paperSize === p ? "is-active" : ""}
                    aria-pressed={settings.paperSize === p}
                    onClick={() => onUpdateSettings({ paperSize: p })}
                  >
                    {p === "a4" ? "A4" : "Letter"}
                  </button>
                ))}
              </div>
            </div>

            <div className="pdf-settings__group">
              <span className="pdf-settings__label">Orientation</span>
              <div className="pdf-seg" role="group" aria-label="Orientation">
                {(["portrait", "landscape"] as PdfOrientation[]).map((o) => (
                  <button
                    key={o}
                    type="button"
                    className={settings.orientation === o ? "is-active" : ""}
                    aria-pressed={settings.orientation === o}
                    onClick={() => onUpdateSettings({ orientation: o })}
                  >
                    {o === "portrait" ? "Portrait" : "Landscape"}
                  </button>
                ))}
              </div>
            </div>

            <div className="pdf-settings__group">
              <span className="pdf-settings__label">Margins</span>
              <div className="pdf-seg" role="group" aria-label="Margins">
                {(["compact", "normal", "wide"] as PdfMarginPreset[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={settings.margins === m ? "is-active" : ""}
                    aria-pressed={settings.margins === m}
                    onClick={() => onUpdateSettings({ margins: m })}
                  >
                    {m[0].toUpperCase() + m.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="pdf-settings__group">
              <span className="pdf-settings__label">Include</span>
              <div className="pdf-checks">
                <label className="pdf-check">
                  <input
                    type="checkbox"
                    checked={settings.showHeader}
                    onChange={(e) => onUpdateSettings({ showHeader: e.target.checked })}
                  />
                  <span>Header bar</span>
                </label>
                <label className="pdf-check">
                  <input
                    type="checkbox"
                    checked={settings.showPageNumbers}
                    onChange={(e) => onUpdateSettings({ showPageNumbers: e.target.checked })}
                  />
                  <span>Page numbers</span>
                </label>
                <label className="pdf-check">
                  <input
                    type="checkbox"
                    checked={settings.showWatermark}
                    onChange={(e) => onUpdateSettings({ showWatermark: e.target.checked })}
                  />
                  <span>Watermark</span>
                </label>
              </div>
            </div>
          </aside>

          <div className="pdf-preview-body">
            {summary && (
              <div className="pdf-preview-meta" aria-live="polite">
                <span className="pdf-preview-pill">{summary}</span>
                {settings.layout === "resume" && (
                  <span className="pdf-preview-hint">Scaled to fit 1 page</span>
                )}
              </div>
            )}

            {busy && (
              <div className="pdf-preview-loading">Preparing preview…</div>
            )}
            {!busy && previewUrl && (
              <div
                className={`pdf-preview-sheet${settings.layout === "resume" ? " pdf-preview-sheet--resume" : ""}`}
                style={
                  settings.layout === "resume" && metrics
                    ? {
                        aspectRatio: `${metrics.pageW} / ${metrics.pageH}`,
                        padding: `${marginPx + 4}px`,
                      }
                    : { padding: `${marginPx + 4}px` }
                }
              >
                {settings.showHeader && (
                  <div className="pdf-sheet-chrome pdf-sheet-chrome--head">
                    <span>GitBuddy</span>
                    {subtitle && <span>{subtitle}</span>}
                  </div>
                )}
                <img
                  src={previewUrl}
                  alt="Document preview"
                  className="pdf-preview-img"
                />
                {settings.showPageNumbers && (
                  <div className="pdf-sheet-chrome pdf-sheet-chrome--foot">
                    Page 1 of {metrics?.pageCount ?? 1}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pdf-preview-footer">
          <button
            type="button"
            className="pdf-preview-btn pdf-preview-btn--ghost"
            onClick={onClose}
            disabled={cancelDisabled}
          >
            Cancel
          </button>
          <button
            type="button"
            className="pdf-preview-btn pdf-preview-btn--ghost"
            onClick={onPrint}
            disabled={actionsDisabled || !previewUrl}
          >
            Print
          </button>
          <button
            type="button"
            className="pdf-preview-btn pdf-preview-btn--primary"
            onClick={onDownload}
            disabled={actionsDisabled || !previewUrl}
          >
            {disabledActions ? (
              <span className="pdf-export-btn__busy" aria-hidden />
            ) : (
              <PdfGlyph className="pdf-preview-btn__icon" />
            )}
            <span className="pdf-preview-btn__label">
              {disabledActions ? "Saving…" : "Download PDF"}
            </span>
          </button>
        </div>
        {filename && (
          <p className="pdf-preview-filename" title={filename}>
            {filename}
          </p>
        )}
      </div>
    </div>
  );
}
