import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PwaRegistrationProvider from "./PwaRegistrationProvider";

const serviceWorker = vi.hoisted(() => ({
  useRegisterSW: vi.fn(),
  updateServiceWorker: vi.fn(),
}));

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: serviceWorker.useRegisterSW,
}));

describe("PwaRegistrationProvider", () => {
  beforeEach(() => {
    serviceWorker.useRegisterSW.mockReset().mockReturnValue({
      needRefresh: [false, vi.fn()],
      updateServiceWorker: serviceWorker.updateServiceWorker,
    });
  });

  it("registers the service worker while the app is signed out", () => {
    render(
      <PwaRegistrationProvider>
        <StrictMode>
          <p>Sign-in is unavailable</p>
        </StrictMode>
      </PwaRegistrationProvider>,
    );

    expect(screen.getByText("Sign-in is unavailable")).toBeInTheDocument();
    expect(serviceWorker.useRegisterSW).toHaveBeenCalledOnce();
  });
});
