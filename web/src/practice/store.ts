// Practice records and recordings, kept on this device (IndexedDB in the
// app's web view, on the Mac and the iPhone alike). Nothing is uploaded.
import type { PracticeEvent, Progress, Video } from "./types";

export interface PracticeStore {
  progress(): Promise<Progress[]>;
  setProgress(p: Progress): Promise<void>;
  videos(lesson?: number): Promise<Video[]>;
  addVideo(video: Omit<Video, "id">, blob: Blob): Promise<number>;
  updateVideo(id: number, patch: Partial<Video>): Promise<void>;
  videoBlob(id: number): Promise<Blob | undefined>;
  deleteVideo(id: number): Promise<void>;
  events(): Promise<PracticeEvent[]>;
  logEvent(event: PracticeEvent): Promise<void>;
}

const DB = "marshmemos-practice";

export function indexedDbStore(name = DB): PracticeStore {
  let db: Promise<IDBDatabase> | null = null;
  const open = () =>
    (db ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        const d = request.result;
        d.createObjectStore("progress", { keyPath: "lesson" });
        d.createObjectStore("videos", { keyPath: "id", autoIncrement: true });
        d.createObjectStore("video_files");
        d.createObjectStore("events", { keyPath: "id", autoIncrement: true });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));

  const run = async <T>(
    stores: string[],
    mode: IDBTransactionMode,
    work: (tx: IDBTransaction) => IDBRequest<T> | void,
  ): Promise<T> => {
    const d = await open();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(stores, mode);
      const request = work(tx);
      tx.oncomplete = () => resolve(request ? request.result : (undefined as T));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };

  return {
    progress: () =>
      run<Progress[]>(["progress"], "readonly", (tx) => tx.objectStore("progress").getAll()),
    setProgress: async (p) => {
      await run(["progress"], "readwrite", (tx) => tx.objectStore("progress").put(p));
    },
    videos: async (lesson) => {
      const all = await run<Video[]>(["videos"], "readonly", (tx) =>
        tx.objectStore("videos").getAll(),
      );
      return (lesson === undefined ? all : all.filter((v) => v.lesson === lesson)).sort(
        (a, b) => b.created_at - a.created_at,
      );
    },
    addVideo: async (video, blob) => {
      const d = await open();
      return new Promise((resolve, reject) => {
        const tx = d.transaction(["videos", "video_files"], "readwrite");
        const add = tx.objectStore("videos").add(video);
        add.onsuccess = () => tx.objectStore("video_files").put(blob, add.result);
        tx.oncomplete = () => resolve(add.result as number);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    },
    updateVideo: async (id, patch) => {
      const d = await open();
      await new Promise<void>((resolve, reject) => {
        const tx = d.transaction(["videos"], "readwrite");
        const videos = tx.objectStore("videos");
        const get = videos.get(id);
        get.onsuccess = () => {
          if (get.result) videos.put({ ...get.result, ...patch, id });
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    videoBlob: (id) =>
      run<Blob | undefined>(["video_files"], "readonly", (tx) =>
        tx.objectStore("video_files").get(id),
      ),
    deleteVideo: async (id) => {
      await run(["videos", "video_files"], "readwrite", (tx) => {
        tx.objectStore("videos").delete(id);
        tx.objectStore("video_files").delete(id);
      });
    },
    events: () =>
      run<PracticeEvent[]>(["events"], "readonly", (tx) => tx.objectStore("events").getAll()),
    logEvent: async (event) => {
      await run(["events"], "readwrite", (tx) => tx.objectStore("events").add(event));
    },
  };
}
