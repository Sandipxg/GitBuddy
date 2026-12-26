import { useTheme, type Theme } from "./useTheme";

export function useDocumentTheme(): Theme {
  return useTheme((state) => state.theme);
}
