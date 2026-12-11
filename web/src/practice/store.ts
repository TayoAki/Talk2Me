// Practice records and recordings, kept on this device (IndexedDB in the
// app's web view, on the Mac and the iPhone alike). Nothing is uploaded.
import type {
  CheckIn,
  FocusNote,
  MissionRecord,
  Photo,
  PracticeEvent,
  PracticeSettings,
  Progress,
  Reframe,
  Review,
  Spark,
  StoryDraft,
  StoryEntry,
  Video,
} from "./types";

export interface PracticeStore {
  progress(): Promise<Progress[]>;
  setProgress(p: Progress): Promise<void>;
  deleteProgress(lesson: number): Promise<void>;
  videos(lesson?: number): Promise<Video[]>;
  addVideo(video: Omit<Video, "id">, blob: Blob): Promise<number>;
  updateVideo(id: number, patch: Partial<Video>): Promise<void>;
  videoBlob(id: number): Promise<Blob | undefined>;
  deleteVideo(id: number): Promise<void>;
  events(): Promise<PracticeEvent[]>;
  logEvent(event: PracticeEvent): Promise<void>;
  reviews(lesson?: number): Promise<Review[]>;
  addReview(review: Review): Promise<number>;
  notes(): Promise<FocusNote[]>;
  addNote(note: FocusNote): Promise<number>;
  mission(lesson: number): Promise<MissionRecord | undefined>;
  setMission(m: MissionRecord): Promise<void>;
  deleteMission(lesson: number): Promise<void>;
  checkIns(lesson: number): Promise<CheckIn[]>;
  addCheckIn(c: CheckIn): Promise<number>;
  photos(lesson: number): Promise<Photo[]>;
  addPhoto(photo: Photo, blob: Blob): Promise<number>;
  photoBlob(id: number): Promise<Blob | undefined>;
  sparks(): Promise<Spark[]>;
  addSpark(spark: Spark, audio?: Blob): Promise<number>;
  sparkAudio(id: number): Promise<Blob | undefined>;
  deleteSpark(id: number): Promise<void>;
  stories(): Promise<StoryEntry[]>;
  saveStory(entry: StoryEntry): Promise<number>;
  deleteStory(id: number): Promise<void>;
  drafts(): Promise<StoryDraft[]>;
  saveDraft(draft: StoryDraft): Promise<number>;
  reframes(): Promise<Reframe[]>;
  saveReframe(r: Reframe): Promise<number>;
  /** The coach's vision models, downloaded once. Not part of backups. */
  model(id: string): Promise<Blob | undefined>;
  saveModel(id: string, blob: Blob): Promise<void>;
  deleteModel(id: string): Promise<void>;
  modelIds(): Promise<string[]>;
  settings(): Promise<PracticeSettings>;
  saveSettings(s: PracticeSettings): Promise<void>;
  /** For sync between devices (sync.ts): any store's records, read and written as they are. */
  records(store: string): Promise<{ key: IDBValidKey; value: Record<string, unknown> }[]>;
  putRecord(store: string, value: unknown, key?: IDBValidKey): Promise<IDBValidKey>;
  deleteRecord(store: string, key: IDBValidKey): Promise<void>;
  file(store: string, key: IDBValidKey): Promise<Blob | undefined>;
  putFile(store: string, key: IDBValidKey, blob: Blob): Promise<void>;
  /** The sync ids of records deleted here, so a sync doesn't bring them back. */
  deleted(): Promise<string[]>;
  setDeleted(uids: string[]): Promise<void>;
  /** Everything, for "delete all". */
  clear(): Promise<void>;
  /** Bytes the recordings take. */
  usage(): Promise<number>;
  /** Every record and file, keyed as stored, for a backup. */
  dump(): Promise<Dump>;
  /** Replaces everything on this device with a backup's contents. */
  restore(dump: Dump): Promise<void>;
}

/** Each store's entries; file stores hold Blobs. */
export type Dump = Record<string, { key: IDBValidKey; value: unknown }[]>;

const DB = "marshmemos-practice";

export const DEFAULT_SETTINGS: PracticeSettings = {
  onboarded: false,
  goals: [],
  reminder: null,
  weekly_goal: 5,
};

/** Keyed stores, and the ones holding files (Blobs) beside them. */
const STORES: [string, IDBObjectStoreParameters | null][] = [
  ["progress", { keyPath: "lesson" }],
  ["videos", { keyPath: "id", autoIncrement: true }],
  ["video_files", null],
  ["events", { keyPath: "id", autoIncrement: true }],
  ["reviews", { keyPath: "id", autoIncrement: true }],
  ["notes", { keyPath: "id", autoIncrement: true }],
  ["missions", { keyPath: "lesson" }],
  ["checkins", { keyPath: "id", autoIncrement: true }],
  ["photos", { keyPath: "id", autoIncrement: true }],
  ["photo_files", null],
  ["sparks", { keyPath: "id", autoIncrement: true }],
  ["spark_files", null],
  ["settings", null],
  ["stories", { keyPath: "id", autoIncrement: true }],
  ["story_drafts", { keyPath: "id", autoIncrement: true }],
  ["reframes", { keyPath: "id", autoIncrement: true }],
  ["models", null],
];

