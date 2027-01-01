import { useState, useRef, type RefObject } from "react";
import { MARGIN_MM } from "../lib/pdfTemplate";
import { usePdfTemplate } from "../stores/pdfTemplate";
import {
  captureElementToCanvas,
  saveCanvasAsPolishedPdf,
} from "../utils/exportPdf";
import PdfPreviewModal from "./PdfPreviewModal";

import { PdfGlyph, PreviewGlyph } from "./PdfIcons";

export default function ExportPdfButton({
  targetRef,
  filename,
  disabled = false,
  subtitle = "",
  variant = "default",
}: {
  targetRef: RefObject<HTMLElement | null>;
  filename: string;
  disabled?: boolean;
  subtitle?: string;
  variant?: "default" | "comparison";
}) {
  const [previewCapturing, setPreviewCapturing] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { settings, update, applyPreset, reset } = usePdfTemplate();

  const captureOpts = { variant };

  const anyBusy = previewCapturing || pdfBusy || saving;

  function handleClose() {
    setPreviewOpen(false);
    setPreviewUrl("");
    setCanvasSize(null);
    canvasRef.current = null;
    setSaving(false);
  }

  async function openPreview() {
    const el = targetRef?.current;
    if (!el || disabled || anyBusy) return;
    setPreviewCapturing(true);
    setPreviewUrl("");
    try {
      el.scrollIntoView({ block: "start" });
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r))
      );
      const canvas = await captureElementToCanvas(el, captureOpts);
      canvasRef.current = canvas;
      setCanvasSize({ width: canvas.width, height: canvas.height });
      setPreviewUrl(canvas.toDataURL("image/png"));
      setPreviewOpen(true);
    } catch (e) {
      console.error(e);
      setPreviewOpen(false);
      window.alert(
        "Could not capture the page for preview. Try again in a moment."
      );
    } finally {
      setPreviewCapturing(false);
    }
  }

  async function downloadDirectPdf() {
    const el = targetRef?.current;
    if (!el || disabled || anyBusy) return;
    setPdfBusy(true);
    try {
      el.scrollIntoView({ block: "start" });
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r))
      );
      const canvas = await captureElementToCanvas(el, captureOpts);
      await saveCanvasAsPolishedPdf(canvas, filename, { subtitle, template: settings });
    } catch (e) {
      console.error(e);
      window.alert("Could not create the PDF. Try again in a moment.");
    } finally {
      setPdfBusy(false);
    }
  }

  async function handleDownloadFromModal() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    try {
      await saveCanvasAsPolishedPdf(canvas, filename, { subtitle, template: settings });
      handleClose();
    } catch (e) {
      console.error(e);
      window.alert("Could not build the PDF. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function handlePrint() {
    if (!previewUrl) return;
    const w = window.open("", "_blank");
    if (!w) {
      window.alert("Allow pop-ups to print from preview.");
      return;
    }
    const marginMm = MARGIN_MM[settings.margins];
    w.document.write(
      `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Print</title>
      <style>
        @page{size:${settings.paperSize} ${settings.orientation};margin:${marginMm}mm}
        body{margin:0;background:#eef1f6;min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:16px;box-sizing:border-box}
        img{max-width:100%;height:auto;border-radius:10px;box-shadow:0 8px 40px rgba(15,23,42,.12);background:#fafbfc}
      </style></head><body>
      <img id="print-preview" alt=""/>
      </body></html>`
    );
    w.document.close();

    const image = w.document.getElementById("print-preview") as HTMLImageElement | null;
    if (image) {
      image.addEventListener("load", () => w.print(), { once: true });
      image.src = previewUrl;
    }
  }

  const capturing = previewCapturing && !previewUrl;

  return (
    <>
      <div className="pdf-export-actions-row">
        <button
          type="button"
          className="pdf-export-btn pdf-export-btn--preview"
          onClick={openPreview}
          disabled={disabled || anyBusy}
          aria-label="Open print preview"
          title="Preview before downloading"
        >
          {capturing ? (
            <span className="pdf-export-btn__busy" aria-hidden />
          ) : (
            <PreviewGlyph className="pdf-export-btn__icon" />
          )}
          <span className="pdf-export-btn__label">Preview</span>
        </button>
        <button
          type="button"
          className="pdf-export-btn"
          onClick={downloadDirectPdf}
          disabled={disabled || anyBusy}
          aria-label="Download PDF"
          title="Download PDF without preview"
        >
          {pdfBusy ? (
            <span className="pdf-export-btn__busy" aria-hidden />
          ) : (
            <PdfGlyph className="pdf-export-btn__icon" />
          )}
          <span className="pdf-export-btn__label">PDF</span>
        </button>
      </div>

      <PdfPreviewModal
        open={previewOpen}
        previewUrl={previewUrl}
        busy={capturing}
        disabledActions={saving}
        settings={settings}
        canvasSize={canvasSize}
        onUpdateSettings={update}
        onApplyPreset={applyPreset}
        onResetSettings={reset}
        filename={filename}
        subtitle={subtitle}
        onClose={handleClose}
        onDownload={handleDownloadFromModal}
        onPrint={handlePrint}
      />
    </>
  );
}
