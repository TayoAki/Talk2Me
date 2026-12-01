// From a recording to a written note: transcribe each track on the device,
// build the transcript, then (with an AI endpoint set) write it up with the
// same prompts and checks as the desktop app.
import { core, type NoteKind, type NoteTemplate, type SegmentIn } from "./core";
import { decodeTo16k } from "./audio";
import { complete, llmReady, loadLlm } from "./llm";
import { addNote, getAudio, getNote, listNotes, putAudio, updateNote, type Note } from "./store";

const WORDS_PER_PART = 1_400;

/** Saves a finished recording as a note and starts processing it. */
export async function createNote(
  kind: NoteKind,
  template: NoteTemplate,
  audio: { me?: Blob; others?: Blob },
  durationMs: number,
  createdAt = Date.now(),
): Promise<number> {
  const tracks = (["me", "others"] as const).filter((s) => audio[s]);
  const id = await addNote({
    kind,
    template: kind === "meeting" ? template : "standard",
    created_at: createdAt,
    duration_ms: Math.round(durationMs),
    title: "",
    body: "",
    transcript: "",
    tags: [],
    status: "processing",
    stage: "Waiting…",
    unverified_numbers: [],
    audio: [...tracks],
  });
  for (const speaker of tracks) await putAudio(id, speaker, audio[speaker]!);
  void processNote(id);
  return id;
}

/** Transcribes (unless a transcript exists) and writes the note up. */
export async function processNote(id: number, retranscribe = false) {
  const note = await getNote(id);
  if (!note) return;
  try {
    let transcript = retranscribe ? "" : note.transcript;
    if (!transcript.trim()) {
      transcript = await transcribeNote(note);
      if (!transcript.trim()) throw new Error("no speech was found in the recording");
      await updateNote(id, { transcript });
    }
    const c = await core();
    const settings = loadLlm();
    if (!llmReady(settings)) {
      await updateNote(id, {
        title: note.title || c.fallbackTitle(transcript),
        status: "ready",
        stage: undefined,
        error: undefined,
      });
      return;
    }
    const parts = c.splitForModel(transcript, WORDS_PER_PART);
    const written: string[] = [];
    for (const [i, part] of parts.entries()) {
      await updateNote(id, { stage: `Writing notes (${i + 1} of ${parts.length})…` });
      written.push(
        await complete(settings, c.notePrompt(note.kind, note.template, part, i, parts.length)),
      );
    }
    let reply = written[0] ?? "";
    if (written.length > 1) {
      await updateNote(id, { stage: "Merging the parts…" });
      reply = await complete(settings, c.combinePrompt(note.kind, note.template, written));
    }
    const done = c.finishNote(reply, note.template, transcript);
    const current = await getNote(id);
    await updateNote(id, {
      title:
        current?.title && current.title !== c.fallbackTitle(transcript)
          ? current.title
          : done.title,
      body: done.body,
      unverified_numbers: done.unverified_numbers,
      status: "ready",
      stage: undefined,
      error: undefined,
    });
  } catch (e) {
    await updateNote(id, { status: "failed", stage: undefined, error: (e as Error).message });
  }
}

/**
 * Picks up notes that were still processing when the app last closed. A phone
 * often closes an app in the background while a long recording transcribes,
 * and without this the note would say "Transcribing… 40%" for good. A note
 * that already has its transcript goes straight to being written up. One at
 * a time, oldest first.
 */
export async function resumeUnfinished() {
  const unfinished = (await listNotes()).filter((n) => n.status === "processing").reverse();
  for (const note of unfinished) {
    await updateNote(note.id, { stage: "Picking up where it stopped…" });
    await processNote(note.id);
  }
}