/** Kept on the device only: downloads anyone can get again. */
const NOT_BACKED_UP = ["models"];

/** The stores that hold files, beside the records that describe them. */
export const FILE_STORES = ["video_files", "photo_files", "spark_files"];

export function indexedDbStore(name = DB): PracticeStore {
  let db: Promise<IDBDatabase> | null = null;
  const open = () =>
    (db ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 4);
      request.onupgradeneeded = () => {
        const d = request.result;
        for (const [store, options] of STORES) {
          if (!d.objectStoreNames.contains(store)) {
            d.createObjectStore(store, options ?? undefined);
          }
        }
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
  const all = <T>(store: string) =>
    run<T[]>([store], "readonly", (tx) => tx.objectStore(store).getAll() as IDBRequest<T[]>);
  const add = (store: string, value: unknown) =>
    run<IDBValidKey>([store], "readwrite", (tx) => tx.objectStore(store).add(value)).then(Number);
  const put = async (store: string, value: unknown, key?: IDBValidKey) => {
    await run([store], "readwrite", (tx) => tx.objectStore(store).put(value, key));
  };
  const get = <T>(store: string, key: IDBValidKey) =>
    run<T | undefined>([store], "readonly", (tx) => tx.objectStore(store).get(key));
  /** Adds a record and its file in one go. */
  const addWithFile = async (store: string, files: string, value: unknown, blob?: Blob) => {
    const d = await open();
    return new Promise<number>((resolve, reject) => {
      const tx = d.transaction([store, files], "readwrite");
      const request = tx.objectStore(store).add(value);
      request.onsuccess = () => {
        if (blob) tx.objectStore(files).put(blob, request.result);
      };
      tx.oncomplete = () => resolve(Number(request.result));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };
  /** Remembers a record's sync id as deleted, before it goes. */
  const forget = async (store: string, key: IDBValidKey) => {
    const value = await get<{ uid?: string }>(store, key);
    if (!value?.uid) return;
    const gone = (await get<string[]>("settings", "deleted")) ?? [];
    await put("settings", [...gone, value.uid], "deleted");
  };
  const newestFirst = <T extends { at?: number; created_at?: number }>(list: T[]) =>
    list.sort((a, b) => (b.at ?? b.created_at ?? 0) - (a.at ?? a.created_at ?? 0));

  return {
    progress: () => all<Progress>("progress"),
    setProgress: (p) => put("progress", p),
    deleteProgress: (lesson) =>
      run(["progress"], "readwrite", (tx) => tx.objectStore("progress").delete(lesson)),
    videos: async (lesson) => {
      const list = await all<Video>("videos");
      return newestFirst(lesson === undefined ? list : list.filter((v) => v.lesson === lesson));
    },
    addVideo: (video, blob) => addWithFile("videos", "video_files", video, blob),
    updateVideo: async (id, patch) => {
      const current = await get<Video>("videos", id);
      if (current) await put("videos", { ...current, ...patch, id });
    },
    videoBlob: (id) => get<Blob>("video_files", id),
    deleteVideo: async (id) => {
      await forget("videos", id);
      await run(["videos", "video_files"], "readwrite", (tx) => {
        tx.objectStore("videos").delete(id);
        tx.objectStore("video_files").delete(id);
      });
    },
    events: () => all<PracticeEvent>("events"),
    logEvent: async (event) => {
      await add("events", event);
    },
    reviews: async (lesson) => {
      const list = await all<Review>("reviews");
      return lesson === undefined ? list : list.filter((r) => r.lesson === lesson);
    },
    addReview: (review) => add("reviews", review),
    notes: async () => newestFirst(await all<FocusNote>("notes")),
    addNote: (note) => add("notes", note),
    mission: (lesson) => get<MissionRecord>("missions", lesson),
    setMission: (m) => put("missions", m),
    deleteMission: (lesson) =>
      run(["missions"], "readwrite", (tx) => tx.objectStore("missions").delete(lesson)),
    checkIns: async (lesson) => (await all<CheckIn>("checkins")).filter((c) => c.lesson === lesson),
    addCheckIn: (c) => add("checkins", c),
    photos: async (lesson) => (await all<Photo>("photos")).filter((p) => p.lesson === lesson),
    addPhoto: (photo, blob) => addWithFile("photos", "photo_files", photo, blob),
    photoBlob: (id) => get<Blob>("photo_files", id),
    sparks: async () => newestFirst(await all<Spark>("sparks")),
    addSpark: (spark, audio) => addWithFile("sparks", "spark_files", spark, audio),
    sparkAudio: (id) => get<Blob>("spark_files", id),
    deleteSpark: async (id) => {
      await forget("sparks", id);
      await run(["sparks", "spark_files"], "readwrite", (tx) => {
        tx.objectStore("sparks").delete(id);
        tx.objectStore("spark_files").delete(id);
      });
    },
    stories: async () => (await all<StoryEntry>("stories")).sort((a, b) => a.at - b.at),
    saveStory: async (entry) =>
      Number(
        await run<IDBValidKey>(["stories"], "readwrite", (tx) =>
          tx.objectStore("stories").put(entry),
        ),
      ),
    deleteStory: async (id) => {
      await forget("stories", id);
      await run(["stories"], "readwrite", (tx) => {
        tx.objectStore("stories").delete(id);
      });
    },
    drafts: async () => newestFirst(await all<StoryDraft>("story_drafts")),
    saveDraft: async (draft) =>
      Number(
        await run<IDBValidKey>(["story_drafts"], "readwrite", (tx) =>
          tx.objectStore("story_drafts").put(draft),
        ),
      ),
    reframes: async () => newestFirst(await all<Reframe>("reframes")),
    saveReframe: async (r) =>
      Number(
        await run<IDBValidKey>(["reframes"], "readwrite", (tx) =>
          tx.objectStore("reframes").put(r),
        ),
      ),
    model: (id) => get<Blob>("models", id),
    saveModel: (id, blob) => put("models", blob, id),
    deleteModel: async (id) => {
      await run(["models"], "readwrite", (tx) => {
        tx.objectStore("models").delete(id);
      });
    },
    modelIds: async () =>
      (
        await run<IDBValidKey[]>(["models"], "readonly", (tx) =>
          tx.objectStore("models").getAllKeys(),
        )
      ).map(String),
    settings: async () => ({
      ...DEFAULT_SETTINGS,
      ...((await get<PracticeSettings>("settings", "settings")) ?? {}),
    }),
    saveSettings: (s) => put("settings", { ...s, updated_at: Date.now() }, "settings"),
    records: async (store) => {
      const d = await open();
      return new Promise((resolve, reject) => {
        const tx = d.transaction([store], "readonly");
        const out: { key: IDBValidKey; value: Record<string, unknown> }[] = [];
        const cursor = tx.objectStore(store).openCursor();
        cursor.onsuccess = () => {
          const c = cursor.result;
          if (!c) return;
          out.push({ key: c.key, value: c.value as Record<string, unknown> });
          c.continue();
        };
        tx.oncomplete = () => resolve(out);
        tx.onerror = () => reject(tx.error);
      });
    },
    putRecord: (store, value, key) =>
      run<IDBValidKey>([store], "readwrite", (tx) => tx.objectStore(store).put(value, key)),
    deleteRecord: async (store, key) => {
      await run([store], "readwrite", (tx) => {
        tx.objectStore(store).delete(key);
      });
    },
    file: (store, key) => get<Blob>(store, key),
    putFile: (store, key, blob) => put(store, blob, key),
    deleted: async () => (await get<string[]>("settings", "deleted")) ?? [],
    setDeleted: (uids) => put("settings", uids, "deleted"),
    clear: async () => {
      const names = STORES.map(([s]) => s);
      await run(names, "readwrite", (tx) => {
        for (const s of names) tx.objectStore(s).clear();
      });
    },
    dump: async () => {
      const d = await open();
      const names = STORES.map(([s]) => s).filter((s) => !NOT_BACKED_UP.includes(s));
      return new Promise<Dump>((resolve, reject) => {
        const tx = d.transaction(names, "readonly");
        const out: Dump = {};
        for (const name of names) {
          const list: Dump[string] = (out[name] = []);
          const cursor = tx.objectStore(name).openCursor();
          cursor.onsuccess = () => {
            const c = cursor.result;
            if (!c) return;
            list.push({ key: c.primaryKey, value: c.value });
            c.continue();
          };
        }
        tx.oncomplete = () => resolve(out);
        tx.onerror = () => reject(tx.error);
      });
    },
    restore: async (dump) => {
      const known = new Map(STORES);
      const names = STORES.map(([s]) => s).filter((s) => !NOT_BACKED_UP.includes(s));
      await run(names, "readwrite", (tx) => {
        for (const name of names) tx.objectStore(name).clear();
        for (const [name, list] of Object.entries(dump)) {
          if (!known.has(name)) continue;
          const store = tx.objectStore(name);
          for (const { key, value } of list) {
            if (known.get(name)?.keyPath) store.put(value);
            else store.put(value, key);
          }
        }
      });
    },
    usage: async () => {
      let bytes = 0;
      for (const files of FILE_STORES) {
        const blobs = await all<Blob>(files);
        for (const b of blobs) bytes += b.size;
      }
      return bytes;
    },
  };
}
