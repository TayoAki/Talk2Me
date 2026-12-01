// Questions about the note, answered from its recording. Times in an answer
// play the recording from there.
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { ArrowUp } from "lucide-react";
import { llmReady, loadLlm } from "../lib/llm";
import type { Note } from "../lib/store";
import { askNote } from "../lib/study";
import { iconButton, primary, secondary } from "../ui";
import { forDisplay } from "../lib/markdown";
import type { Player } from "./usePlayer";

const SUGGESTIONS = [
  "Summarize this in three points",
  "What was decided?",
  "What do I need to do next?",
  "Explain it like I'm five",
];

/** "[12:05]" in an answer becomes a link the player can follow. */
const linkTimes = (answer: string) =>
  answer.replace(
    /\[(\d{1,2}):(\d{2})\]/g,
    (_, m, s) => `[${m}:${s}](#t=${Number(m) * 60 + Number(s)})`,
  );

export function Ask({ note, player }: { note: Note; player: Player }) {
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!note.transcript.trim()) {
    return <p className="text-sm text-ink-3">Questions are answered from the transcript.</p>;
  }
  if (!llmReady(loadLlm())) {
    return (
      <p className="text-sm text-ink-3">
        Set an AI endpoint in Settings to ask questions about this note.
      </p>
    );
  }

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || asking) return;
    setAsking(q);
    setError(null);
    setQuestion("");
    try {
      await askNote(note.id, q);
    } catch (e) {
      setError(`Couldn't answer: ${(e as Error).message}`);
      setQuestion(q);
    } finally {
      setAsking(null);
    }
  };

  const chat = note.chat ?? [];
  return (
    <div className="space-y-4">
      {chat.length === 0 && !asking && (
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button key={s} className={`${secondary} text-xs`} onClick={() => void ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <ol className="space-y-4">
        {chat.map((turn, i) => (
          <li key={i} className="space-y-2">
            <p className="ms-auto w-fit max-w-[85%] rounded-xl bg-wash px-3 py-2 text-sm">
              {turn.question}
            </p>
            <div className="prose-note" data-answer>
              <ReactMarkdown
                components={{
                  a: ({ href, children }) => {
                    const at = href?.startsWith("#t=") ? Number(href.slice(3)) : NaN;
                    return Number.isFinite(at) ? (
                      <button
                        className="cursor-pointer tabular-nums text-logo-primary"
                        onClick={() => player.seek(at * 1000)}
                      >
                        {children}
                      </button>
                    ) : (
                      <span>{children}</span>
                    );
                  },
                }}
              >
                {forDisplay(linkTimes(turn.answer))}
              </ReactMarkdown>
            </div>
          </li>
        ))}
        {asking && (
          <li className="space-y-2">
            <p className="ms-auto w-fit max-w-[85%] rounded-xl bg-wash px-3 py-2 text-sm">
              {asking}
            </p>
            <p className="text-sm text-ink-3">Answering…</p>
          </li>
        )}
      </ol>
      {error && <p className="text-sm text-error">{error}</p>}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
      >
        <input
          className="flex-1 rounded-md border border-line-strong bg-transparent px-3 py-2 text-sm"
          placeholder="Ask about this note"
          aria-label="Ask about this note"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          type="submit"
          className={question.trim() ? `${primary} px-2` : iconButton}
          aria-label="Ask"
          disabled={!question.trim() || asking !== null}
        >
          <ArrowUp size={16} />
        </button>
      </form>
    </div>
  );
}
