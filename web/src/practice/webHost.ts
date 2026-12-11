// Practice in the iPhone app and in the browser: the WebAssembly rules and
// this device's IndexedDB. The iPhone app adds its daily reminder (local
// notifications) and saves files through the share sheet.
import { canSyncFolder, chooseSyncFolder, currentSyncFolder } from "./syncFolders";
import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Share } from "@capacitor/share";
import type { PracticeHost, Reminders } from "./host";
import type { TimedWord } from "./types";
import { localDay } from "./rules";
import { wasmRules } from "./wasmRules";
import { indexedDbStore } from "./store";

const DAY_MS = 86_400_000;
/** Reminders are planned a week ahead, and again each time Practice opens. */
const REMINDER_IDS = Array.from({ length: 7 }, (_, i) => 7100 + i);
const GRACE_HOURS = 3;

/** Tests move the clock forward by whole days. */
const dayOffset = () => {
  try {
    return Number(localStorage.getItem("marshmemos.practice.testDayOffset") ?? 0) || 0;
  } catch {
    return 0;
  }
};

const phoneReminders: Reminders = {
  permission: async () => {
    const { display } = await LocalNotifications.checkPermissions();
    return display === "granted" ? "granted" : display === "denied" ? "denied" : "prompt";
  },
  request: async () => (await LocalNotifications.requestPermissions()).display === "granted",
  plan: async (time, doneDay, text) => {
    await LocalNotifications.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) });
    if (!time) return;
    if ((await LocalNotifications.checkPermissions()).display !== "granted") return;
    const [hour, minute] = time.split(":").map(Number);
    const notifications = [];
    for (const [i, id] of REMINDER_IDS.entries()) {
      const at = new Date();
      at.setDate(at.getDate() + i);
      at.setHours(hour, minute, 0, 0);
      if (at.getTime() <= Date.now()) continue;
      // The day this reminder is for, with the same 3 a.m. grace as the streak.
      const day = localDay(at.getTime() - GRACE_HOURS * 3_600_000);
      if (day === doneDay) continue;
      notifications.push({ id, ...text, schedule: { at, allowWhileIdle: true } });
    }
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  },
};

/** Writes the file in pieces (a backup can be large), then opens the share
 * sheet: Save to Files puts it in iCloud Drive. */
async function shareFile(name: string, blob: Blob): Promise<"saved" | "cancelled"> {
  const chunk = 3 << 20; // a multiple of 3, so each piece is whole base64
  const path = `practice-export/${name}`;
  await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => undefined);
  for (let at = 0; at < Math.max(blob.size, 1); at += chunk) {
    const bytes = new Uint8Array(await blob.slice(at, at + chunk).arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    const write = at === 0 ? Filesystem.writeFile : Filesystem.appendFile;
    await write({ path, data: btoa(binary), directory: Directory.Cache, recursive: true });
  }
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  try {
    await Share.share({ title: name, files: [uri] });
    return "saved";
  } catch {
    return "cancelled";
  }
}

/** A browser download. */
async function download(name: string, blob: Blob): Promise<"saved"> {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "saved";
}

/** Whisper in the page (the app's own notes model): chunk times, shared out
 * across each chunk's words. */
async function transcribeInPage(
  samples: Float32Array,
  onProgress?: (note: string, fraction: number) => void,
): Promise<TimedWord[]> {
  const { transcribe } = await import("../lib/transcribe");
  const chunks = await transcribe(samples, {
    onDownload: (loaded, total) =>
      onProgress?.("Downloading the speech model", total ? loaded / total : 0),
    onProgress: (fraction) => onProgress?.("Transcribing", fraction),
  });
  const words: TimedWord[] = [];
  for (const chunk of chunks) {
    const parts = chunk.text.split(/\s+/).filter(Boolean);
    const each = (chunk.end_ms - chunk.start_ms) / Math.max(1, parts.length);
    parts.forEach((text, i) =>
      words.push({
        text,
        start_ms: chunk.start_ms + each * i,
        end_ms: chunk.start_ms + each * (i + 1),
      }),
    );
  }
  return words;
}

export async function webHost(): Promise<PracticeHost> {
  const native = Capacitor.isNativePlatform();
  return {
    rules: await wasmRules(),
    store: indexedDbStore(),
    platform: Capacitor.getPlatform() === "ios" ? "iphone" : "web",
    now: () => Date.now() + dayOffset() * DAY_MS,
    reminders: native ? phoneReminders : undefined,
    saveFile: native ? shareFile : download,
    transcribe: transcribeInPage,
    ...(canSyncFolder() ? { syncFolder: currentSyncFolder, chooseSyncFolder } : {}),
  };
}
