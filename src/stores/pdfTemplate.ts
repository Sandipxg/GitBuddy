import { create } from "zustand";
import {
  DEFAULT_PDF_TEMPLATE,
  parsePdfTemplateSettings,
  PDF_TEMPLATE_PRESETS,
  type PdfLayoutMode,
  type PdfTemplateSettings,
} from "../lib/pdfTemplate";

const STORAGE_KEY = "gb-pdf-template";

function loadInitial(): PdfTemplateSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parsePdfTemplateSettings(JSON.parse(raw)) : { ...DEFAULT_PDF_TEMPLATE };
  } catch {
    return { ...DEFAULT_PDF_TEMPLATE };
  }
}

function persist(settings: PdfTemplateSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable */
  }
}

interface PdfTemplateState {
  settings: PdfTemplateSettings;
  update: (patch: Partial<PdfTemplateSettings>) => void;
  applyPreset: (layout: PdfLayoutMode) => void;
  reset: () => void;
}

export const usePdfTemplate = create<PdfTemplateState>()((set) => ({
  settings: loadInitial(),
  update: (patch) =>
    set((state) => {
      const settings = { ...state.settings, ...patch };
      persist(settings);
      return { settings };
    }),
  applyPreset: (layout) =>
    set(() => {
      const settings = { ...PDF_TEMPLATE_PRESETS[layout] };
      persist(settings);
      return { settings };
    }),
  reset: () =>
    set(() => {
      const settings = { ...DEFAULT_PDF_TEMPLATE };
      persist(settings);
      return { settings };
    }),
}));
