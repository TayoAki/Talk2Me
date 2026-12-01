// One note, as its own screen: actions in the top bar, the note's tabs
// (Notes, Transcript, Study, Ask) under its title, and the recording docked
// at the bottom so any moment can be replayed from any tab.
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Capacitor } from "@capacitor/core";
import {
  ArrowLeft,
  ClipboardCopy,
  Download,
  RefreshCw,
  Share2,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import { core } from "../lib/core";
import { llmReady, loadLlm } from "../lib/llm";
import { forDisplay } from "../lib/markdown";
import { noteFile, processNote, rewriteNote } from "../lib/pipeline";
import { deleteNote, updateNote, type Note } from "../lib/store";
import { PRESETS, date, iconButton, primary, secondary } from "../ui";
import { Ask } from "./Ask";
import { Player } from "./Player";
import { Study } from "./Study";
import { Transcript } from "./Transcript";
import { usePlayer } from "./usePlayer";

type Tab = "notes" | "transcript" | "study" | "ask";
const TABS: [Tab, string][] = [
  ["notes", "Notes"],
  ["transcript", "Transcript"],
  ["study", "Study"],
  ["ask", "Ask"],
];

export function NoteView({ note, onBack }: { note: Note; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>(note.body ? "notes" : "transcript");
  const [rewrite, setRewrite] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [tag, setTag] = useState("");
  const player = usePlayer(note);

  useEffect(() => {
    if (note.body) setTab((t) => (t === "transcript" ? "notes" : t));
  }, [note.body]);

  const flash = (text: string) => {
    setMessage(text);
    setTimeout(() => setMessage(null), 3000);
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash("Copied");
    } catch {
      flash("Couldn't copy");
    }
  };

  const exportFile = async (share: boolean) => {
    const file = await noteFile(note);
    if (Capacitor.isNativePlatform()) {
      // The phone apps have no downloads: the share sheet saves to Files too.
      try {
        const { shareFromApp } = await import("../lib/native");
        await shareFromApp(file, note.title);
      } catch (e) {
        if (!/cancel/i.test((e as Error).message)) flash((e as Error).message);
      }
      return;
    }
    if (share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: note.title });
        return;
      } catch {
        // Cancelled: fall through to a download.
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const runRewrite = async (preset: string) => {
    setBusy(true);
    try {
      setRewrite(await rewriteNote(note, preset));
    } catch (e) {
      flash((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const addTag = async () => {
    const c = await core();
    const clean = c.normalizeTag(tag);
    if (clean && !note.tags.includes(clean))
      await updateNote(note.id, { tags: [...note.tags, clean] });
    setTag("");
  };

  const rewriting = (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
      <button
        className={`${secondary} shrink-0 text-xs`}
        disabled={note.status === "processing"}
        onClick={() => void processNote(note.id)}
      >
        <RefreshCw size={14} /> Write again
      </button>
      {llmReady(loadLlm()) && (note.body || note.transcript) && (
        <>
          <WandSparkles size={14} className="shrink-0 text-ink-3" />
          {PRESETS.map(([id, label]) => (
            <button
              key={id}
              className={`${secondary} shrink-0 text-xs`}
              disabled={busy}
              onClick={() => runRewrite(id)}
            >
              {label}
            </button>
          ))}
        </>
      )}
      {busy && <span className="shrink-0 text-xs text-ink-3">Rewriting…</span>}
    </div>
  );

  return (
    <section className="space-y-4 pb-44">
      <div className="flex items-center justify-between gap-2">
        <button
          className="inline-flex cursor-pointer items-center gap-1 text-sm font-medium"
          onClick={onBack}
        >
          <ArrowLeft size={16} /> All notes
        </button>
        <div className="flex gap-1.5">
          <button
            className={iconButton}
            aria-label="Copy"
            title="Copy"
            onClick={() => copy(note.body || note.transcript)}
          >
            <ClipboardCopy size={16} />
          </button>
          <button
            className={iconButton}
            aria-label="Share as Markdown"
            title="Share as Markdown"
            onClick={() => exportFile(true)}
          >
            <Share2 size={16} />
          </button>
          <button
            className={iconButton}
            aria-label="Download"
            title="Download"
            onClick={() => exportFile(false)}
          >
            <Download size={16} />
          </button>
          <button
            className={`${iconButton} text-error`}
            aria-label="Delete"
            title="Delete"
            onClick={async () => {
              if (confirm("Delete this note and its audio?")) {
                await deleteNote(note.id);
                onBack();
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{note.title || "Untitled note"}</h2>
        <p className="text-xs text-ink-3">{date(note.created_at)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {note.tags.map((t) => (
          <span
            key={t}
            className="inline-flex items-center gap-1 rounded-full border border-line-strong px-2 py-0.5 text-xs"
          >
            {`#${t}`}
            <button
              aria-label={`Remove tag ${t}`}
              className="cursor-pointer text-ink-3"
              onClick={() => void updateNote(note.id, { tags: note.tags.filter((x) => x !== t) })}
            >
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          className="w-28 rounded-md border border-line-strong bg-transparent px-2 py-0.5 text-xs"
          placeholder="Add a tag"
          aria-label="Add a tag"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void addTag()}
        />
      </div>
      {note.status === "processing" && (
        <p className="rounded-md bg-wash px-3 py-2 text-sm">{note.stage}</p>
      )}
      {note.status === "failed" && (
        <p className="rounded-md bg-error-wash px-3 py-2 text-sm text-error">
          Failed: {note.error}
        </p>
      )}
      {note.template === "board_minutes" && note.body && (
        <p className="rounded-md bg-wash px-3 py-2 text-sm">
          Draft minutes: check names, motions and vote counts against the recording before you
          circulate them for approval.
        </p>
      )}
      {note.unverified_numbers.length > 0 && (
        <p className="rounded-md bg-warning-wash px-3 py-2 text-sm text-warning">
          Check these numbers: they couldn't be matched to what was said:{" "}
          {note.unverified_numbers.join(", ")}
        </p>
      )}
      {message && <p className="text-sm text-ink-3">{message}</p>}
      <div className="flex gap-4 border-b border-line">
        {TABS.map(([t, label]) => (
          <button
            key={t}
            className={`-mb-px cursor-pointer border-b-2 pb-2 text-sm ${tab === t ? "border-logo-primary font-medium" : "border-transparent text-ink-3"}`}
            onClick={() => setTab(t)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "notes" && (
        <>
          {rewrite !== null && (
            <div className="space-y-2 rounded-xl border border-logo-primary/40 bg-logo-primary/5 p-3">
              <div className="prose-note">
                <ReactMarkdown>{forDisplay(rewrite)}</ReactMarkdown>
              </div>
              <div className="flex gap-1.5">
                <button
                  className={primary}
                  onClick={async () => {
                    await updateNote(note.id, { body: rewrite });
                    setRewrite(null);
                  }}
                >
                  Replace notes
                </button>
                <button className={secondary} onClick={() => copy(rewrite)}>
                  Copy
                </button>
                <button className={secondary} onClick={() => setRewrite(null)}>
                  Discard
                </button>
              </div>
            </div>
          )}
          {note.body ? (
            <div className="prose-note">
              <ReactMarkdown>{forDisplay(note.body)}</ReactMarkdown>
            </div>
          ) : (
            <p className="text-sm text-ink-3">
              {note.status === "processing"
                ? note.stage
                : "No written notes yet. Set an AI endpoint in Settings, then choose Write again."}
            </p>
          )}
        </>
      )}
      {tab === "transcript" && <Transcript transcript={note.transcript} player={player} />}
      {tab === "study" && <Study note={note} />}
      {tab === "ask" && <Ask note={note} player={player} />}
      <Player player={player} above={tab === "notes" ? rewriting : undefined} />
    </section>
  );
}
