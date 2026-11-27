import { useCallback, useEffect, useState } from "react";
import { commands, type LicenseStatus } from "@/bindings";

/** The license and trial state, loaded on mount. */
export const useLicenseStatus = () => {
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const next = await commands.getLicenseStatus();
      setStatus(next);
      setLoadFailed(false);
    } catch (error) {
      console.error("Failed to load license status:", error);
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { status, setStatus, refresh, loadFailed };
};
