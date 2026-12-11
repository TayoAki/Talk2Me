// What each app gives the Practice screens: the rules, where records are
// kept, and which device it is. The iPhone and web app pass the WebAssembly
// rules; the Mac app passes the same rules from its native core.
import type { SyncFolder } from "./sync";
import { createContext, useContext, type ReactNode } from "react";
import type { PracticeRules } from "./rules";
import type { PracticeStore } from "./store";
import type { Day, TimedWord } from "./types";

/** "desktop" is the desktop app on Windows or Linux. */
export type Platform = "mac" | "desktop" | "iphone" | "web";

export type ReminderPermission = "granted" | "denied" | "prompt";

/** The daily practice reminder, where the device can show one. */
export interface Reminders {
  permission(): Promise<ReminderPermission>;
  /** Asks to show notifications; true when allowed. */
  request(): Promise<boolean>;
  /** Shows the reminder daily at `time` ("HH:MM", local), skipping a day
   * once it has practice (`doneDay`); `time` null turns it off. */
  plan(
    time: string | null,
    doneDay: Day | null,
    text: { title: string; body: string },
  ): Promise<void>;
}

export interface PracticeHost {
  rules: PracticeRules;
  store: PracticeStore;
  platform: Platform;
  /** Milliseconds since the epoch; tests may move it. */
  now(): number;
  reminders?: Reminders;
  /** Saves a file where the person chooses (Files, iCloud Drive, a folder). */
  saveFile(name: string, blob: Blob): Promise<"saved" | "cancelled">;
  /** The Mac app opening at login, so reminders can show. */
  launchAtLogin?: { get(): Promise<boolean>; set(on: boolean): Promise<void> };
  /** Whether Practice is open: in the desktop app, during the trial or with a
   * license. Apps without it are always open. */
  access?(): Promise<{ open: boolean }>;
  /** Opens where a license is bought or entered. */
  openLicense?(): void;
  /** The folder Practice syncs through, once one is set up; null until then. */
  syncFolder?(): Promise<SyncFolder | null>;
  /** Asks the person for a folder to sync through (where the app can't use
   * one it already knows). Null if they cancel. */
  chooseSyncFolder?(): Promise<SyncFolder | null>;
  /** Where to set the folder up, when the app takes it from elsewhere. */
  syncFolderHelp?: string;
  /** A transcript with every um kept, from 16 kHz mono samples, on this
   * device. Apps without a speech model leave it out. */
  transcribe?(
    samples: Float32Array,
    onProgress?: (note: string, fraction: number) => void,
  ): Promise<TimedWord[]>;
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
