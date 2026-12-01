import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  ArrowLeft,
  ClipboardCopy,
  Download,
  FileUp,
  FolderOpen,
  Mic,
  RefreshCw,
  Settings as SettingsIcon,
  Share2,
  Square,
  Trash2,
  Users,
  WandSparkles,
  X,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { canRecordTabAudio, Recording } from "./lib/audio";
import { core, type NoteTemplate } from "./lib/core";
import { llmReady, loadLlm, saveLlm, type LlmSettings } from "./lib/llm";
import { createNote, importNoteFiles, noteFile, processNote, rewriteNote } from "./lib/pipeline";
import { forDisplay } from "./lib/markdown";
import { LANGUAGES, languageName, loadLanguage, saveLanguage } from "./lib/language";
import { deleteNote, getAudio, listNotes, subscribe, updateNote, type Note } from "./lib/store";

const PRESETS: [string, string][] = [
  ["email", "Follow-up email"],
  ["shorter", "Shorter"],
  ["action_items", "Action items"],
  ["bullets", "Bullet points"],
  ["formal", "Formal"],
  ["social_post", "Social post"],
];

const fmt = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const date = (ms: number) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(ms);

const button =
  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
const primary = `${button} bg-logo-primary text-white hover:opacity-90`;
const secondary = `${button} border border-line-strong text-text hover:bg-wash`;

const useNotes = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  useEffect(() => {
    const load = () => void listNotes().then(setNotes);
    load();
    const off = subscribe(load);
    return () => {
      off();
    };
  }, []);
  return notes;
};

function Meter({ label, level }: { label: string; level: number }) {
  const db = 20 * Math.log10(Math.max(level, 1e-4));
  const pct = Math.min(100, Math.max(0, ((db + 60) / 60) * 100));
  return (
    <div className="flex items-center gap-3">
      <span className="w-14 text-xs text-ink-3">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-logo-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Recorder({ onOpen }: { onOpen: (id: number) => void }) {
  const [recording, setRecording] = useState<Recording | null>(null);
  const [kind, setKind] = useState<"voice" | "meeting">("voice");
  const [template, setTemplate] = useState<NoteTemplate>("standard");
  const [, tick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(timer);
  }, [recording]);

  const start = async (meeting: boolean) => {
    setError(null);
    try {
      setKind(meeting ? "meeting" : "voice");
      setRecording(await Recording.start(meeting));
    } catch (e) {
      setError(`Couldn't start recording: ${(e as Error).message}`);
    }
  };

  const stop = async () => {
    if (!recording) return;
    const done = await recording.stop();
    setRecording(null);
    onOpen(await createNote(kind, template, done, done.durationMs));
  };

  const importFile = async (file: File) => {
    const audio = new Audio(URL.createObjectURL(file));
    const duration = await new Promise<number>((resolve) => {
      audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? audio.duration : 0);
      audio.onerror = () => resolve(0);
    });
    onOpen(await createNote("voice", "standard", { me: file }, duration * 1000));
  };

  if (recording) {
    const levels = recording.levels();
    return (
      <section className="space-y-3 rounded-xl border border-logo-primary/50 bg-logo-primary/5 p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-medium">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            {kind === "meeting" ? "Recording a meeting" : "Recording a voice note"}
          </span>
          <span className="font-mono text-lg tabular-nums">{fmt(recording.elapsedMs())}</span>
        </div>
        {levels.me !== null && <Meter label="You" level={levels.me} />}
        {levels.others !== null && <Meter label="Others" level={levels.others} />}
        {recording.warning && <p className="text-xs text-warning">{recording.warning}</p>}
        <div className="flex gap-2">
          <button className={primary} onClick={stop}>
            <Square size={14} /> Stop and write notes
          </button>
          <button
            className={secondary}
            onClick={() => {
              recording.discard();
              setRecording(null);
            }}
          >
            <X size={14} /> Discard
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          className="rounded-xl border border-line-strong p-4 text-start hover:border-logo-primary hover:bg-logo-primary/5 cursor-pointer"
          onClick={() => start(false)}
        >
          <span className="flex items-center gap-2 font-medium">
            <Mic size={16} className="text-logo-primary" /> Voice note
          </span>
          <span className="mt-1 block text-xs text-ink-3">
            Think out loud and get a clean written note.
          </span>
        </button>
        <button
          className="rounded-xl border border-line-strong p-4 text-start hover:border-logo-primary hover:bg-logo-primary/5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={() => start(true)}
          disabled={!canRecordTabAudio()}
          title={canRecordTabAudio() ? undefined : "Needs Chrome or Edge on a computer"}
        >
          <span className="flex items-center gap-2 font-medium">
            <Users size={16} className="text-logo-primary" /> Meeting notes
          </span>
          <span className="mt-1 block text-xs text-ink-3">
            {canRecordTabAudio()
              ? "Share the meeting's tab with its audio, plus your microphone. No bot joins."
              : "Needs Chrome or Edge on a computer. Here, record the room as a voice note."}
          </span>
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-3">
        <span className="flex items-center gap-2">
          Write meetings up as
          <select
            className="rounded-md border border-line-strong bg-transparent px-2 py-1 text-text"
            value={template}
            onChange={(e) => setTemplate(e.target.value as NoteTemplate)}
          >
            <option value="standard">Notes</option>
            <option value="board_minutes">Board minutes</option>
          </select>
        </span>
        <button className={`${secondary} text-xs`} onClick={() => fileInput.current?.click()}>
          <FileUp size={14} /> Import a recording
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="audio/*,video/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importFile(file);
            e.target.value = "";
          }}
        />
      </div>
      <p className="text-xs text-ink-3">
        Tell everyone you're recording. Some places require everyone's consent.
      </p>
      {error && <p className="text-sm text-error">{error}</p>}
    </section>
  );
}

