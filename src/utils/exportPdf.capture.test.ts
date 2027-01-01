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

  it("lowers the scale only for pages too tall for one canvas", async () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    html2canvas.mockResolvedValue({ width: 10, height: 10, toDataURL: () => "data:image/png;base64," });
    const scaleFor = async (height: number) => {
      const page = document.createElement("div");
      Object.defineProperty(page, "scrollHeight", { value: height });
      await captureElementToCanvas(page);
      return html2canvas.mock.lastCall?.[1].scale;
    };

    expect(await scaleFor(5_000)).toBe(2);
    // The copy can be a pixel taller than the page, and 65,536 px is already too much.
    expect((await scaleFor(43_672)) * 43_673).toBeLessThan(65_536);
  });
});
