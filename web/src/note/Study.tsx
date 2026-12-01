// Studying a note: cards to test yourself with, then a quiz, both written from
// what was said and kept on the note.
import { useState } from "react";
import { Check, X } from "lucide-react";
import { llmReady, loadLlm } from "../lib/llm";
import type { Note } from "../lib/store";
import { makeCards, makeQuiz } from "../lib/study";
import { primary, secondary } from "../ui";
import type { QuizQuestion, StudyCard } from "../lib/core";

type Mode = { kind: "home" } | { kind: "cards"; cards: StudyCard[] } | { kind: "quiz" };

export function Study({ note }: { note: Note }) {
  const [mode, setMode] = useState<Mode>({ kind: "home" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = llmReady(loadLlm());

  const run = async (label: string, work: () => Promise<unknown>) => {
    setBusy(label);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(`Couldn't make them: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  if (mode.kind === "cards") {
    return (
      <Cards
        cards={mode.cards}
        onDone={() => setMode({ kind: "home" })}
        onPractice={(cards) => setMode({ kind: "cards", cards })}
        onQuiz={note.quiz?.length ? () => setMode({ kind: "quiz" }) : undefined}
      />
    );
  }
  if (mode.kind === "quiz" && note.quiz?.length) {
    return <Quiz quiz={note.quiz} onDone={() => setMode({ kind: "home" })} />;
  }

  if (!note.transcript.trim()) {
    return <p className="text-sm text-ink-3">Study cards are made from the transcript.</p>;
  }
  if (!ready) {
    return (
      <p className="text-sm text-ink-3">
        Set an AI endpoint in Settings to make study cards and a quiz from this note.
      </p>
    );
  }
  const row = (
    title: string,
    detail: string,
    open: (() => void) | null,
    make: () => Promise<unknown>,
    makeLabel: string,
  ) => (
    <li className="flex items-center gap-3 rounded-xl border border-line-strong p-4">
      <div className="flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-xs text-ink-3">{detail}</p>
      </div>
      {open && (
        <button className={primary} onClick={open}>
          Start
        </button>
      )}
      <button className={secondary} disabled={busy !== null} onClick={() => run(makeLabel, make)}>
        {open ? "Make new" : "Make"}
      </button>
    </li>
  );
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {row(
          "Study cards",
          note.cards?.length
            ? `${note.cards.length} cards`
            : "Questions and answers from this note",
          note.cards?.length ? () => setMode({ kind: "cards", cards: note.cards! }) : null,
          () => makeCards(note),
          "Making study cards…",
        )}
        {row(
          "Quiz",
          note.quiz?.length ? `${note.quiz.length} questions` : "Multiple choice, from this note",
          note.quiz?.length ? () => setMode({ kind: "quiz" }) : null,
          () => makeQuiz(note),
          "Making a quiz…",
        )}
      </ul>
      {busy && <p className="text-sm text-ink-3">{busy}</p>}
      {error && <p className="text-sm text-error">{error}</p>}
    </div>
  );
}

function Cards({
  cards,
  onDone,
  onPractice,
  onQuiz,
}: {
  cards: StudyCard[];
  onDone: () => void;
  onPractice: (cards: StudyCard[]) => void;
  onQuiz?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [missed, setMissed] = useState<StudyCard[]>([]);

  if (index >= cards.length) {
    const known = cards.length - missed.length;
    return (
      <div className="space-y-4 text-center">
        <p className="text-base font-medium">
          You know {known} of {cards.length}.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {missed.length > 0 && (
            <button
              className={primary}
              onClick={() => {
                setIndex(0);
                setMissed([]);
                onPractice(missed);
              }}
            >
              Practice the {missed.length} still learning
            </button>
          )}
          {onQuiz && (
            <button className={missed.length ? secondary : primary} onClick={onQuiz}>
              Take the quiz
            </button>
          )}
          <button className={secondary} onClick={onDone}>
            Done
          </button>
        </div>
      </div>
    );
  }

  const card = cards[index];
  const next = (knew: boolean) => {
    if (!knew) setMissed((m) => [...m, card]);
    setFlipped(false);
    setIndex((i) => i + 1);
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-ink-3">
        <span>
          {index + 1} / {cards.length}
        </span>
        <button className="cursor-pointer" aria-label="Stop studying" onClick={onDone}>
          <X size={16} />
        </button>
      </div>
      <button
        className="flex min-h-48 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-line-strong p-6 text-center"
        aria-label={flipped ? "Show the question" : "Show the answer"}
        onClick={() => setFlipped((f) => !f)}
      >
        <span className="text-xs text-ink-3">{flipped ? "Answer" : "Question"}</span>
        <span className="text-base">{flipped ? card.answer : card.question}</span>
      </button>
      {!flipped && (
        <p className="text-center text-xs text-ink-3">Tap the card to see the answer.</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button className={`${secondary} justify-center`} onClick={() => next(false)}>
          Still learning
        </button>
        <button className={`${primary} justify-center`} onClick={() => next(true)}>
          Know it
        </button>
      </div>
    </div>
  );
}

function Quiz({ quiz, onDone }: { quiz: QuizQuestion[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);

  if (index >= quiz.length) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-base font-medium">
          {right} of {quiz.length} right.
        </p>
        <div className="flex justify-center gap-2">
          <button
            className={primary}
            onClick={() => {
              setIndex(0);
              setPicked(null);
              setRight(0);
            }}
          >
            Try again
          </button>
          <button className={secondary} onClick={onDone}>
            Done
          </button>
        </div>
      </div>
    );
  }

  const q = quiz[index];
  const answered = picked !== null;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-ink-3">
        <span>
          Question {index + 1} of {quiz.length}
        </span>
        <button className="cursor-pointer" aria-label="Stop the quiz" onClick={onDone}>
          <X size={16} />
        </button>
      </div>
      <p className="text-base font-medium">{q.question}</p>
      <ul className="space-y-2">
        {q.choices.map((choice, i) => {
          const isRight = answered && i === q.answer;
          const isWrong = answered && i === picked && i !== q.answer;
          return (
            <li key={i}>
              <button
                className={`flex w-full cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 text-start text-sm disabled:cursor-default ${
                  isRight
                    ? "border-logo-primary bg-logo-primary/5"
                    : isWrong
                      ? "border-error bg-error-wash"
                      : "border-line-strong"
                }`}
                disabled={answered}
                onClick={() => {
                  setPicked(i);
                  if (i === q.answer) setRight((r) => r + 1);
                }}
              >
                <span className="flex-1">{choice}</span>
                {isRight && <Check size={16} className="text-logo-primary" aria-label="Right" />}
                {isWrong && <X size={16} className="text-error" aria-label="Wrong" />}
              </button>
            </li>
          );
        })}
      </ul>
      {answered && (
        <>
          {q.why && <p className="text-sm text-ink-2">{q.why}</p>}
          <button
            className={`${primary} w-full justify-center`}
            onClick={() => {
              setPicked(null);
              setIndex((i) => i + 1);
            }}
          >
            Continue
          </button>
        </>
      )}
    </div>
  );
}
