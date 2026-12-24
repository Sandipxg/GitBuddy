import { afterEach, describe, expect, it, vi } from "vitest";
import { usePdfCapture } from "../stores/pdfCapture";
import { captureElementToCanvas } from "./exportPdf";

const html2canvas = vi.hoisted(() => vi.fn());
vi.mock("html2canvas", () => ({ default: html2canvas }));

afterEach(() => {
  html2canvas.mockReset();
  vi.restoreAllMocks();
});

describe("captureElementToCanvas", () => {
  it("marks the capture as running only until the canvas is ready", async () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    let duringCapture: boolean | undefined;
    html2canvas.mockImplementation(async () => {
      duringCapture = usePdfCapture.getState().capturing;
      return { width: 10, height: 10, toDataURL: () => "data:image/png;base64," };
    });

    await captureElementToCanvas(document.createElement("div"));

    expect(duringCapture).toBe(true);
    expect(usePdfCapture.getState().capturing).toBe(false);
  });
});
