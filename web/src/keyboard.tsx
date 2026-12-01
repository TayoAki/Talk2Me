// The Android voice keyboard's face (android/.../DictationKeyboard.java shows
// this page): tap to talk, tap again, and what was said is transcribed on the
// phone with the app's own speech model and typed where the cursor is, in any
// app. It shares the app's storage, so the model the app downloaded and the
// language setting apply here too.
import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Delete, Globe, Mic, Square } from "lucide-react";
import { decodeTo16k, Recording } from "./lib/audio";
import { fmt } from "./ui";
import "./styles.css";

interface KeyboardBridge {
  commit(text: string): void;
  deleteBack(): void;
  nextKeyboard(): void;
  openApp(): void;
}

declare global {
  interface Window {
    MarshmemosKeyboard?: KeyboardBridge;
    /** Tests: transcribe and type the recording at `url`, as if it were spoken. */
    dictateUrl?: (url: string) => Promise<void>;
  }
}

const bridge = () => window.MarshmemosKeyboard;

/** What was said, as one line of text: Whisper's chunks, without its sound labels. */
async function textOf(blob: Blob): Promise<string> {
  const { transcribe } = await import("./lib/transcribe");
  const chunks = await transcribe(await decodeTo16k(blob));
  return chunks
    .map((c) => c.text.trim())
    .filter((t) => t && !/^[[(].*[\])]$/.test(t))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

type State =
  | { kind: "idle"; said?: string }
  | { kind: "listening" }
  | { kind: "writing" }
  | { kind: "error"; message: string };

let setStateOutside: ((s: State) => void) | null = null;

async function typeOut(blob: Blob, setState: (s: State) => void) {
  setState({ kind: "writing" });
  try {
    const text = await textOf(blob);
    if (text) bridge()?.commit(text);
    console.info(`Marshmemos keyboard typed: ${text}`);
    setState({ kind: "idle", said: text || undefined });
  } catch (e) {
    setState({ kind: "error", message: `Couldn't transcribe it: ${(e as Error).message}` });
  }
}

window.dictateUrl = async (url: string) => {
  const blob = await (await fetch(url)).blob();
  if (setStateOutside) await typeOut(blob, setStateOutside);
};

function Keyboard() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const recording = useRef<Recording | null>(null);
  const [, tick] = useState(0);
  setStateOutside = setState;

  useEffect(() => {
    if (state.kind !== "listening") return;
    const timer = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(timer);
  }, [state.kind]);

  const talk = async () => {
    if (state.kind === "writing") return;
    if (recording.current) {
      const done = await recording.current.stop();
      recording.current = null;
      if (done.me) await typeOut(done.me, setState);
      else setState({ kind: "idle" });
      return;
    }
    try {
      recording.current = await Recording.start(false);
      setState({ kind: "listening" });
    } catch {
      setState({
        kind: "error",
        message: "Marshmemos can't use the microphone yet. Open the app once and allow it.",
      });
    }
  };

  const status =
    state.kind === "listening"
      ? `Listening… ${fmt(recording.current?.elapsedMs() ?? 0)}`
      : state.kind === "writing"
        ? "Writing it out…"
        : state.kind === "error"
          ? state.message
          : state.said
            ? `Typed: ${state.said}`
            : "Tap to talk";
  const side =
    "flex h-12 w-12 items-center justify-center rounded-full text-ink-2 hover:bg-wash cursor-pointer";

  return (
    <main className="flex h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-text">
      <p
        className={`max-w-full truncate text-xs ${state.kind === "error" ? "text-error" : "text-ink-3"}`}
        role="status"
      >
        {status}
      </p>
      <div className="flex w-full items-center justify-between">
        <button
          className={side}
          aria-label="Next keyboard"
          onClick={() => bridge()?.nextKeyboard()}
        >
          <Globe size={22} />
        </button>
        <button
          className={`flex h-16 w-16 items-center justify-center rounded-full text-white cursor-pointer disabled:opacity-50 ${
            state.kind === "listening" ? "bg-error" : "bg-logo-primary"
          }`}
          aria-label={state.kind === "listening" ? "Stop and type it" : "Talk"}
          disabled={state.kind === "writing"}
          onClick={() => void talk()}
        >
          {state.kind === "listening" ? <Square size={24} /> : <Mic size={26} />}
        </button>
        <button className={side} aria-label="Delete" onClick={() => bridge()?.deleteBack()}>
          <Delete size={22} />
        </button>
      </div>
      {state.kind === "error" && (
        <button className="text-xs text-logo-primary underline" onClick={() => bridge()?.openApp()}>
          Open Marshmemos
        </button>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Keyboard />
  </StrictMode>,
);