interface FolderEntry {
  kind: "file" | "directory";
  name: string;
}
interface FileEntry extends FolderEntry {
  getFile(): Promise<File>;
}
type FolderPicker = () => Promise<{ values(): AsyncIterable<FolderEntry> }>;

/**
 * Opens notes from the folder the desktop app syncs: the whole folder where
 * the browser allows it (Chrome and Edge on a computer), else picked files,
 * which on a phone can come from iCloud Drive, Dropbox, Google Drive or OneDrive.
 */
function OpenNotes() {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const take = async (files: File[]) => {
    try {
      const { added, updated } = await importNoteFiles(files);
      setMessage(
        added + updated === 0
          ? "No new notes or changes in those files."
          : `${added} ${added === 1 ? "note" : "notes"} added, ${updated} updated.`,
      );
    } catch (e) {
      setMessage(`Couldn't open them: ${(e as Error).message}`);
    }
  };
  const open = async () => {
    const browser = window as Window & { showDirectoryPicker?: FolderPicker };
    if (!browser.showDirectoryPicker) {
      input.current?.click();
      return;
    }
    try {
      const folder = await browser.showDirectoryPicker();
      const files: File[] = [];
      for await (const entry of folder.values()) {
        if (entry.kind === "file" && /\.md$/i.test(entry.name)) {
          files.push(await (entry as FileEntry).getFile());
        }
      }
      await take(files);
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setMessage(`Couldn't open it: ${(e as Error).message}`);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
      <button className={`${secondary} text-xs`} onClick={() => void open()}>
        <FolderOpen size={14} /> Open notes from the desktop app
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept=".md,.markdown,text/markdown"
        hidden
        aria-label="Note files"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) void take(files);
        }}
      />
      {message && <span role="status">{message}</span>}
    </div>
  );
}

