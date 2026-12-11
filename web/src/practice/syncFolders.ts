// The folders Practice syncs through in the web and iPhone apps: on an
// iPhone, a folder chosen once in Files (iCloud Drive included) through the
// app's PracticeFolder plugin; in a browser that can, a folder chosen with
// the File System Access API. The Mac app uses its notes sync folder instead.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { base64ToBlob, blobToBase64 } from "./base64";
import type { SyncFolder } from "./sync";

// --- iPhone ----------------------------------------------------------------

interface PracticeFolderPlugin {
  choose(): Promise<{ name: string | null }>;
  status(): Promise<{ name: string | null }>;
  list(options: { dir: string }): Promise<{ names: string[] }>;
  read(options: { path: string }): Promise<{ data: string | null }>;
  write(options: { path: string; data: string }): Promise<void>;
}

const PracticeFolder = registerPlugin<PracticeFolderPlugin>("PracticeFolder");

const iphoneFolder = (name: string): SyncFolder => ({
  label: name,
  list: async (dir) => (await PracticeFolder.list({ dir })).names,
  read: async (path) => {
    const { data } = await PracticeFolder.read({ path });
    return data === null ? null : base64ToBlob(data);
  },
  write: async (path, data) => PracticeFolder.write({ path, data: await blobToBase64(data) }),
});

// --- Browsers with the File System Access API ---------------------------------

type Permission = "granted" | "denied" | "prompt";
interface DirHandle {
  name: string;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirHandle>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<{
    getFile(): Promise<File>;
    createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
  }>;
  keys(): AsyncIterable<string>;
  queryPermission(options: { mode: "readwrite" }): Promise<Permission>;
  requestPermission(options: { mode: "readwrite" }): Promise<Permission>;
}

const HANDLES = "marshmemos-practice-sync";
const handleDb = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(HANDLES, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("handles");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
const keptHandle = async () => {
  const db = await handleDb();
  return new Promise<DirHandle | undefined>((resolve) => {
    const get = db.transaction("handles").objectStore("handles").get("folder");
    get.onsuccess = () => resolve(get.result as DirHandle | undefined);
    get.onerror = () => resolve(undefined);
  });
};
const keepHandle = async (handle: DirHandle) => {
  const db = await handleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("handles", "readwrite");
    tx.objectStore("handles").put(handle, "folder");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
};

const parts = (path: string) => path.split("/").filter((p) => p && p !== "." && p !== "..");

function browserFolder(root: DirHandle): SyncFolder {
  const dir = async (names: string[], create: boolean) => {
    let at = root;
    for (const name of names) at = await at.getDirectoryHandle(name, { create });
    return at;
  };
  return {
    label: root.name,
    list: async (path) => {
      try {
        const names: string[] = [];
        for await (const name of (await dir(parts(path), false)).keys()) names.push(name);
        return names;
      } catch {
        return [];
      }
    },
    read: async (path) => {
      const p = parts(path);
      try {
        const file = await (await dir(p.slice(0, -1), false)).getFileHandle(p[p.length - 1]);
        return await file.getFile();
      } catch {
        return null;
      }
    },
    write: async (path, data) => {
      const p = parts(path);
      const file = await (
        await dir(p.slice(0, -1), true)
      ).getFileHandle(p[p.length - 1], {
        create: true,
      });
      const out = await file.createWritable();
      await out.write(data);
      await out.close();
    },
  };
}

// --- Tests: a folder kept by the test runner (?syncFolder=test) -------------

interface TestBridge {
  __practiceSyncList(dir: string): Promise<string[]>;
  __practiceSyncRead(path: string): Promise<string | null>;
  __practiceSyncWrite(path: string, data: string): Promise<void>;
}

const testFolder = (bridge: TestBridge): SyncFolder => ({
  label: "Test folder",
  list: (dir) => bridge.__practiceSyncList(dir),
  read: async (path) => {
    const data = await bridge.__practiceSyncRead(path);
    return data === null ? null : base64ToBlob(data);
  },
  write: async (path, data) => bridge.__practiceSyncWrite(path, await blobToBase64(data)),
});

// --- Which one ------------------------------------------------------------------

const testing = () =>
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).get("syncFolder") === "test";

const pickerWindow = () =>
  window as unknown as { showDirectoryPicker?: (o: { mode: string }) => Promise<DirHandle> };

/** Whether this app can sync Practice through a folder at all. */
export const canSyncFolder = () =>
  testing() ||
  Capacitor.getPlatform() === "ios" ||
  typeof pickerWindow().showDirectoryPicker === "function";

/** The folder already set up, or null. Doesn't ask the person anything. */
export async function currentSyncFolder(): Promise<SyncFolder | null> {
  if (testing()) return testFolder(window as unknown as TestBridge);
  if (Capacitor.getPlatform() === "ios") {
    const { name } = await PracticeFolder.status();
    return name ? iphoneFolder(name) : null;
  }
  const handle = await keptHandle().catch(() => undefined);
  if (!handle) return null;
  return (await handle.queryPermission({ mode: "readwrite" })) === "granted"
    ? browserFolder(handle)
    : null;
}

/** Asks for a folder (or, in a browser, access to the one chosen before). */
export async function chooseSyncFolder(): Promise<SyncFolder | null> {
  if (testing()) return testFolder(window as unknown as TestBridge);
  if (Capacitor.getPlatform() === "ios") {
    const { name } = await PracticeFolder.choose();
    return name ? iphoneFolder(name) : null;
  }
  const kept = await keptHandle().catch(() => undefined);
  if (kept && (await kept.requestPermission({ mode: "readwrite" })) === "granted") {
    return browserFolder(kept);
  }
  const picker = pickerWindow().showDirectoryPicker;
  if (!picker) return null;
  try {
    const handle = await picker({ mode: "readwrite" });
    await keepHandle(handle);
    return browserFolder(handle);
  } catch {
    return null;
  }
}
