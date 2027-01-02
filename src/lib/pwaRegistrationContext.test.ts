import { createElement, type ReactNode } from "react";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PwaRegistrationContext, usePwaRegistration } from "./pwaRegistrationContext";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("usePwaRegistration", () => {
  it("throws when used outside PwaRegistrationContext.Provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => usePwaRegistration())).toThrow(
      "usePwaRegistration must be used within PwaRegistrationProvider",
    );
  });

  it("returns needRefresh and updateServiceWorker when inside the provider", async () => {
    const updateServiceWorker = vi.fn<(reloadPage?: boolean) => Promise<void>>().mockResolvedValue(undefined);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        PwaRegistrationContext.Provider,
        { value: { needRefresh: true, updateServiceWorker } },
        children,
      );

    const { result } = renderHook(() => usePwaRegistration(), { wrapper });

    expect(result.current.needRefresh).toBe(true);
    expect(result.current.updateServiceWorker).toBe(updateServiceWorker);

    await result.current.updateServiceWorker(true);
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });
});
