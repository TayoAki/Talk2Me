import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileUp,
  FolderOpen,
  Loader2,
  Mic,
  Pause,
  Play,
  Settings as SettingsIcon,
  Square,
  Users,
  X,
} from "lucide-react";
import { canRecordTabAudio, Recording } from "./lib/audio";
import type { NoteTemplate } from "./lib/core";
import { loadLlm, saveLlm, type LlmSettings } from "./lib/llm";
import { createNote, importNoteFiles } from "./lib/pipeline";
import { textOf } from "./lib/dictate";
import { handToKeyboard, onQuickAction } from "./lib/quick";
import { AUTO, LANGUAGES, languageName, loadLanguage, saveLanguage } from "./lib/language";
import { listNotes, subscribe, type Note } from "./lib/store";
import { NoteView } from "./note/NoteView";
import { Practice } from "./practice";
import { webHost } from "./practice/webHost";
import { dayGroup, fmt, primary, secondary, whenInGroup } from "./ui";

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

/** How many level readings a waveform shows: the last 8 seconds. */
const WAVE_BARS = 40;

/** The last few seconds of a track's level, as bars, so you can see it hearing you. */
function Waveform({ label, levels, paused }: { label: string; levels: number[]; paused: boolean }) {
  const heights = [...Array(Math.max(0, WAVE_BARS - levels.length)).fill(0), ...levels].map(
    (level) => {
      const db = 20 * Math.log10(Math.max(level, 1e-4));
      return Math.min(100, Math.max(6, ((db + 60) / 60) * 100));
    },
  );
  return (
    <div className="flex items-center gap-3" data-level>
      <span className="w-14 text-xs text-ink-3">{label}</span>
      <div
        className={`flex h-8 flex-1 items-center gap-0.5 ${paused ? "opacity-40" : ""}`}
        aria-hidden="true"
      >
        {heights.map((h, i) => (
          <span
            key={i}
            className="flex-1 rounded-full bg-logo-primary"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Starting a recording. While a note or Settings is open it stays out of the
 * way (`collapsed`), but stays mounted, so a recording under way keeps going
 * and keeps its card.
 */
function Recorder({ onOpen, collapsed }: { onOpen: (id: number) => void; collapsed: boolean }) {
  const [recording, setRecording] = useState<Recording | null>(null);
  const [kind, setKind] = useState<"voice" | "meeting" | "dictation">("voice");
  // Dictation for the iPhone voice keyboard: being written out, then ready.
  const [dictated, setDictated] = useState<{ text: string } | "writing" | null>(null);
  const [template, setTemplate] = useState<NoteTemplate>("standard");
  const [, tick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // The waveforms' history, one reading per tick while recording.
  const history = useRef<{ me: number[]; others: number[] }>({ me: [], others: [] });
  useEffect(() => {
    if (!recording) return;
    history.current = { me: [], others: [] };
    const timer = setInterval(() => {
      if (!recording.paused) {
        const now = recording.levels();
        for (const track of ["me", "others"] as const) {
          const level = now[track];
          if (level !== null)
            history.current[track] = [...history.current[track], level].slice(-WAVE_BARS);
        }
      }
      tick((n) => n + 1);
    }, 200);
    return () => clearInterval(timer);
  }, [recording]);

  const start = async (meeting: boolean, tabStreamId?: string) => {
    setError(null);
    try {
      setKind(meeting ? "meeting" : "voice");
      setRecording(await Recording.start(meeting, tabStreamId));
      return true;
    } catch (e) {
      setError(`Couldn't start recording: ${(e as Error).message}`);
      return false;
    }
  };

  // Tests only: a recording to transcribe in place of what the microphone heard.
  const testAudio = useRef<Blob | null>(null);
  const dictate = async (autoStopMs?: number, testRecording?: string) => {
    setError(null);
    setDictated(null);
    testAudio.current = testRecording
      ? new Blob([Uint8Array.from(atob(testRecording), (c) => c.charCodeAt(0))], {
          type: "audio/wav",
        })
      : null;
    try {
      setKind("dictation");
      setRecording(await Recording.start(false));
      console.info("Marshmemos dictation: listening");
      if (autoStopMs) setTimeout(() => void stopRef.current(), autoStopMs);
    } catch (e) {
      setError(`Couldn't start recording: ${(e as Error).message}`);
    }
  };

  // The app icon's "Voice note" shortcut opens the app recording; the iPhone
  // voice keyboard's Talk button opens it to dictate.
  const recordingRef = useRef(recording);
  recordingRef.current = recording;
  const startRef = useRef(start);
  startRef.current = start;
  const dictateRef = useRef(dictate);
  dictateRef.current = dictate;
  useEffect(
    () =>
      onQuickAction((action, { autoStopMs, testAudio: testRecording, tabStreamId }) => {
        if (recordingRef.current) return;
        if (action === "dictate") {
          void dictateRef.current(autoStopMs, testRecording);
          return;
        }
        if (action === "meeting") {
          void startRef.current(true, tabStreamId);
          return;
        }
        void startRef
          .current(false)
          .then((ok) =>
            console.info(
              `Marshmemos quick action: ${ok ? "recording a voice note" : "couldn't record"}`,
            ),
          );
      }),
    [],
  );

  const stop = async () => {
    const current = recordingRef.current;
    if (!current) return;
    const done = await current.stop();
    setRecording(null);
    if (kind === "dictation") {
      setDictated("writing");
      try {
        const audio = testAudio.current ?? done.me;
        testAudio.current = null;
        const text = audio ? await textOf(audio) : "";
        const via = await handToKeyboard(text);
        console.info(`Marshmemos dictation: ${text}${via ? ` (for the keyboard, by ${via})` : ""}`);
        setDictated({ text });
      } catch (e) {
        setDictated(null);
        setError(`Couldn't transcribe it: ${(e as Error).message}`);
      }
      return;
    }
    onOpen(await createNote(kind, template, done, done.durationMs));
  };
  const stopRef = useRef(stop);
  stopRef.current = stop;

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
            <span
              className={`h-2.5 w-2.5 rounded-full ${recording.paused ? "bg-ink-3" : "animate-pulse bg-red-500"}`}
            />
            {recording.paused
              ? "Paused"
              : kind === "meeting"
                ? "Recording a meeting"
                : kind === "dictation"
                  ? "Dictating for the keyboard"
                  : "Recording a voice note"}
          </span>
          <span className="font-mono text-lg tabular-nums">{fmt(recording.elapsedMs())}</span>
        </div>
        {levels.me !== null && (
          <Waveform label="You" levels={history.current.me} paused={recording.paused} />
        )}
        {levels.others !== null && (
          <Waveform label="Others" levels={history.current.others} paused={recording.paused} />
        )}
        {recording.warning && <p className="text-xs text-warning">{recording.warning}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button className={`${primary} col-span-2 justify-center`} onClick={stop}>
            <Square size={14} />{" "}
            {kind === "dictation" ? "Stop and type it" : "Stop and write notes"}
          </button>
          <button
            className={`${secondary} justify-center`}
            onClick={() => {
              if (recording.paused) recording.resume();
              else recording.pause();
              tick((n) => n + 1);
            }}
          >
            {recording.paused ? (
              <>
                <Play size={14} /> Resume
              </>
            ) : (
              <>
                <Pause size={14} /> Pause
              </>
            )}
          </button>
          <button
            className={`${secondary} justify-center`}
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
  if (dictated) {
    return (
      <section
        className="space-y-2 rounded-xl border border-logo-primary/50 bg-logo-primary/5 p-4"
        data-dictation
      >
        {dictated === "writing" ? (
          <p className="text-sm font-medium">Writing it out…</p>
        ) : (
          <>
            <p className="text-sm font-medium">Ready for the keyboard</p>
            <p className="text-sm" data-dictated>
              {dictated.text || "Nothing was heard."}
            </p>
            <p className="text-xs text-ink-3">
              Go back to the app you were in, and the Marshmemos keyboard types it there.
            </p>
            <div className="flex gap-2">
              <button
                className={secondary}
                onClick={() => void navigator.clipboard?.writeText(dictated.text)}
              >
                Copy
              </button>
              <button className={secondary} onClick={() => setDictated(null)}>
                Done
              </button>
            </div>
          </>
        )}
      </section>
    );
  }
  if (collapsed) return null;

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
        <div
          className={`rounded-xl border border-line-strong ${canRecordTabAudio() ? "hover:border-logo-primary hover:bg-logo-primary/5" : "opacity-50"}`}
        >
          <button
            className="block w-full cursor-pointer p-4 pb-2 text-start disabled:cursor-not-allowed"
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
          <label className="flex items-center gap-2 px-4 pb-4 text-xs text-ink-3">
            Write meetings up as
            <select
              className="rounded-md border border-line-strong bg-transparent px-2 py-1 text-text"
              value={template}
              disabled={!canRecordTabAudio()}
              onChange={(e) => setTemplate(e.target.value as NoteTemplate)}
            >
              <option value="standard">Notes</option>
              <option value="board_minutes">Board minutes</option>
            </select>
          </label>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-3">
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

/** Notes, newest first, under the heading of the day they were made. */
const groupByDay = (notes: Note[]) => {
  const groups: [string, Note[]][] = [];
  for (const note of notes) {
    const group = dayGroup(note.created_at);
    const last = groups[groups.length - 1];
    if (last?.[0] === group) last[1].push(note);
    else groups.push([group, [note]]);
  }
  return groups;
};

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
        groupByDay(shown).map(([group, items]) => (
          <div key={group} className="space-y-1.5">
            <h2 className="ps-1 text-xs font-medium text-ink-3">{group}</h2>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    className="w-full px-3 py-2.5 text-start hover:bg-wash cursor-pointer"
                    onClick={() => onOpen(n.id)}
                  >
                    <span className="flex items-center gap-2">
                      {n.kind === "meeting" ? (
                        <Users size={14} className="shrink-0 text-ink-3" />
                      ) : (
                        <Mic size={14} className="shrink-0 text-ink-3" />
                      )}
                      <span className="flex-1 truncate text-sm font-medium">
                        {n.title || "Untitled note"}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 ps-6 text-xs text-ink-3">
                      <span className="shrink-0">{whenInGroup(n.created_at)}</span>
                      {n.status === "processing" ? (
                        <>
                          <Loader2
                            size={12}
                            className="shrink-0 animate-spin text-logo-primary"
                            aria-hidden
                          />
                          <span className="truncate text-ink-2">{n.stage}</span>
                        </>
                      ) : n.status === "failed" ? (
                        <>
                          <AlertTriangle size={12} className="shrink-0 text-error" aria-hidden />
                          <span className="truncate text-error">Failed: {n.error}</span>
                        </>
                      ) : (
                        <span className="truncate">{preview(n.body || n.transcript)}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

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
  const save = () => {
    saveLlm(s);
    saveLanguage(language);
    onClose();
  };
  const group = "space-y-4 rounded-xl border border-line p-4";
  const heading = "ps-1 text-sm font-semibold";
  const about = "ps-1 text-xs text-ink-3";
  return (
    <section className="space-y-6" aria-label="Settings">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <button className={`${secondary} justify-self-start`} onClick={onClose}>
          Cancel
        </button>
        <h2 className="font-semibold">Settings</h2>
        <button className={`${primary} justify-self-end`} onClick={save}>
          Save
        </button>
      </header>

      <div className="space-y-2">
        <h3 className={heading}>Speech</h3>
        <p className={about}>Speech is transcribed on this device.</p>
        <div className={group}>
          <label className="block space-y-1 text-sm">
            <span>Spoken language</span>
            <select
              className="w-full rounded-md border border-line-strong bg-transparent px-3 py-2"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value={AUTO}>Detect it from each recording</option>
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <OfflineModel />
        </div>
      </div>

      <div className="space-y-2">
        <h3 className={heading}>Writing notes</h3>
        <p className={about}>
          To have notes written, add an OpenAI-compatible AI endpoint: OpenAI, OpenRouter, Groq, or
          your own Ollama or llama.cpp server. Only the transcript's text is sent, and only there.
          Your key stays in this browser.
        </p>
        <div className={group}>
          {field("baseUrl", "Endpoint", "https://api.openai.com/v1")}
          {field("model", "Model", "gpt-4o-mini")}
          {field("apiKey", "API key (if the endpoint needs one)", "sk-…", "password")}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className={heading}>Your notes</h3>
        <div className={group}>
          <p className="text-sm text-ink-2">
            Notes stay in this browser. Use Share or Download to save one as Markdown: saved into
            the folder the Marshmemos desktop app syncs, it becomes a note in the desktop app too.
          </p>
          <a
            className="block text-xs text-ink-3 underline"
            href={`${import.meta.env.BASE_URL}THIRD_PARTY_NOTICES.txt`}
            target="_blank"
            rel="noreferrer"
          >
            Third-party notices
          </a>
        </div>
      </div>
    </section>
  );
}

type Section = "notes" | "practice";

/** Notes or Practice, as two segments under the app's name. */
function SectionSwitch({
  section,
  onChange,
}: {
  section: Section;
  onChange: (s: Section) => void;
}) {
  return (
    <div className="flex rounded-md border border-line-strong p-0.5 text-sm" role="tablist">
      {(["notes", "practice"] as const).map((s) => (
        <button
          key={s}
          type="button"
          role="tab"
          aria-selected={section === s}
          onClick={() => onChange(s)}
          className={`cursor-pointer rounded px-3 py-1 ${section === s ? "bg-logo-primary/15 font-medium text-text" : "text-ink-3 hover:text-text"}`}
        >
          {s === "notes" ? "Notes" : "Practice"}
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const notes = useNotes();
  const [openId, setOpenId] = useState<number | null>(null);
  const [settings, setSettings] = useState(false);
  const [section, setSection] = useState<Section>("notes");
  const open = openId === null ? null : (notes.find((n) => n.id === openId) ?? null);
  const onOpen = useCallback((id: number) => {
    setSettings(false);
    setOpenId(id);
  }, []);

  return (
    <main className="safe-page mx-auto max-w-2xl space-y-6">
      {!open && !settings && (
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="bg-gradient-to-r from-logo-primary to-brand-violet bg-clip-text text-2xl font-bold text-transparent">
            Marshmemos
          </h1>
          <div className="flex items-center gap-2">
            <SectionSwitch section={section} onChange={setSection} />
            <button className={secondary} onClick={() => setSettings(true)} aria-label="Settings">
              <SettingsIcon size={14} /> Settings
            </button>
          </div>
        </header>
      )}
      {/* Settings is a screen of its own; the recorder card stays only while
          recording, in Practice too, so a recording never stops there. */}
      {settings && !open && <Settings onClose={() => setSettings(false)} />}
      <Recorder onOpen={onOpen} collapsed={open !== null || settings || section === "practice"} />
      {open ? (
        <NoteView note={open} onBack={() => setOpenId(null)} />
      ) : settings ? null : section === "practice" ? (
        <Practice host={webHost} />
      ) : (
        <NoteList notes={notes} onOpen={onOpen} />
      )}
    </main>
  );
}
