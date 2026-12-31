import { afterEach, describe, expect, it, vi } from "vitest";
import { removeLegacyToken } from "./settings";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("removeLegacyToken", () => {
  it("removes only the legacy settings key", () => {
    const removeItem = vi.fn();
    vi.stubGlobal("localStorage", { removeItem });
    removeLegacyToken();
    expect(removeItem).toHaveBeenCalledExactlyOnceWith("gpa-settings");
  });

  it("allows startup when storage rejects removal", () => {
    const removeItem = vi.fn(() => {
      throw new Error("Storage blocked");
    });
    vi.stubGlobal("localStorage", { removeItem });
    expect(removeLegacyToken).not.toThrow();
    expect(removeItem).toHaveBeenCalledWith("gpa-settings");
  });
});
