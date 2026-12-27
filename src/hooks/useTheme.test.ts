import { afterEach, expect, it, vi } from "vitest";
import { initializeTheme, useTheme } from "./useTheme";

const system = Object.assign(new EventTarget(), { matches: false });
function start() {
  vi.stubGlobal("matchMedia", () => system);
  return initializeTheme();
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.removeItem("gpa-theme");
  delete document.documentElement.dataset.theme;
  system.matches = false;
});

it("tracks system changes until an explicit selection", () => {
  const stop = start();
  expect(document.documentElement.dataset.theme).toBe("light");
  system.matches = true;
  system.dispatchEvent(new Event("change"));
  expect(useTheme.getState().theme).toBe("dark");
  useTheme.getState().toggleTheme();
  expect(localStorage.getItem("gpa-theme")).toBe("light");
  system.dispatchEvent(new Event("change"));
  expect(document.documentElement.dataset.theme).toBe("light");
  stop();
});

it("applies the saved choice before rendering", () => {
  localStorage.setItem("gpa-theme", "dark");
  const stop = start();
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(useTheme.getState().theme).toBe("dark");
  stop();
});
