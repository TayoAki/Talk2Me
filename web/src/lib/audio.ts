// Recording in the browser: the microphone for voice notes, and for meetings
// the microphone plus the audio of a shared tab or screen (Chrome and Edge on a
// computer), so nothing joins the call.

export const SAMPLE_RATE = 16_000;

interface UserAgentData {
  mobile: boolean;
  brands: { brand: string }[];
}

/**
 * Whether this browser can record a meeting tab's audio: Chrome, Edge and
 * other Chromium browsers on a computer. Firefox and Safari share a tab's
 * picture but not its sound, and phones can't share tabs at all.
 */
/** Running as the Chrome and Edge extension's app page. */
export const inExtension = () => location.protocol === "chrome-extension:";

export const canRecordTabAudio = () => {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) return false;
  const ua = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
  return !!ua && !ua.mobile && ua.brands.some((b) => b.brand === "Chromium");
};

const pickMime = () =>
  ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(
    (type) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type),
  ) ?? "";

class Track {
  readonly recorder: MediaRecorder;
  readonly chunks: Blob[] = [];
  readonly analyser: AnalyserNode;
  private readonly buffer: Float32Array;

  constructor(
    readonly stream: MediaStream,
    context: AudioContext,
  ) {
    const mimeType = pickMime();
    this.recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(this.analyser);
    this.buffer = new Float32Array(this.analyser.fftSize);
  }

  level() {
    this.analyser.getFloatTimeDomainData(this.buffer);
    let sum = 0;
    for (const v of this.buffer) sum += v * v;
    return Math.sqrt(sum / this.buffer.length);
  }

  stop(): Promise<Blob> {
    return new Promise((resolve) => {
      this.recorder.onstop = () =>
        resolve(new Blob(this.chunks, { type: this.recorder.mimeType || "audio/webm" }));
      if (this.recorder.state === "inactive") {
        resolve(new Blob(this.chunks, { type: this.recorder.mimeType || "audio/webm" }));
      } else {
        this.recorder.stop();
      }
      this.stream.getTracks().forEach((t) => t.stop());
    });
  }
}

export interface Recorded {
  me?: Blob;
  others?: Blob;
  durationMs: number;
}

/** A recording in progress: the microphone, and for a meeting the shared tab. */
export class Recording {
  private readonly started = performance.now();
  /** Time spent paused so far, and when the current pause began. */
  private pausedMs = 0;
  private pausedAt: number | null = null;

  private constructor(
    private readonly context: AudioContext,
    readonly mic: Track | null,
    readonly tab: Track | null,
    readonly warning: string | null,
  ) {
    mic?.recorder.start(1000);
    tab?.recorder.start(1000);
  }

  /**
   * Starts recording the microphone, and for a meeting the tab's sound: the
   * one picked in the browser's share dialog, or, in the Chrome and Edge
   * extension, the tab it was started on (`tabStreamId`, from
   * chrome.tabCapture), with no dialog.
   */
  static async start(meeting: boolean, tabStreamId?: string): Promise<Recording> {
    let tabStream: MediaStream | null = null;
    let warning: string | null = null;
    if (meeting && tabStreamId) {
      tabStream = await navigator.mediaDevices.getUserMedia({
        audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: tabStreamId } },
        video: false,
      } as unknown as MediaStreamConstraints);
    } else if (meeting) {
      // The browser asks what to share, offering tabs first; "Share tab audio"
      // must be on. Chrome on Windows can also share the whole screen's sound,
      // which covers meeting apps outside the browser.
      const shared = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser" },
        audio: true,
        systemAudio: "include",
        selfBrowserSurface: "exclude",
      } as DisplayMediaStreamOptions);
      shared.getVideoTracks().forEach((t) => t.stop());
      if (shared.getAudioTracks().length > 0) {
        tabStream = new MediaStream(shared.getAudioTracks());
      } else {
        warning = "no tab audio was shared, so only your microphone is recorded";
      }
    }
    let micStream: MediaStream | null = null;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (e) {
      if (!tabStream) throw e;
      warning = `the microphone isn't available (${(e as Error).message})`;
    }
    const context = new AudioContext();
    // Started from the app icon's shortcut, there's been no tap yet, and a
    // browser holds a new audio context until there is.
    void context.resume().catch(() => {});
    // A tab captured by the extension goes quiet for the person in it; play
    // it on, so they still hear the meeting.
    if (tabStream && tabStreamId) {
      context.createMediaStreamSource(tabStream).connect(context.destination);
    }
    return new Recording(
      context,
      micStream ? new Track(micStream, context) : null,
      tabStream ? new Track(tabStream, context) : null,
      warning,
    );
  }

  /** How long it has recorded, leaving out pauses. */
  elapsedMs() {
    const now = this.pausedAt ?? performance.now();
    return now - this.started - this.pausedMs;
  }

  get paused() {
    return this.pausedAt !== null;
  }

  /** Stops taking sound in, keeping what's recorded, until `resume`. */
  pause() {
    if (this.pausedAt !== null) return;
    this.pausedAt = performance.now();
    for (const track of [this.mic, this.tab]) {
      if (track?.recorder.state === "recording") track.recorder.pause();
    }
  }

  resume() {
    if (this.pausedAt === null) return;
    this.pausedMs += performance.now() - this.pausedAt;
    this.pausedAt = null;
    for (const track of [this.mic, this.tab]) {
      if (track?.recorder.state === "paused") track.recorder.resume();
    }
  }

  levels() {
    return { me: this.mic?.level() ?? null, others: this.tab?.level() ?? null };
  }

  async stop(): Promise<Recorded> {
    const durationMs = this.elapsedMs();
    const [me, others] = await Promise.all([this.mic?.stop(), this.tab?.stop()]);
    void this.context.close();
    return { me, others, durationMs };
  }

  /** Stops everything and throws the recording away. */
  discard() {
    void this.mic?.stop();
    void this.tab?.stop();
    void this.context.close();
  }
}

/** Decodes any audio the browser can play into 16 kHz mono samples. */
export async function decodeTo16k(blob: Blob): Promise<Float32Array> {
  const bytes = await blob.arrayBuffer();
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(bytes);
    const frames = Math.ceil(decoded.duration * SAMPLE_RATE);
    if (frames === 0) return new Float32Array();
    const offline = new OfflineAudioContext(1, frames, SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0);
  } finally {
    void context.close();
  }
}
