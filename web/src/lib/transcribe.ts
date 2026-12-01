// Speech to text in the browser with Whisper (transformers.js): the audio
// never leaves the device. The model downloads once (about 80 MB) and is
// cached for offline use.
import {
  env,
  pipeline,
  Tensor,
  type AutomaticSpeechRecognitionPipeline,
} from "@huggingface/transformers";
import { core } from "./core";
import { AUTO, loadLanguage } from "./language";
// onnxruntime-web doesn't export its dist folder, so import the file by path.
import ortWasm from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm?url";

export const MODEL = "onnx-community/whisper-base";

// Run the speech engine from this site's own copy, not a CDN, so it works
// offline and no third party sees the request.
const wasm = env.backends.onnx.wasm;
if (wasm) wasm.wasmPaths = { wasm: ortWasm };

export interface Chunk {
  text: string;
  start_ms: number;
  end_ms: number;
}

// Tests serve the model files locally: ?models=/models/
const localModels = new URLSearchParams(location.search).get("models");
if (localModels) {
  env.localModelPath = localModels;
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
}

let asr: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

export type LoadProgress = (loaded: number, total: number) => void;

const load = (onProgress?: LoadProgress) => {
  asr ??= (async () => {
    const bytes = new Map<string, { loaded: number; total: number }>();
    // transformers.js's overloads are too complex for TypeScript to resolve.
    const asrPipeline = pipeline as unknown as (
      task: "automatic-speech-recognition",
      model: string,
      options: Record<string, unknown>,
    ) => Promise<AutomaticSpeechRecognitionPipeline>;
    return asrPipeline("automatic-speech-recognition", MODEL, {
      device: "wasm",
      dtype: "q8",
      progress_callback: (p: {
        status: string;
        file?: string;
        loaded?: number;
        total?: number;
      }) => {
        if (p.status === "progress" && p.file) {
          bytes.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 });
          let loaded = 0;
          let total = 0;
          for (const b of bytes.values()) {
            loaded += b.loaded;
            total += b.total;
          }
          onProgress?.(loaded, total);
        }
      },
    });
  })();
  asr.catch(() => {
    asr = null;
  });
  return asr;
};

/**
 * The language Whisper hears in up to 30 seconds of speech: of its language
 * tokens, the one it rates likeliest straight after the start token, as it
 * does before transcribing. transformers.js doesn't do this itself; it
 * assumes English when no language is given.
 */
async function detectLanguage(asr: AutomaticSpeechRecognitionPipeline, audio: Float32Array) {
  const config = asr.model.generation_config as unknown as {
    decoder_start_token_id: number;
    lang_to_id: Record<string, number>;
  };
  const { input_features } = await asr.processor(audio);
  const start = new Tensor(
    "int64",
    BigInt64Array.from([BigInt(config.decoder_start_token_id)]),
    [1, 1],
  );
  const { logits } = (await asr.model({ input_features, decoder_input_ids: start })) as {
    logits: Tensor;
  };
  const scores = logits.data as Float32Array;
  let best = "en";
  let bestScore = -Infinity;
  for (const [token, id] of Object.entries(config.lang_to_id)) {
    if (scores[id] > bestScore) {
      bestScore = scores[id];
      best = token.slice(2, -2); // "<|de|>" is German
    }
  }
  return best;
}

/** Loads the model ahead of time, reporting download progress. */
export const preload = (onProgress?: LoadProgress) => load(onProgress).then(() => undefined);

/**
 * Transcribes 16 kHz mono audio into timed chunks. Only the stretches with
 * speech go to the model (found by the same code as the desktop app's), so
 * silence can't turn into invented words and each chunk keeps its real time.
 */
export async function transcribe(
  samples: Float32Array,
  progress: { onDownload?: LoadProgress; onProgress?: (fraction: number) => void } = {},
): Promise<Chunk[]> {
  const windows = (await core()).speechWindows(samples);
  if (windows.length === 0) return [];
  const model = await load(progress.onDownload);
  let language = loadLanguage();
  if (language === AUTO) {
    // Told from the longest of the first few stretches of speech.
    const [start, end] = windows.slice(0, 5).reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
    language = await detectLanguage(model, samples.subarray(start, end));
    console.info(`Marshmemos heard ${language}`);
  }
  const total = windows.reduce((sum, [start, end]) => sum + end - start, 0);
  let done = 0;
  const chunks: Chunk[] = [];
  for (const [start, end] of windows) {
    progress.onProgress?.(done / total);
    // Each window is under 30 seconds: one pass of the model.
    const output = await model(samples.subarray(start, end), {
      language,
      task: "transcribe",
      return_timestamps: true,
    });
    const result = (Array.isArray(output) ? output[0] : output) as {
      text?: string;
      chunks?: { text: string; timestamp: [number, number | null] }[];
    };
    const offsetMs = (start / 16_000) * 1000;
    const windowMs = ((end - start) / 16_000) * 1000;
    const timed = result.chunks?.length
      ? result.chunks.map((c) => ({
          text: c.text,
          from: c.timestamp[0] * 1000,
          to: c.timestamp[1] === null ? windowMs : c.timestamp[1] * 1000,
        }))
      : [{ text: result.text ?? "", from: 0, to: windowMs }];
    for (const t of timed) {
      const text = t.text.trim();
      if (!text) continue;
      chunks.push({
        text,
        start_ms: Math.round(offsetMs + Math.min(t.from, windowMs)),
        end_ms: Math.round(offsetMs + Math.min(Math.max(t.to, t.from), windowMs)),
      });
    }
    done += end - start;
  }
  progress.onProgress?.(1);
  return chunks;
}
