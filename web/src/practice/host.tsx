// What each app gives the Practice screens: the rules, where records are
// kept, and which device it is. The iPhone and web app pass the WebAssembly
// rules; the Mac app passes the same rules from its native core.
import { createContext, useContext, type ReactNode } from "react";
import type { PracticeRules } from "./rules";
import type { PracticeStore } from "./store";

/** "desktop" is the desktop app on Windows or Linux. */
export type Platform = "mac" | "desktop" | "iphone" | "web";

export interface PracticeHost {
  rules: PracticeRules;
  store: PracticeStore;
  platform: Platform;
  /** Milliseconds since the epoch; tests may move it. */
  now(): number;
}

const HostContext = createContext<PracticeHost | null>(null);

export const PracticeHostProvider = ({
  host,
  children,
}: {
  host: PracticeHost;
  children: ReactNode;
}) => <HostContext.Provider value={host}>{children}</HostContext.Provider>;

export function useHost(): PracticeHost {
  const host = useContext(HostContext);
  if (!host) throw new Error("Practice screens need a PracticeHostProvider");
  return host;
}
