import React, { useCallback } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import { type } from "@tauri-apps/plugin-os";
import { commands } from "@/bindings";
import { Practice, type PracticeHost } from "@practice/index";
import { indexedDbStore } from "@practice/store";
import { base64ToBlob, blobToBase64 } from "@practice/base64";

/** Practice in the Mac app: the iPhone app's screens, with the rules from
 * the app's native core and records kept in its web view. */
const desktopHost = async (
  openLicense?: () => void,
): Promise<PracticeHost> => ({
  rules: {
    lessonStates: (count, progress, today) =>
      commands.practiceLessonStates(count, progress, today),
    streak: (activeDays, today) => commands.practiceStreak(activeDays, today),
    activityDay: (localMs) => commands.practiceActivityDay(Math.round(localMs)),
    missionStatus: (mission, checkIns, today) =>
      commands.practiceMissionStatus(
        mission,
        checkIns.map((c) => ({
          day: c.day,
          did_it: c.did_it,
          slot: c.slot ?? null,
          level: c.level ?? null,
          ease: c.ease ?? null,
          reflection: c.reflection,
          trap: c.trap ?? null,
        })),
        today,
      ),
    pace: (words, speech, table) => commands.practicePace(words, speech, table),
    fillers: (words, fillerWords, nonWords) =>
      commands.practiceFillers(
        words.map((w) => ({
          text: w.text,
          start_ms: Math.max(0, Math.round(w.start_ms)),
          end_ms: Math.max(0, Math.round(w.end_ms)),
        })),
        fillerWords,
        nonWords ?? null,
      ),
  },
  store: indexedDbStore(),
  platform: type() === "macos" ? "mac" : "desktop",
  now: () => Date.now(),
  // The reminder is shown by the app itself (see practice_reminder.rs), so
  // it shows from login; the system asks about notifications the first time.
  reminders: {
    permission: async () => "granted",
    request: async () => true,
    plan: (time, doneDay, text) =>
      commands.practicePlanReminder({ time, done_day: doneDay, ...text }),
  },
  saveFile: async (name, blob) => {
    const path = await save({ defaultPath: name });
    if (!path) return "cancelled";
    await writeFile(path, blob.stream());
    return "saved";
  },
  // Practice is part of the paid app: open during the trial and with a license.
  access: async () => {
    const status = await commands.getLicenseStatus();
    return { open: status.entitlement.kind !== "expired" };
  },
  openLicense,
  // The app's own speech model, with dictation's clean-up off so ums stay.
  transcribe: async (samples) => {
    const pcm = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      pcm[i] = Math.max(
        -32768,
        Math.min(32767, Math.round(samples[i] * 32767)),
      );
    }
    const bytes = new Uint8Array(pcm.buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    const result = await commands.practiceTranscribe(btoa(binary));
    if (result.status === "error") throw new Error(result.error);
    return result.data;
  },
  // Practice syncs through a folder inside the notes sync folder (in iCloud
  // Drive, say); the iPhone app is pointed at the same folder.
  syncFolder: async () => {
    const label = await commands.practiceSyncFolder();
    if (!label) return null;
    const ok = <T,>(
      r: { status: "ok"; data: T } | { status: "error"; error: string },
    ) => {
      if (r.status === "error") throw new Error(r.error);
      return r.data;
    };
    return {
      label,
      list: async (dir) => ok(await commands.practiceSyncList(dir)),
      read: async (path) => {
        const data = ok(await commands.practiceSyncRead(path));
        return data === null ? null : base64ToBlob(data);
      },
      write: async (path, blob) => {
        ok(await commands.practiceSyncWrite(path, await blobToBase64(blob)));
      },
    };
  },
  syncFolderHelp:
    "Practice syncs through your notes sync folder, in a folder called Marshmemos Practice. Set a notes sync folder (in iCloud Drive, say) under Notes, then on your iPhone choose that Marshmemos Practice folder.",
  launchAtLogin: {
    get: async () => {
      const settings = await commands.getAppSettings();
      return (
        settings.status === "ok" && (settings.data.autostart_enabled ?? false)
      );
    },
    set: async (on) => {
      await commands.changeAutostartSetting(on);
    },
  },
});

export const PracticeSettings: React.FC<{ onOpenLicense?: () => void }> = ({
  onOpenLicense,
}) => {
  const host = useCallback(() => desktopHost(onOpenLicense), [onOpenLicense]);
  return (
    <div className="max-w-3xl w-full mx-auto">
      <Practice host={host} />
    </div>
  );
};
