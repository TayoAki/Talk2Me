// A recording played back three ways: normally, listening only (the picture
// hidden) or with the sound off.
import { useEffect, useRef, useState } from "react";
import { Ear, VolumeX, Play } from "lucide-react";
import type { PlayMode } from "./types";

const MODE_LABEL: Record<PlayMode, string> = {
  normal: "Normal",
  audio_only: "Listening only",
  muted: "Sound off",
};

export function ModeSwitch({
  modes,
  mode,
  onChange,
}: {
  modes: PlayMode[];
  mode: PlayMode;
  onChange: (m: PlayMode) => void;
}) {
  if (modes.length < 2) return null;
  return (
    <div
      className="flex flex-wrap rounded-md border border-line-strong p-0.5 text-sm"
      role="tablist"
    >
      {modes.map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          onClick={() => onChange(m)}
          className={`flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 ${mode === m ? "bg-logo-primary/15 font-medium text-text" : "text-ink-3 hover:text-text"}`}
        >
          {m === "audio_only" ? (
            <Ear size={13} />
          ) : m === "muted" ? (
            <VolumeX size={13} />
          ) : (
            <Play size={13} />
          )}
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  );
}

export function Player({
  blob,
  mode = "normal",
  label,
  seekTo,
}: {
  blob: Blob | undefined;
  mode?: PlayMode;
  label?: string;
  /** Jump here (ms) when it changes. */
  seekTo?: number;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  useEffect(() => {
    if (ref.current && seekTo !== undefined) {
      ref.current.currentTime = seekTo / 1000;
      void ref.current.play().catch(() => undefined);
    }
  }, [seekTo]);
  // A recording with no picture plays as listening only.
  const listening = mode === "audio_only" || !!blob?.type.startsWith("audio/");
  return (
    <figure className="space-y-1">
      <div className="relative aspect-video overflow-hidden rounded-lg bg-black" data-player={mode}>
        {url && (
          <video
            ref={ref}
            src={url}
            controls
            playsInline
            muted={mode === "muted"}
            className={`h-full w-full object-contain ${listening ? "opacity-0" : ""}`}
          />
        )}
        {listening && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-sm text-white/80">
            <Ear size={16} /> Listening only
          </div>
        )}
      </div>
      {label && <figcaption className="text-xs text-ink-3">{label}</figcaption>}
    </figure>
  );
}
