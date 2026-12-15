/** Linguist colours for common languages, with a fallback palette for the rest. */
export const LANGUAGE_COLORS: Record<string, string> = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  HTML: "#e34c26",
  CSS: "#663399",
  SCSS: "#c6538c",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Python: "#3572A5",
  "Jupyter Notebook": "#DA5B0B",
  Go: "#00ADD8",
  Rust: "#dea584",
  Java: "#b07219",
  Kotlin: "#A97BFF",
  Swift: "#F05138",
  Dart: "#00B4AB",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  PHP: "#4F5D95",
  Ruby: "#701516",
  Elixir: "#6e4a7e",
  Scala: "#c22d40",
  Haskell: "#5e5086",
  Lua: "#000080",
  R: "#198CE7",
  Shell: "#89e051",
  PowerShell: "#012456",
  Dockerfile: "#384d54",
  HCL: "#844FBA",
  Nix: "#7e7eff",
  Zig: "#ec915c",
  "Objective-C": "#438eff",
  Solidity: "#AA6746",
  MDX: "#fcb32c",
};

const FALLBACK = ["#2f81f7", "#238636", "#d29922", "#db6d28", "#a371f7", "#1f9d55", "#da3633", "#bf8700"];

export function languageColor(name: string | null | undefined, index = 0): string {
  if (name && LANGUAGE_COLORS[name]) return LANGUAGE_COLORS[name];
  return FALLBACK[index % FALLBACK.length];
}
