// From a recording to a written note: transcribe each track on the device,
// build the transcript, then (with an AI endpoint set) write it up with the
// same prompts and checks as the desktop app.
import { core, type NoteKind, type NoteTemplate, type SegmentIn } from "./core";
import { decodeTo16k } from "./audio";
import { complete, llmReady, loadLlm } from "./llm";
import { addNote, getAudio, getNote, putAudio, updateNote, type Note } from "./store";

const WORDS_PER_PART = 1_400;

/** Saves a finished recording as a note and starts processing it. */
export async function createNote(
  kind: NoteKind,
  template: NoteTemplate,
  audio: { me?: Blob; others?: Blob },
  durationMs: number,
): Promise<number> {
  const tracks = (["me", "others"] as const).filter((s) => audio[s]);
  const id = await addNote({
    kind,
    template: kind === "meeting" ? template : "standard",
    created_at: Date.now(),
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
  };
  return new File([c.syncedMarkdown(exported)], c.syncFileName(exported), {
    type: "text/markdown",
  });
}
