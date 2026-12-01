// Notes and their audio live in this browser (IndexedDB). Nothing is uploaded.
import type { NoteKind, NoteTemplate, QuizQuestion, StudyCard } from "./core";

export type NoteStatus = "processing" | "ready" | "failed";

export interface Note {
  id: number;
  kind: NoteKind;
  template: NoteTemplate;
  created_at: number;
  duration_ms: number;
  title: string;
  body: string;
  transcript: string;
  tags: string[];
  status: NoteStatus;
  /** What processing is doing, while it runs. */
  stage?: string;
  error?: string;
  unverified_numbers: string[];
  /** Which audio tracks are kept: "me" and/or "others". */
  audio: ("me" | "others")[];
  /** Set for a note that is also in the desktop app: its id there. */
  desktop_id?: number;
  /** Study cards made from the note, kept so they aren't made again. */
  cards?: StudyCard[];
  quiz?: QuizQuestion[];
  /** Questions asked about the note, with their answers. */
  chat?: { question: string; answer: string }[];
}

const DB = "marshmemos-web";
let db: Promise<IDBDatabase> | null = null;

const open = () =>
  (db ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      const d = request.result;
      d.createObjectStore("notes", { keyPath: "id", autoIncrement: true });
      d.createObjectStore("audio");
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

type Listener = () => void;
const listeners = new Set<Listener>();
export const subscribe = (listener: Listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const changed = () => listeners.forEach((l) => l());

export const listNotes = async (): Promise<Note[]> => {
  const notes = await run<Note[]>(["notes"], "readonly", (tx) => tx.objectStore("notes").getAll());
  return notes.sort((a, b) => b.created_at - a.created_at);
};

export const getNote = (id: number) =>
  run<Note | undefined>(["notes"], "readonly", (tx) => tx.objectStore("notes").get(id));

export const addNote = async (note: Omit<Note, "id">): Promise<number> => {
  const id = await run<IDBValidKey>(["notes"], "readwrite", (tx) =>
    tx.objectStore("notes").add(note),
  );
  changed();
  return id as number;
};

export const saveNote = async (note: Note) => {
  await run(["notes"], "readwrite", (tx) => tx.objectStore("notes").put(note));
  changed();
};

export const updateNote = async (id: number, patch: Partial<Note>) => {
  const note = await getNote(id);
  if (!note) return;
  await saveNote({ ...note, ...patch, id });
};

export const deleteNote = async (id: number) => {
  await run(["notes", "audio"], "readwrite", (tx) => {
    tx.objectStore("notes").delete(id);
    tx.objectStore("audio").delete(`${id}-me`);
    tx.objectStore("audio").delete(`${id}-others`);
  });
  changed();
};

export const putAudio = (id: number, speaker: "me" | "others", blob: Blob) =>
  run(["audio"], "readwrite", (tx) => tx.objectStore("audio").put(blob, `${id}-${speaker}`));

export const getAudio = (id: number, speaker: "me" | "others") =>
  run<Blob | undefined>(["audio"], "readonly", (tx) =>
    tx.objectStore("audio").get(`${id}-${speaker}`),
  );
