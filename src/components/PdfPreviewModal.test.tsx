import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  DEFAULT_PDF_TEMPLATE,
  PDF_TEMPLATE_PRESETS,
  type PdfLayoutMode,
  type PdfTemplateSettings,
} from "../lib/pdfTemplate";
import PdfPreviewModal from "./PdfPreviewModal";

function Harness() {
  const [settings, setSettings] = useState<PdfTemplateSettings>(DEFAULT_PDF_TEMPLATE);
  return (
    <PdfPreviewModal
      open
      previewUrl="data:image/png;base64,AAAA"
      busy={false}
      disabledActions={false}
      settings={settings}
      canvasSize={{ width: 1200, height: 4800 }}
      onUpdateSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
      onApplyPreset={(layout: PdfLayoutMode) => setSettings({ ...PDF_TEMPLATE_PRESETS[layout] })}
      onResetSettings={() => setSettings({ ...DEFAULT_PDF_TEMPLATE })}
      onClose={() => {}}
      onDownload={() => {}}
      onPrint={() => {}}
      filename="octocat-report.pdf"
      subtitle="@octocat"
    />
  );
}

describe("PdfPreviewModal", () => {
  it("switches between multi-page report and one-page resume presets", () => {
    render(<Harness />);
    expect(screen.getByText(/3 pages · A4 Portrait/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /One-page resume/i }));
    expect(screen.getByText("1 page · A4 Portrait")).toBeInTheDocument();
    expect(screen.getByText("Scaled to fit 1 page")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Page numbers" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Watermark" })).not.toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Letter" }));
    fireEvent.click(screen.getByRole("button", { name: "Landscape" }));
    expect(screen.getByText("1 page · Letter Landscape")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByText(/3 pages · A4 Portrait/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Watermark" })).toBeChecked();
  });
});
