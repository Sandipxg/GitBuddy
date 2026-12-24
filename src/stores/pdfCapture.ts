import { create } from "zustand";

interface PdfCaptureState {
  /** True while a page is being captured for a PDF or its preview. */
  capturing: boolean;
  setCapturing: (capturing: boolean) => void;
}

export const usePdfCapture = create<PdfCaptureState>()((set) => ({
  capturing: false,
  setCapturing: (capturing) => set({ capturing }),
}));
