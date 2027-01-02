import { createContext, useContext } from "react";
import type { useRegisterSW } from "virtual:pwa-register/react";

type PwaRegistrationContextValue = {
  needRefresh: boolean;
  updateServiceWorker: ReturnType<typeof useRegisterSW>["updateServiceWorker"];
};

export const PwaRegistrationContext = createContext<PwaRegistrationContextValue | null>(null);

export function usePwaRegistration() {
  const context = useContext(PwaRegistrationContext);
  if (!context) throw new Error("usePwaRegistration must be used within PwaRegistrationProvider");
  return context;
}
