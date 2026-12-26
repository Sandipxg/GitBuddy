import { useEffect, useState, type ReactNode } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { PwaRegistrationContext } from "../lib/pwaRegistrationContext";

export default function PwaRegistrationProvider({ children }: { children: ReactNode }) {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegistered(registeredServiceWorker: ServiceWorkerRegistration | undefined) {
      setRegistration(registeredServiceWorker ?? null);
    },
  });

  useEffect(() => {
    if (!registration) return;

    const intervalId = window.setInterval(() => {
      if (!navigator.onLine) return;
      void registration.update().catch((error: unknown) => {
        console.error("Service worker update check failed", error);
      });
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, [registration]);

  return (
    <PwaRegistrationContext.Provider value={{ needRefresh, updateServiceWorker }}>
      {children}
    </PwaRegistrationContext.Provider>
  );
}
