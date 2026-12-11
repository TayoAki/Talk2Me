// Practice between devices without accounts: each device keeps its records
// in a folder both can reach (in iCloud Drive, say) and takes in the other
// devices' records from it, merging rather than replacing. Recordings are
// written once each, named by their sync id, and never overwritten.
//
//   <folder>/devices/<device id>.json   each device's records
//   <folder>/files/<sync id>            each recording, photo and voice spark
import type { PracticeHost } from "./host";
import {
  mergeMission,
  mergeProgress,
  mergeSettings,
  mergeVideoFlags,
  sameRecord,
} from "./syncMerge";
import { DEFAULT_SETTINGS } from "./store";
import type { MissionRecord, PracticeSettings, Progress } from "./types";

/** A folder both devices can reach. Paths use "/" and stay inside it. */
export interface SyncFolder {
  /** Where it is, as shown to the person ("iCloud Drive › Marshmemos"). */
  label: string;
  /** The names in a folder inside it; none when it doesn't exist yet. */
  list(dir: string): Promise<string[]>;
  /** A file's contents, or null when it isn't there (or hasn't downloaded yet). */
  read(path: string): Promise<Blob | null>;
  write(path: string, data: Blob): Promise<void>;
}

export interface Device {
  id: string;
  name: string;
}

export interface SyncResult {
  at: number;
  /** Records taken in from the other devices. */
  pulled: number;
  /** Recordings named by another device whose files haven't arrived yet. */
  waiting: number;
  /** The other devices found in the folder. */
  devices: string[];
}

const FORMAT = "marshmemos-practice-sync";
const VERSION = 1;

/** The records that sync one by one, with the store holding each one's file. */
const SYNCED: [store: string, files: string | null][] = [
  ["videos", "video_files"],
  ["stories", null],
  ["photos", "photo_files"],
  ["sparks", "spark_files"],
  ["events", null],
  ["reviews", null],
  ["notes", null],
  ["checkins", null],
  ["story_drafts", null],
  ["reframes", null],
];

/** Fields that point at another synced record by its local id. */
const REFS: Record<string, [field: string, store: string][]> = {
  reviews: [["video_id", "videos"]],
  story_drafts: [["entry_id", "stories"]],
  reframes: [["entry_id", "stories"]],
};

type Row = Record<string, unknown>;

interface Snapshot {
  format: typeof FORMAT;
  version: number;
  device: Device;
  at: number;
  /** Each store's records, without local ids; references as `<field>_uid`. */
  records: Record<string, Row[]>;
  /** The files this device has written, with their types. */
  files: { uid: string; type: string }[];
  progress: Progress[];
  missions: MissionRecord[];
  settings: PracticeSettings | null;
  deleted: string[];
}

const DEVICE_KEY = "marshmemos.practice.device";
const LAST_KEY = "marshmemos.practice.lastSync";

const DEVICE_NAMES: Record<string, string> = {
  mac: "Mac",
  iphone: "iPhone",
  desktop: "Computer",
  web: "Browser",
};

/** This device's sync id and name, made once and kept. */
export function thisDevice(platform: string): Device {
  const name = DEVICE_NAMES[platform] ?? "Device";
  try {
    const kept = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? "null") as Device | null;
    if (kept?.id) return { ...kept, name };
    const made = { id: crypto.randomUUID(), name };
    localStorage.setItem(DEVICE_KEY, JSON.stringify(made));
    return made;
  } catch {
    return { id: "unsaved", name };
  }
}

/** The last sync on this device, if any. */
export function lastSync(): SyncResult | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? "null") as SyncResult | null;
  } catch {
    return null;
  }
}

let running: Promise<SyncResult> | null = null;

/** Syncs now, or joins the sync already running. */
export const syncPractice = (host: PracticeHost, folder: SyncFolder) =>
  (running ??= runSync(host, folder).finally(() => {
    running = null;
  }));

