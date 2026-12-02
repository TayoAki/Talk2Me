// One file with everything Practice keeps: a plain ZIP (stored, not
// compressed, since the recordings are compressed already) that any device
// can read back. Built from Blob parts, so a large video is never copied
// into memory whole.

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const UTF8_NAMES = 0x0800;
const LIMIT = 0xffff_ffff;

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

async function crc32(blob: Blob): Promise<number> {
  let crc = 0xffffffff;
  const chunk = 4 << 20;
  for (let at = 0; at < blob.size; at += chunk) {
    const bytes = new Uint8Array(await blob.slice(at, at + chunk).arrayBuffer());
    for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** DOS time and date of `ms`, as ZIP stores them. */
function dosTime(ms: number): [number, number] {
  const d = new Date(ms);
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date =
    ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return [time, date];
}

export interface Entry {
  name: string;
  data: Blob;
}

export class TooLargeError extends Error {
  constructor() {
    super("Too large for one file (over 4 GB).");
  }
}

export async function zip(entries: Entry[], at = Date.now()): Promise<Blob> {
  const [time, date] = dosTime(at);
  const encoder = new TextEncoder();
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBytes = encoder.encode(name);
    const crc = await crc32(data);
    if (data.size >= LIMIT || offset >= LIMIT) throw new TooLargeError();
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, LOCAL, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, UTF8_NAMES, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.size, true);
    local.setUint32(22, data.size, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    parts.push(local.buffer, nameBytes, data);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, CENTRAL, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, UTF8_NAMES, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, time, true);
    c.setUint16(14, date, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, data.size, true);
    c.setUint32(24, data.size, true);
    c.setUint16(28, nameBytes.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.size;
  }
  const centralSize = central.reduce((n, b) => n + b.length, 0);
  if (offset + centralSize >= LIMIT) throw new TooLargeError();
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, END, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}

/** Reads a ZIP this module wrote (stored entries, no comment). */
export async function unzip(file: Blob): Promise<Entry[]> {
  const bad = () => new Error("This isn't a Marshmemos Practice backup.");
  if (file.size < 22) throw bad();
  const end = new DataView(await file.slice(file.size - 22).arrayBuffer());
  if (end.getUint32(0, true) !== END) throw bad();
  const count = end.getUint16(10, true);
  const size = end.getUint32(12, true);
  const start = end.getUint32(16, true);
  const dir = new DataView(await file.slice(start, start + size).arrayBuffer());
  const decoder = new TextDecoder();
  const entries: Entry[] = [];
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (dir.getUint32(p, true) !== CENTRAL) throw bad();
    const method = dir.getUint16(p + 10, true);
    const stored = dir.getUint32(p + 20, true);
    const nameLength = dir.getUint16(p + 28, true);
    const extra = dir.getUint16(p + 30, true);
    const comment = dir.getUint16(p + 32, true);
    const local = dir.getUint32(p + 42, true);
    const name = decoder.decode(new Uint8Array(dir.buffer, p + 46, nameLength));
    if (method !== 0) throw bad();
    const head = new DataView(await file.slice(local, local + 30).arrayBuffer());
    if (head.getUint32(0, true) !== LOCAL) throw bad();
    const dataStart = local + 30 + head.getUint16(26, true) + head.getUint16(28, true);
    entries.push({ name, data: file.slice(dataStart, dataStart + stored) });
    p += 46 + nameLength + extra + comment;
  }
  return entries;
}
