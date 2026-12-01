// Marshmemos' notes logic (marshmemos-core compiled to WebAssembly): the same
// transcripts, prompts and checks as the desktop app.
import init, * as wasm from "../wasm/marshmemos_wasm.js";

export type NoteKind = "voice" | "meeting";
export type NoteTemplate = "standard" | "board_minutes";

export interface Prompt {
  system: string;
  user: string;
}

export interface SegmentIn {
  speaker: "me" | "others";
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface WrittenNote {
  title: string;
  body: string;
  unverified_numbers: string[];
}

let ready: Promise<unknown> | null = null;

/** The WebAssembly module, loaded once. */
export const core = async () => {
  ready ??= init();
  await ready;
  return {
    /** Where 16 kHz audio has speech, as [start, end] sample offsets. */
    speechWindows: (samples: Float32Array): [number, number][] => {
      const flat = wasm.speechWindows(samples);
      const windows: [number, number][] = [];
      for (let i = 0; i + 1 < flat.length; i += 2) windows.push([flat[i], flat[i + 1]]);
      return windows;
    },
    voiceTranscript: (segments: SegmentIn[]) => wasm.voiceTranscript(JSON.stringify(segments)),
    meetingTranscript: (segments: SegmentIn[]) => wasm.meetingTranscript(JSON.stringify(segments)),
    splitForModel: (transcript: string, maxWords: number): string[] =>
      JSON.parse(wasm.splitForModel(transcript, maxWords)),
    notePrompt: (
      kind: NoteKind,
      template: NoteTemplate,
      part: string,
      index: number,
      total: number,
    ): Prompt => JSON.parse(wasm.notePrompt(kind, template, part, index, total)),
    combinePrompt: (kind: NoteKind, template: NoteTemplate, parts: string[]): Prompt =>
      JSON.parse(wasm.combinePrompt(kind, template, JSON.stringify(parts))),
    finishNote: (reply: string, template: NoteTemplate, transcript: string): WrittenNote =>
      JSON.parse(wasm.finishNote(reply, template, transcript)),
    fallbackTitle: (transcript: string) => wasm.fallbackTitle(transcript),
    rewritePrompt: (presetOrInstruction: string, text: string): Prompt =>
      JSON.parse(wasm.rewritePrompt(presetOrInstruction, text)),
    syncedMarkdown: (note: ExportNote) => wasm.syncedMarkdown(JSON.stringify(note)),
    syncFileName: (note: ExportNote) => wasm.syncFileName(JSON.stringify(note)),
    normalizeTag: (tag: string) => wasm.normalizeTag(tag),
    studyCardsPrompt: (source: StudySource): Prompt =>
      JSON.parse(wasm.studyCardsPrompt(JSON.stringify(source))),
    parseStudyCards: (reply: string, source: StudySource): StudyCard[] =>
      JSON.parse(wasm.parseStudyCards(reply, JSON.stringify(source))),
    quizPrompt: (source: StudySource): Prompt =>
      JSON.parse(wasm.quizPrompt(JSON.stringify(source))),
    parseQuiz: (reply: string, source: StudySource): QuizQuestion[] =>
      JSON.parse(wasm.parseQuiz(reply, JSON.stringify(source))),
    askPrompt: (source: StudySource, history: [string, string][], question: string): Prompt =>
      JSON.parse(wasm.askPrompt(JSON.stringify(source), JSON.stringify(history), question)),
    /** A note file from the sync folder, written by either app; null if it isn't one. */
    readNoteFile: (text: string): NoteFile | null => JSON.parse(wasm.readNoteFile(text)),
  };
};

export interface NoteFile {
  /** Set when the desktop app wrote it: the note's id there. */
  desktop_id: number | null;
  web_id: number | null;
  kind: NoteKind;
  created_at: number;
  duration_secs: number;
  title: string;
  tags: string[];
  body: string;
  transcript: string;
}

export interface ExportNote {
  id: number;
  kind: NoteKind;
  title: string;
  created_at: number;
  duration_secs: number;
  tags: string[];
  notes: string;
  transcript: string;
  /** For a note from the desktop app, so it's saved back as that note. */
  desktop_id?: number;
}

/** What study cards, quizzes and answers are made from. */
export interface StudySource {
  title: string;
  notes: string;
  transcript: string;
}

export interface StudyCard {
  question: string;
  answer: string;
}

export interface QuizQuestion {
  question: string;
  choices: string[];
  /** Index of the right choice. */
  answer: number;
  why: string;
}
