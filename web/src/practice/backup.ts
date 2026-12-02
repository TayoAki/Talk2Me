// A Practice backup: every record in one JSON file and every recording
// beside it, in one ZIP. Saved to iCloud Drive (or anywhere) on one device
// and opened on the other, it moves Practice between the Mac and the iPhone.
import { unzip, zip, type Entry } from "./archive";
import { FILE_STORES, type Dump, type PracticeStore } from "./store";

const FORMAT = "marshmemos-practice";
const VERSION = 1;
const INDEX = "practice.json";

interface Index {
  format: typeof FORMAT;
  version: number;
  exported_at: number;
  records: Dump;
  /** Where each file is in the ZIP, and its type. */
  files: { store: string; key: IDBValidKey; path: string; type: string }[];
}

export const backupName = (at: number) => {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `Marshmemos Practice ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.zip`;
};

export async function makeBackup(store: PracticeStore, at: number): Promise<Blob> {
  const dump = await store.dump();
  const index: Index = {
    format: FORMAT,
    version: VERSION,
    exported_at: at,
    records: {},
    files: [],
  };
  const entries: Entry[] = [];
  for (const [name, list] of Object.entries(dump)) {
    if (!FILE_STORES.includes(name)) {
      index.records[name] = list;
      continue;
    }
    for (const { key, value } of list) {
      if (!(value instanceof Blob)) continue;
      const path = `files/${name}/${String(key)}`;
      index.files.push({ store: name, key, path, type: value.type });
      entries.push({ name: path, data: value });
    }
  }
  entries.unshift({
    name: INDEX,
    data: new Blob([JSON.stringify(index)], { type: "application/json" }),
  });
  return zip(entries, at);
}

/** What a backup holds, read before restoring it. */
export interface BackupSummary {
  exported_at: number;
  lessons_done: number;
  videos: number;
  bytes: number;
}

export async function readBackup(file: Blob): Promise<{ dump: Dump; summary: BackupSummary }> {
  const entries = await unzip(file);
  const indexEntry = entries.find((e) => e.name === INDEX);
  if (!indexEntry) throw new Error("This isn't a Marshmemos Practice backup.");
  const index = JSON.parse(await indexEntry.data.text()) as Index;
  if (index.format !== FORMAT) throw new Error("This isn't a Marshmemos Practice backup.");
  if (index.version > VERSION) {
    throw new Error("This backup is from a newer version of Marshmemos. Update the app first.");
  }
  const byPath = new Map(entries.map((e) => [e.name, e.data]));
  const dump: Dump = { ...index.records };
  let bytes = 0;
  for (const f of index.files) {
    const data = byPath.get(f.path);
    if (!data) continue;
    bytes += data.size;
    (dump[f.store] ??= []).push({ key: f.key, value: new Blob([data], { type: f.type }) });
  }
  const progress = (dump.progress ?? []).map((e) => e.value as { done_on: number | null });
  return {
    dump,
    summary: {
      exported_at: index.exported_at,
      lessons_done: progress.filter((p) => p.done_on !== null).length,
      videos: (dump.videos ?? []).length,
      bytes,
    },
  };
}