async function transcribeNote(note: Note): Promise<string> {
  const segments: SegmentIn[] = [];
  // The speech engine is large: load it only when there's something to transcribe.
  const { transcribe } = await import("./transcribe");
  for (const [index, speaker] of note.audio.entries()) {
    const blob = await getAudio(note.id, speaker);
    if (!blob) continue;
    await updateNote(note.id, { stage: "Reading the recording…" });
    const samples = await decodeTo16k(blob);
    const chunks = await transcribe(samples, {
      onDownload: (loaded, total) => {
        if (total > 0) {
          void updateNote(note.id, {
            stage: `Downloading the speech model (${Math.round((loaded / total) * 100)}%)…`,
          });
        }
      },
      onProgress: (fraction) => {
        const overall = (index + fraction) / note.audio.length;
        void updateNote(note.id, {
          stage: `Transcribing on this device (${Math.round(overall * 100)}%)…`,
        });
      },
    });
    for (const chunk of chunks) segments.push({ speaker, ...chunk });
  }
  const c = await core();
  return note.kind === "meeting" ? c.meetingTranscript(segments) : c.voiceTranscript(segments);
}

/** Rewrites the note's text without saving it. */
export async function rewriteNote(note: Note, presetOrInstruction: string): Promise<string> {
  const settings = loadLlm();
  if (!llmReady(settings)) throw new Error("set an AI endpoint in Settings first");
  const c = await core();
  const text = note.body.trim() ? note.body : note.transcript;
  return complete(settings, c.rewritePrompt(presetOrInstruction, text));
}

/** The note as a Markdown file, named like the desktop app's sync files. */
export async function noteFile(note: Note): Promise<File> {
  const c = await core();
  const exported = {
    id: note.id,
    kind: note.kind,
    title: note.title,
    created_at: note.created_at,
    duration_secs: Math.ceil(note.duration_ms / 1000),
    tags: note.tags,
    notes: note.body,
    transcript: note.transcript,
    desktop_id: note.desktop_id,
  };
  return new File([c.syncedMarkdown(exported)], c.syncFileName(exported), {
    type: "text/markdown",
  });
}

/**
 * Takes in note files from the folder the desktop app syncs: desktop notes
 * become notes here (or update the ones they already became), and a desktop
 * file of a note made here links the two, so saving it back edits the
 * desktop's note instead of adding another. Other files are skipped.
 */
export async function importNoteFiles(files: File[]): Promise<{ added: number; updated: number }> {
  const c = await core();
  const notes = await listNotes();
  const second = (ms: number) => Math.floor(ms / 1000);
  let added = 0;
  let updated = 0;
  for (const file of files) {
    if (!/\.(md|markdown)$/i.test(file.name)) continue;
    const read = c.readNoteFile(await file.text());
    if (!read) continue;
    const match =
      (read.desktop_id !== null && notes.find((n) => n.desktop_id === read.desktop_id)) ||
      notes.find(
        (n) =>
          second(n.created_at) === second(read.created_at) &&
          n.transcript.trim() === read.transcript.trim(),
      );
    if (match) {
      const patch: Partial<Note> = {};
      if (read.title && read.title !== match.title) patch.title = read.title;
      if (read.body !== match.body.trim()) patch.body = read.body;
      if (read.tags.join() !== match.tags.join()) patch.tags = read.tags;
      if (read.desktop_id !== null && match.desktop_id !== read.desktop_id) {
        patch.desktop_id = read.desktop_id;
      }
      if (Object.keys(patch).length > 0) {
        await updateNote(match.id, patch);
        Object.assign(match, patch);
        updated++;
      }
      continue;
    }
    const id = await addNote({
      kind: read.kind,
      template: "standard",
      created_at: read.created_at,
      duration_ms: read.duration_secs * 1000,
      title: read.title || c.fallbackTitle(read.transcript),
      body: read.body,
      transcript: read.transcript,
      tags: read.tags,
      status: "ready",
      unverified_numbers: [],
      audio: [],
      ...(read.desktop_id !== null ? { desktop_id: read.desktop_id } : {}),
    });
    const note = await getNote(id);
    if (note) notes.push(note);
    added++;
  }
  return { added, updated };
}
