// Study cards, quizzes and questions about a note, written by the AI endpoint
// from the note and its transcript only (the rules are marshmemos-core's), and
// kept on the note.
import { core, type StudySource } from "./core";
import { complete, llmReady, loadLlm } from "./llm";
import { getNote, updateNote, type Note } from "./store";

const sourceOf = (note: Note): StudySource => ({
  title: note.title,
  notes: note.body,
  transcript: note.transcript,
});

const settings = () => {
  const s = loadLlm();
  if (!llmReady(s)) throw new Error("set an AI endpoint in Settings first");
  return s;
};

/** Makes study cards for the note and saves them on it. */
export async function makeCards(note: Note) {
  const c = await core();
  const source = sourceOf(note);
  const cards = c.parseStudyCards(await complete(settings(), c.studyCardsPrompt(source)), source);
  if (cards.length === 0) throw new Error("no study cards came back; try again");
  await updateNote(note.id, { cards });
  return cards;
}

/** Makes a quiz for the note and saves it on it. */
export async function makeQuiz(note: Note) {
  const c = await core();
  const source = sourceOf(note);
  const quiz = c.parseQuiz(await complete(settings(), c.quizPrompt(source)), source);
  if (quiz.length === 0) throw new Error("no quiz questions came back; try again");
  await updateNote(note.id, { quiz });
  return quiz;
}

/** Answers a question about the note from its recording, and saves both. */
export async function askNote(noteId: number, question: string) {
  const note = await getNote(noteId);
  if (!note) throw new Error("the note is gone");
  const c = await core();
  const history = (note.chat ?? []).map((t): [string, string] => [t.question, t.answer]);
  const answer = await complete(settings(), c.askPrompt(sourceOf(note), history, question));
  const current = (await getNote(noteId))?.chat ?? [];
  await updateNote(noteId, { chat: [...current, { question, answer: answer.trim() }] });
}
