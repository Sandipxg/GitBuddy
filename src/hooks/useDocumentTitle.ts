import { useEffect } from "react";

const BASE = "GitHub Profile Analyzer";

export function useDocumentTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · ${BASE}` : `${BASE} & Comparer`;
  }, [title]);
}