async function runSync(host: PracticeHost, folder: SyncFolder): Promise<SyncResult> {
  const store = host.store;
  const device = thisDevice(host.platform);

  // Every synced record gets a sync id; refs resolve through these maps.
  const local: Record<string, Map<string, { key: IDBValidKey; value: Row }>> = {};
  const uidOfKey: Record<string, Map<string, string>> = {};
  for (const [name] of SYNCED) {
    local[name] = new Map();
    uidOfKey[name] = new Map();
    for (const row of await store.records(name)) {
      let value = row.value;
      if (typeof value.uid !== "string") {
        value = { ...value, uid: crypto.randomUUID() };
        await store.putRecord(name, value);
      }
      local[name].set(value.uid as string, { key: row.key, value });
      uidOfKey[name].set(String(row.key), value.uid as string);
    }
  }

  const deleted = new Set(await store.deleted());
  const inFolder = new Set(await folder.list("files"));
  const others = (await folder.list("devices")).filter(
    (n) => n.endsWith(".json") && n !== `${device.id}.json`,
  );
  let pulled = 0;
  let waiting = 0;
  const devices: string[] = [];

  for (const name of others) {
    const blob = await folder.read(`devices/${name}`);
    if (!blob) continue;
    let snap: Snapshot;
    try {
      snap = JSON.parse(await blob.text()) as Snapshot;
    } catch {
      continue;
    }
    if (snap.format !== FORMAT || snap.version > VERSION) continue;
    devices.push(snap.device.name);
    for (const uid of snap.deleted ?? []) deleted.add(uid);
    const typeOf = new Map((snap.files ?? []).map((f) => [f.uid, f.type]));

    for (const [storeName, fileStore] of SYNCED) {
      for (const remote of snap.records[storeName] ?? []) {
        const uid = remote.uid as string | undefined;
        if (!uid || deleted.has(uid)) continue;
        // References back to local ids.
        const value: Row = { ...remote };
        for (const [field, target] of REFS[storeName] ?? []) {
          const ref = value[`${field}_uid`];
          delete value[`${field}_uid`];
          value[field] = typeof ref === "string" ? (local[target].get(ref)?.key ?? null) : null;
        }
        const mine = local[storeName].get(uid);
        if (mine) {
          let next = mine.value;
          if (storeName === "videos") next = mergeVideoFlags(mine.value, value);
          else if (storeName === "story_drafts" && Number(value.at) > Number(mine.value.at)) {
            next = { ...value, id: mine.value.id };
          }
          if (!sameRecord(next, mine.value)) {
            await store.putRecord(storeName, { ...next, id: mine.value.id });
            mine.value = next;
          }
          continue;
        }
        let file: Blob | null = null;
        // Only records whose device wrote a file for them have one (a spark
        // may have no voice memo).
        if (fileStore && typeOf.has(uid)) {
          file = inFolder.has(uid) ? await folder.read(`files/${uid}`) : null;
          // Its file hasn't reached this device yet: take it in next time.
          if (!file) {
            waiting++;
            continue;
          }
          file = new Blob([file], { type: typeOf.get(uid) ?? file.type });
        }
        delete value.id;
        const key = await store.putRecord(storeName, value);
        if (fileStore && file) await store.putFile(fileStore, key, file);
        local[storeName].set(uid, { key, value: { ...value, id: key } });
        uidOfKey[storeName].set(String(key), uid);
        pulled++;
      }
    }

    const progress = new Map((await store.progress()).map((p) => [p.lesson, p]));
    for (const p of snap.progress ?? []) {
      const merged = mergeProgress(progress.get(p.lesson), p);
      if (JSON.stringify(merged) !== JSON.stringify(progress.get(p.lesson))) {
        await store.setProgress(merged);
        pulled++;
      }
    }
    for (const m of snap.missions ?? []) {
      const mine = await store.mission(m.lesson);
      const merged = mergeMission(mine, m);
      if (JSON.stringify(merged) !== JSON.stringify(mine)) await store.setMission(merged);
    }
    if (snap.settings) {
      const mine = (await settingsRecord(host)) ?? DEFAULT_SETTINGS;
      const merged = mergeSettings(mine, snap.settings);
      if (JSON.stringify(merged) !== JSON.stringify(mine)) {
        await store.putRecord("settings", merged, "settings");
      }
    }
  }

  // Deleted anywhere, deleted here.
  for (const uid of deleted) {
    for (const [storeName, fileStore] of SYNCED) {
      const row = local[storeName].get(uid);
      if (!row) continue;
      await store.deleteRecord(storeName, row.key);
      if (fileStore) await store.deleteRecord(fileStore, row.key);
      local[storeName].delete(uid);
    }
  }
  await store.setDeleted([...deleted]);

  // This device's files the folder doesn't have yet, then its records.
  const snapshot: Snapshot = {
    format: FORMAT,
    version: VERSION,
    device,
    at: host.now(),
    records: {},
    files: [],
    progress: await store.progress(),
    missions: (await store.records("missions")).map((r) => r.value as unknown as MissionRecord),
    settings: await settingsRecord(host),
    deleted: [...deleted],
  };
  for (const [storeName, fileStore] of SYNCED) {
    const rows: Row[] = [];
    for (const [uid, { key, value }] of local[storeName]) {
      const out: Row = { ...value };
      delete out.id;
      for (const [field, target] of REFS[storeName] ?? []) {
        const ref = out[field];
        delete out[field];
        out[`${field}_uid`] = ref == null ? null : (uidOfKey[target].get(String(ref)) ?? null);
      }
      rows.push(out);
      if (!fileStore) continue;
      const file = await store.file(fileStore, key);
      if (!file) continue;
      if (!inFolder.has(uid)) await folder.write(`files/${uid}`, file);
      snapshot.files.push({ uid, type: file.type });
    }
    snapshot.records[storeName] = rows;
  }
  await folder.write(
    `devices/${device.id}.json`,
    new Blob([JSON.stringify(snapshot)], { type: "application/json" }),
  );

  const result: SyncResult = { at: host.now(), pulled, waiting, devices };
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(result));
  } catch {
    // The result shows once; nothing depends on keeping it.
  }
  return result;
}

/** The settings as stored, with their change time, or null before any. */
async function settingsRecord(host: PracticeHost): Promise<PracticeSettings | null> {
  const row = (await host.store.records("settings")).find((r) => r.key === "settings");
  return (row?.value as unknown as PracticeSettings) ?? null;
}