/** The first line of the note's text, without headings or list markers. */
const preview = (markdown: string) =>
  markdown
    .split("\n")
    .filter((line) => !/^\s*#/.test(line))
    .map((line) => line.replace(/^\s*([-*]|\d+\.)\s+(\[[ xX]\]\s+)?/, "").replace(/\*\*/g, ""))
    .find((line) => line.trim().length > 0) ?? "";

function NoteList({ notes, onOpen }: { notes: Note[]; onOpen: (id: number) => void }) {
  const [search, setSearch] = useState("");
  const shown = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return notes.filter((n) => {
      const hay = `${n.title} ${n.body} ${n.transcript} ${n.tags.join(" ")}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [notes, search]);
  return (
    <section className="space-y-3">
      <OpenNotes />
      <input
        className="w-full rounded-md border border-line-strong bg-transparent px-3 py-2 text-sm"
        placeholder="Search notes"
        aria-label="Search notes"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-3">
          {notes.length ? "No notes match." : "No notes yet. Record a voice note to get started."}
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {shown.map((n) => (
            <li key={n.id}>
              <button
                className="w-full px-3 py-2.5 text-start hover:bg-wash cursor-pointer"
                onClick={() => onOpen(n.id)}
              >
                <span className="flex items-center gap-2">
                  {n.kind === "meeting" ? (
                    <Users size={14} className="text-ink-3" />
                  ) : (
                    <Mic size={14} className="text-ink-3" />
                  )}
                  <span className="flex-1 truncate text-sm font-medium">
                    {n.title || "Untitled note"}
                  </span>
                  <span className="text-xs text-ink-3">{date(n.created_at)}</span>
                </span>
                <span className="mt-0.5 block truncate ps-6 text-xs text-ink-3">
                  {n.status === "processing"
                    ? n.stage
                    : n.status === "failed"
                      ? `Failed: ${n.error}`
                      : preview(n.body || n.transcript)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type AudioUrl = { speaker: "me" | "others"; url: string };

function NoteView({ note, onBack }: { note: Note; onBack: () => void }) {
  const [tab, setTab] = useState<"notes" | "transcript">(note.body ? "notes" : "transcript");
  const [rewrite, setRewrite] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [tag, setTag] = useState("");
  const [audioUrls, setAudioUrls] = useState<AudioUrl[]>([]);

  useEffect(() => {
    if (note.body) setTab("notes");
  }, [note.body]);

  useEffect(() => {
    let urls: AudioUrl[] = [];
    void Promise.all(
      note.audio.map(async (speaker) => {
        const blob = await getAudio(note.id, speaker);
        return blob ? { speaker, url: URL.createObjectURL(blob) } : null;
      }),
    ).then((found) => {
      urls = found.filter((f): f is AudioUrl => f !== null);
      setAudioUrls(urls);
    });
    return () => urls.forEach((u) => URL.revokeObjectURL(u.url));
  }, [note.id, note.audio]);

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
        const { shareFromApp } = await import("./lib/native");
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

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <button className={secondary} onClick={onBack}>
          <ArrowLeft size={14} /> All notes
        </button>
        <span className="text-xs text-ink-3">{date(note.created_at)}</span>
      </div>
      <h2 className="text-lg font-semibold">{note.title || "Untitled note"}</h2>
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
      <div className="flex flex-wrap gap-1.5">
        <button className={secondary} onClick={() => copy(note.body || note.transcript)}>
          <ClipboardCopy size={14} /> Copy
        </button>
        <button className={secondary} onClick={() => exportFile(true)}>
          <Share2 size={14} /> Share as Markdown
        </button>
        <button className={secondary} onClick={() => exportFile(false)}>
          <Download size={14} /> Download
        </button>
        <button
          className={secondary}
          disabled={note.status === "processing"}
          onClick={() => void processNote(note.id)}
        >
          <RefreshCw size={14} /> Write again
        </button>
        <button
          className={`${secondary} text-error`}
          onClick={async () => {
            if (confirm("Delete this note and its audio?")) {
              await deleteNote(note.id);
              onBack();
            }
          }}
        >
          <Trash2 size={14} /> Delete
        </button>
      </div>
      {llmReady(loadLlm()) && (note.body || note.transcript) && (
        <div className="flex flex-wrap items-center gap-1.5">
          <WandSparkles size={14} className="text-ink-3" />
          {PRESETS.map(([id, label]) => (
            <button
              key={id}
              className={`${secondary} text-xs`}
              disabled={busy}
              onClick={() => runRewrite(id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {busy && <p className="text-sm text-ink-3">Rewriting…</p>}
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
      {message && <p className="text-sm text-ink-3">{message}</p>}
      <div className="flex gap-4 border-b border-line">
        {(["notes", "transcript"] as const).map((t) => (
          <button
            key={t}
            className={`-mb-px border-b-2 pb-2 text-sm cursor-pointer ${tab === t ? "border-logo-primary font-medium" : "border-transparent text-ink-3"}`}
            onClick={() => setTab(t)}
          >
            {t === "notes" ? "Notes" : "Transcript"}
          </button>
        ))}
      </div>
      {tab === "notes" ? (
        note.body ? (
          <div className="prose-note">
            <ReactMarkdown>{forDisplay(note.body)}</ReactMarkdown>
          </div>
        ) : (
          <p className="text-sm text-ink-3">
            {note.status === "processing"
              ? note.stage
              : "No written notes yet. Set an AI endpoint in Settings, then choose Write again."}
          </p>
        )
      ) : (
        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
          {note.transcript || "No transcript yet."}
        </pre>
      )}
      {audioUrls.map((a) => (
        <div key={a.speaker} className="space-y-1">
          <p className="text-xs text-ink-3">
            {a.speaker === "me" ? "Your microphone" : "Meeting audio"}
          </p>
          <audio controls src={a.url} className="w-full" />
        </div>
      ))}
    </section>
  );
}

/** Fetches the speech model ahead of time, so recordings transcribe offline. */
function OfflineModel() {
  const [state, setState] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    setState("Starting…");
    try {
      const { preload } = await import("./lib/transcribe");
      await preload((loaded, total) => {
        if (total > 0) setState(`Downloading… ${Math.round((loaded / total) * 100)}%`);
      });
      setState("Ready. Recordings will transcribe without a connection.");
    } catch (e) {
      setState(`Couldn't download it: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-1 text-sm">
      <button className={secondary} disabled={busy} onClick={() => void download()}>
        <Download size={14} /> Download the speech model for offline use
      </button>
      <p className="text-xs text-ink-3">
        {state ?? "About 80 MB, once. Otherwise it downloads with your first recording."}
      </p>
    </div>
  );
}

function Settings({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState<LlmSettings>(loadLlm());
  const [language, setLanguage] = useState(loadLanguage);
  const languages = useMemo(
    () =>
      LANGUAGES.map((code) => ({ code, name: languageName(code) })).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    [],
  );
  const field = (key: keyof LlmSettings, label: string, placeholder: string, type = "text") => (
    <label className="block space-y-1 text-sm">
      <span>{label}</span>
      <input
        type={type}
        className="w-full rounded-md border border-line-strong bg-transparent px-3 py-2"
        placeholder={placeholder}
        value={s[key]}
        onChange={(e) => setS({ ...s, [key]: e.target.value })}
      />
    </label>
  );
  return (
    <section className="space-y-4 rounded-xl border border-line p-4">
      <h2 className="font-semibold">Settings</h2>
      <p className="text-sm text-ink-3">
        Speech is transcribed on this device. To have notes written, add an OpenAI-compatible AI
        endpoint: OpenAI, OpenRouter, Groq, or your own Ollama or llama.cpp server. Only the
        transcript's text is sent, and only there. Your key stays in this browser.
      </p>
      <label className="block space-y-1 text-sm">
        <span>Spoken language</span>
        <select
          className="w-full rounded-md border border-line-strong bg-transparent px-3 py-2"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      {field("baseUrl", "Endpoint", "https://api.openai.com/v1")}
      {field("model", "Model", "gpt-4o-mini")}
      {field("apiKey", "API key (if the endpoint needs one)", "sk-…", "password")}
      <div className="flex gap-2">
        <button
          className={primary}
          onClick={() => {
            saveLlm(s);
            saveLanguage(language);
            onClose();
          }}
        >
          Save
        </button>
        <button className={secondary} onClick={onClose}>
          Cancel
        </button>
      </div>
      <OfflineModel />
      <p className="text-xs text-ink-3">
        Notes stay in this browser. Use Share or Download to save one as Markdown: saved into the
        folder the Marshmemos desktop app syncs, it becomes a note in the desktop app too.
      </p>
      <a
        className="block text-xs text-ink-3 underline"
        href={`${import.meta.env.BASE_URL}THIRD_PARTY_NOTICES.txt`}
        target="_blank"
        rel="noreferrer"
      >
        Third-party notices
      </a>
    </section>
  );
}

export default function App() {
  const notes = useNotes();
  const [openId, setOpenId] = useState<number | null>(null);
  const [settings, setSettings] = useState(false);
  const open = openId === null ? null : (notes.find((n) => n.id === openId) ?? null);
  const onOpen = useCallback((id: number) => {
    setSettings(false);
    setOpenId(id);
  }, []);

  return (
    <main className="safe-page mx-auto max-w-2xl space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="bg-gradient-to-r from-logo-primary to-brand-violet bg-clip-text text-2xl font-bold text-transparent">
          Marshmemos
        </h1>
        <button className={secondary} onClick={() => setSettings((v) => !v)} aria-label="Settings">
          <SettingsIcon size={14} /> Settings
        </button>
      </header>
      {settings && <Settings onClose={() => setSettings(false)} />}
      <Recorder onOpen={onOpen} />
      {open ? (
        <NoteView note={open} onBack={() => setOpenId(null)} />
      ) : (
        <NoteList notes={notes} onOpen={onOpen} />
      )}
    </main>
  );
}
