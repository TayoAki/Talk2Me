// Sound from a recording, read in the web view: where the speech starts and
// ends, and the level along the way. Used for pace (no AI) and the volume
// ladder's picture.

/** The recording's sound as mono samples at its own rate. */
export async function decodeAudio(blob: Blob): Promise<{ samples: Float32Array; rate: number }> {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
    const samples = new Float32Array(buffer.length);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const ch = buffer.getChannelData(c);
      for (let i = 0; i < ch.length; i++) samples[i] += ch[i] / buffer.numberOfChannels;
    }
    return { samples, rate: buffer.sampleRate };
  } finally {
    void ctx.close();
  }
}

const FRAME_MS = 30;

/** Loudness of each 30 ms frame (RMS). */
export function frameLevels(samples: Float32Array, rate: number): number[] {
  const size = Math.max(1, Math.round((rate * FRAME_MS) / 1000));
  const levels: number[] = [];
  for (let start = 0; start < samples.length; start += size) {
    let sum = 0;
    const end = Math.min(samples.length, start + size);
    for (let i = start; i < end; i++) sum += samples[i] * samples[i];
    levels.push(Math.sqrt(sum / (end - start)));
  }
  return levels;
}

/** Where speech is in `[fromMs, toMs)` of the recording: frames louder than
 * a tenth of the loudest stretch there, as `[start, end]` ms windows. */
export function speechIn(levels: number[], fromMs: number, toMs: number): [number, number][] {
  const first = Math.floor(fromMs / FRAME_MS);
  const last = Math.min(levels.length, Math.ceil(toMs / FRAME_MS));
  const part = levels.slice(first, last);
  if (!part.length) return [];
  const sorted = [...part].sort((a, b) => a - b);
  const loud = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const floor = Math.max(loud / 10, 1e-4);
  const windows: [number, number][] = [];
  part.forEach((level, i) => {
    if (level < floor) return;
    const start = (first + i) * FRAME_MS;
    const prev = windows[windows.length - 1];
    if (prev && start - prev[1] <= FRAME_MS * 10) prev[1] = start + FRAME_MS;
    else windows.push([start, start + FRAME_MS]);
  });
  return windows;
}

/** Silences of at least `minMs` between stretches of speech (not before the
 * first word or after the last). */
export function silences(speech: [number, number][], minMs = 1000): number {
  let n = 0;
  for (let i = 1; i < speech.length; i++) if (speech[i][0] - speech[i - 1][1] >= minMs) n++;
  return n;
}

/** Counts the silences of a second or more in a recording. */
export async function measureSilences(blob: Blob): Promise<number> {
  const { samples, rate } = await decodeAudio(blob);
  const levels = frameLevels(samples, rate);
  return silences(speechIn(levels, 0, levels.length * FRAME_MS));
}

/** A recording's sound as 16 kHz mono, as the speech models want it. */
export async function to16kMono(blob: Blob): Promise<Float32Array> {
  const { samples, rate } = await decodeAudio(blob);
  if (rate === 16_000) return samples;
  const ratio = rate / 16_000;
  const out = new Float32Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < out.length; i++) {
    // Average the source samples this one covers, which also filters out
    // what 16 kHz can't hold.
    const from = Math.floor(i * ratio);
    const to = Math.min(samples.length, Math.max(from + 1, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = from; j < to; j++) sum += samples[j];
    out[i] = sum / (to - from);
  }
  return out;
}

/** Words in a script, not counting pause marks. */
export const wordCount = (script: string) =>
  script.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
