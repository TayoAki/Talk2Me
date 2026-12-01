// The transcript. A meeting's "[mm:ss] You:" lines become rows whose time
// plays the recording from there, on that speaker's track; the line playing
// now is marked.
import { fmt } from "../ui";
import type { Player, Track } from "./usePlayer";

export interface Line {
  ms: number;
  speaker: string;
  text: string;
}

const LINE = /^\[(\d+):(\d{2})\]\s*([^:]+):\s*(.*)$/;

export const parseTranscript = (transcript: string): Line[] | null => {
  const lines = transcript.split("\n").filter((l) => l.trim());
  const parsed = lines.map((l) => LINE.exec(l.trim()));
  if (parsed.length === 0 || parsed.some((m) => !m)) return null;
  return parsed.map((m) => ({
    ms: (Number(m![1]) * 60 + Number(m![2])) * 1000,
    speaker: m![3].trim(),
    text: m![4],
  }));
};

export const trackOf = (speaker: string): Track => (speaker === "You" ? "me" : "others");

export function Transcript({ transcript, player }: { transcript: string; player: Player }) {
  if (!transcript.trim()) return <p className="text-sm text-ink-3">No transcript yet.</p>;
  const lines = parseTranscript(transcript);
  if (!lines) {
    return (
      <div data-transcript className="space-y-3 text-sm leading-relaxed">
        {transcript.split(/\n\s*\n/).map((p, i) => (
          <p key={i} className="whitespace-pre-wrap">
            {p}
          </p>
        ))}
      </div>
    );
  }
  const playingAt = player.playing || player.timeMs > 0 ? player.timeMs : -1;
  let now = -1;
  lines.forEach((l, i) => {
    if (l.ms <= playingAt) now = i;
  });
  return (
    <ol data-transcript className="space-y-1 text-sm leading-relaxed">
      {lines.map((line, i) => (
        <li
          key={i}
          className={`flex gap-3 rounded-md px-2 py-1 -mx-2 ${i === now ? "bg-wash" : ""}`}
        >
          <button
            className="shrink-0 cursor-pointer tabular-nums text-xs leading-6 text-ink-3 hover:text-logo-primary"
            aria-label={`Play from ${fmt(line.ms)}`}
            disabled={player.tracks.length === 0}
            onClick={() => player.seek(line.ms, trackOf(line.speaker))}
          >
            {fmt(line.ms)}
          </button>
          <span>
            <span className="font-medium">{line.speaker}:</span> {line.text}
          </span>
        </li>
      ))}
    </ol>
  );
}
