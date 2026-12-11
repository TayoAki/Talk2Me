// What the coach hears in a recording's sound: the pitch range, how
// sentences end, and the spread of loudness. 16 kHz mono samples in.

const RATE = 16_000;
const FRAME = 1024; // 64 ms
const HOP = 320; // 20 ms
const MIN_HZ = 70;
const MAX_HZ = 400;

/** The pitch of one frame in Hz, or null when it isn't voiced. Takes the
 * first lag that's nearly as periodic as the best, so a voice isn't heard an
 * octave low (a period repeats at twice its length too). */
export function pitchOf(frame: Float32Array): number | null {
  const minLag = Math.floor(RATE / MAX_HZ);
  const maxLag = Math.min(frame.length - 1, Math.ceil(RATE / MIN_HZ));
  const r = new Float32Array(maxLag + 2);
  let best = 0;
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let num = 0;
    let a = 0;
    let b = 0;
    for (let i = 0; i + lag < frame.length; i++) {
      num += frame[i] * frame[i + lag];
      a += frame[i] * frame[i];
      b += frame[i + lag] * frame[i + lag];
    }
    r[lag] = a > 0 && b > 0 ? num / Math.sqrt(a * b) : 0;
    if (lag <= maxLag) best = Math.max(best, r[lag]);
  }
  if (best < 0.7) return null;
  for (let lag = minLag + 1; lag <= maxLag; lag++) {
    if (r[lag] >= 0.9 * best && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) return RATE / lag;
  }
  return null;
}

const rms = (xs: Float32Array) => {
  let s = 0;
  for (let i = 0; i < xs.length; i++) s += xs[i] * xs[i];
  return Math.sqrt(s / Math.max(1, xs.length));
};
const quantile = (xs: number[], q: number) => {
  if (!xs.length) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1)))];
};
const semitones = (hi: number, lo: number) => (lo > 0 ? 12 * Math.log2(hi / lo) : 0);

export interface VoiceMeasures {
  /** The spread of your pitch, 10th to 90th percentile, in semitones. */
  pitchRangeSt: number;
  /** Your middle pitch, in Hz. */
  medianHz: number;
  /** How sentences end, by the pitch of their last moments. */
  endings: { falling: number; rising: number; level: number };
  /** The spread of your loudness while speaking, in dB. */
  loudnessRangeDb: number;
}

export function voiceMeasures(samples: Float32Array): VoiceMeasures {
  const frames: { t: number; level: number; hz: number | null }[] = [];
  for (let start = 0; start + FRAME <= samples.length; start += HOP) {
    const frame = samples.subarray(start, start + FRAME);
    frames.push({ t: start / RATE, level: rms(frame), hz: null });
  }
  const loud = quantile(
    frames.map((f) => f.level),
    0.95,
  );
  const floor = Math.max(loud / 10, 1e-4);
  for (const f of frames) {
    if (f.level >= floor) f.hz = pitchOf(samples.subarray(f.t * RATE, f.t * RATE + FRAME));
  }
  const voiced = frames.filter((f) => f.hz !== null).map((f) => f.hz!);
  const speech = frames.filter((f) => f.level >= floor).map((f) => 20 * Math.log10(f.level));

  // Sentence ends: the last voiced moments before a pause of 400 ms or more,
  // against the second before them.
  const endings = { falling: 0, rising: 0, level: 0 };
  const quiet = Math.round(0.4 / (HOP / RATE));
  let silent = 0;
  for (let i = 0; i < frames.length; i++) {
    if (frames[i].level < floor) {
      silent++;
      if (silent !== quiet) continue;
      const end = i - quiet;
      const tail = frames.slice(Math.max(0, end - 20), end + 1).filter((f) => f.hz);
      const before = frames.slice(Math.max(0, end - 70), Math.max(0, end - 20)).filter((f) => f.hz);
      if (tail.length < 3 || before.length < 5) continue;
      const change = semitones(
        quantile(
          tail.map((f) => f.hz!),
          0.5,
        ),
        quantile(
          before.map((f) => f.hz!),
          0.5,
        ),
      );
      if (change <= -1) endings.falling++;
      else if (change >= 1) endings.rising++;
      else endings.level++;
    } else {
      silent = 0;
    }
  }
  return {
    pitchRangeSt: Math.round(semitones(quantile(voiced, 0.9), quantile(voiced, 0.1)) * 10) / 10,
    medianHz: Math.round(quantile(voiced, 0.5)),
    endings,
    loudnessRangeDb: Math.round((quantile(speech, 0.9) - quantile(speech, 0.1)) * 10) / 10,
  };
}
