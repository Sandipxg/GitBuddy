import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OfflineBanner from "./OfflineBanner";
import PwaRegistrationProvider from "./PwaRegistrationProvider";

const serviceWorker = vi.hoisted(() => ({
  useRegisterSW: vi.fn(),
  update: vi.fn(),
  updateServiceWorker: vi.fn(),
}));

let registrationReported = false;

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: serviceWorker.useRegisterSW,
}));

function renderBanner() {
  return render(
    <PwaRegistrationProvider>
      <OfflineBanner />
    </PwaRegistrationProvider>,
  );
}

describe("OfflineBanner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    registrationReported = false;
    serviceWorker.update.mockReset().mockResolvedValue(undefined);
    serviceWorker.updateServiceWorker.mockReset();
    serviceWorker.useRegisterSW.mockImplementation(({ onRegistered }) => {
      if (!registrationReported) {
        registrationReported = true;
        onRegistered({ update: serviceWorker.update });
      }
      return { needRefresh: [true], updateServiceWorker: serviceWorker.updateServiceWorker };
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("clears the update-check timer when unmounted", () => {
    const clearInterval = vi.spyOn(window, "clearInterval");
    const { unmount } = renderBanner();

    unmount();

    expect(clearInterval).toHaveBeenCalledOnce();
  });

  it("keeps update checks quiet while offline", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderBanner();

    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });

    expect(serviceWorker.update).not.toHaveBeenCalled();
  });

  it("uses a single status live region for the update notice", () => {
    renderBanner();

    expect(screen.getAllByRole("status")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(serviceWorker.updateServiceWorker).toHaveBeenCalledWith(true);
    expect(document.querySelector(".offline-banner-stack")).not.toHaveAttribute("aria-live");
  });

  it("shows the offline notice when disconnected and hides it when back online", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    renderBanner();

    expect(screen.queryByText("You are offline. Some data may be unavailable.")).not.toBeInTheDocument();

    fireEvent(window, new Event("offline"));
    expect(screen.getByText("You are offline. Some data may be unavailable.")).toBeInTheDocument();

    fireEvent(window, new Event("online"));
    expect(screen.queryByText("You are offline. Some data may be unavailable.")).not.toBeInTheDocument();
  });
});
