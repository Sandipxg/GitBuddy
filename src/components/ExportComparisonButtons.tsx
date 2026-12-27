import { Download } from "lucide-react";
import { buildComparisonCsv, buildComparisonExport, comparisonExportFilename } from "../lib/compare";
import type { GitHubProfile } from "../lib/types";

function downloadText(content: string, mimeType: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Downloads the comparison metrics table as JSON or CSV for spreadsheets or scripts. */
export default function ExportComparisonButtons({
  first,
  second,
}: {
  first: GitHubProfile | undefined;
  second: GitHubProfile | undefined;
}) {
  const disabled = !first || !second;

  const downloadJson = () => {
    if (!first || !second) return;
    const data = buildComparisonExport(first, second);
    downloadText(
      JSON.stringify(data, null, 2),
      "application/json",
      comparisonExportFilename(first.user.login, second.user.login, "json")
    );
  };

  const downloadCsv = () => {
    if (!first || !second) return;
    downloadText(
      buildComparisonCsv(first, second),
      "text/csv;charset=utf-8",
      comparisonExportFilename(first.user.login, second.user.login, "csv")
    );
  };

  return (
    <>
      <button
        type="button"
        className="pdf-export-btn pdf-export-btn--share"
        onClick={downloadJson}
        disabled={disabled}
        title="Download the comparison as JSON"
      >
        <Download className="pdf-export-btn__icon" size={18} aria-hidden />
        <span className="pdf-export-btn__label">JSON</span>
      </button>
      <button
        type="button"
        className="pdf-export-btn pdf-export-btn--share"
        onClick={downloadCsv}
        disabled={disabled}
        title="Download the comparison as CSV"
      >
        <Download className="pdf-export-btn__icon" size={18} aria-hidden />
        <span className="pdf-export-btn__label">CSV</span>
      </button>
    </>
  );
}
