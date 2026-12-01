// Voice notes recorded on the Apple Watch. The watch app sends each recording
// to the iPhone app, whose native side keeps it (ios/App/App/WatchInbox.swift)
// until this code turns it into a voice note, transcribed like any other.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { createNote } from "./pipeline";

interface WatchRecording {
  name: string;
  created_at: number;
  duration_ms: number;
  /** The recording (AAC in MP4), base64. */
  data: string;
}

interface WatchInboxPlugin {
  list(): Promise<{ recordings: WatchRecording[] }>;
  remove(options: { name: string }): Promise<void>;
  addListener(event: "arrived", listener: () => void): Promise<{ remove(): Promise<void> }>;
}

const WatchInbox = registerPlugin<WatchInboxPlugin>("WatchInbox");

let taking: Promise<number> | null = null;

/** Makes a note of each recording waiting from the watch. Returns how many. */
export const takeWatchRecordings = () =>
  (taking ??= (async () => {
    try {
      const { recordings } = await WatchInbox.list();
      for (const recording of recordings) {
        const bytes = Uint8Array.from(atob(recording.data), (c) => c.charCodeAt(0));
        await createNote(
          "voice",
          "standard",
          { me: new Blob([bytes], { type: "audio/mp4" }) },
          recording.duration_ms,
          recording.created_at || Date.now(),
        );
        await WatchInbox.remove({ name: recording.name });
      }
      if (recordings.length > 0) {
        const notes = recordings.length === 1 ? "voice note" : "voice notes";
        console.info(`Marshmemos: ${recordings.length} ${notes} from the watch`);
      }
      return recordings.length;
    } finally {
      taking = null;
    }
  })());

/** On an iPhone: takes in the watch's recordings now, as they arrive, and on return to the app. */
export function receiveWatchRecordings() {
  if (Capacitor.getPlatform() !== "ios") return;
  const take = () => void takeWatchRecordings().catch((e) => console.error(`Marshmemos: ${e}`));
  take();
  void WatchInbox.addListener("arrived", take);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) take();
  });
}
