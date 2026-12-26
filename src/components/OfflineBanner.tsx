import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

/**
 * Shows two non-blocking banners:
 *
 *  1. Offline notice — appears when the browser loses its internet connection
 *     and disappears automatically when the connection is restored.
 *
 *  2. Update notice — appears when a new version of GitBuddy has been deployed
 *     and the service worker is waiting to activate.  The user can click
 *     "Reload" to get the update immediately without losing any data.
 */
export default function OfflineBanner() {
  // ----- offline / online state -------------------------------------------
  // navigator.onLine is true when the browser believes it has a connection.
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    // The browser fires these events on the window when connectivity changes.
    const goOnline  = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);

    window.addEventListener("online",  goOnline);
    window.addEventListener("offline", goOffline);

    // Cleanup: remove listeners when the component unmounts.
    return () => {
      window.removeEventListener("online",  goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // ----- service worker update state --------------------------------------
  // useRegisterSW comes from vite-plugin-pwa.
  // needRefresh = true when a new SW has downloaded and is waiting.
  // updateServiceWorker() tells the waiting SW to activate immediately.
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegistered(r: ServiceWorkerRegistration | undefined) {
      // Optionally poll for updates every 60 seconds while the app is open.
      if (r) setInterval(() => r.update(), 60_000);
    },
  });

  // Nothing to show — both banners hidden.
  if (!isOffline && !needRefresh) return null;

  return (
    <div className="offline-banner-stack" aria-live="polite">
      {isOffline && (
        <div className="offline-banner offline-banner--offline" role="status">
          <span className="offline-banner__dot" aria-hidden />
          <span>You are offline. Showing cached data.</span>
        </div>
      )}
      {needRefresh && (
        <div className="offline-banner offline-banner--update" role="status">
          <span>A new version of GitBuddy is available.</span>
          <button
            type="button"
            className="offline-banner__btn"
            onClick={() => updateServiceWorker(true)}
          >
            Reload
          </button>
        </div>
      )}
    </div>
  );
}
