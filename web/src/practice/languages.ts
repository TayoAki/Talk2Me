// The language you practise in: which sounds and words lesson 6's
// transcript marks, and whether lesson 3's pace gears (set from English
// speech) apply as they are.

export type PracticeLanguage = "en" | "es" | "fr" | "de" | "pt" | "it";

export const PRACTICE_LANGUAGES: {
  code: PracticeLanguage;
  name: string;
  /** Sounds that aren't words. */
  nonWords: string[];
  /** Words often used as filler; only some uses are filler, so you confirm. */
  fillers: string[];
}[] = [
  {
    code: "en",
    name: "English",
    nonWords: ["um", "uh", "er", "erm", "ah", "hmm", "mm"],
    fillers: [
      "like",
      "you know",
      "so",
      "basically",
      "actually",
      "literally",
      "i mean",
      "kind of",
      "sort of",
      "right",
    ],
  },
  {
    code: "es",
    name: "Español",
    nonWords: ["eh", "em", "ehm", "mm", "ah"],
    fillers: ["este", "o sea", "pues", "bueno", "entonces", "en plan", "sabes", "digamos", "tipo"],
  },
  {
    code: "fr",
    name: "Français",
    nonWords: ["euh", "heu", "hum", "bah", "mm"],
    fillers: ["genre", "du coup", "en fait", "voilà", "tu vois", "quoi", "bon", "alors"],
  },
  {
    code: "de",
    name: "Deutsch",
    nonWords: ["äh", "ähm", "öh", "hm", "mm"],
    fillers: ["also", "halt", "eben", "sozusagen", "quasi", "irgendwie", "genau", "ne"],
  },
  {
    code: "pt",
    name: "Português",
    nonWords: ["hã", "ãh", "hum", "ahn", "mm"],
    fillers: ["tipo", "né", "então", "assim", "sabe", "aí", "bom"],
  },
  {
    code: "it",
    name: "Italiano",
    nonWords: ["ehm", "eh", "uhm", "mm"],
    fillers: ["cioè", "tipo", "allora", "praticamente", "insomma", "diciamo", "quindi"],
  },
];

export const languageOf = (code: string | undefined) =>
  PRACTICE_LANGUAGES.find((l) => l.code === code) ?? PRACTICE_LANGUAGES[0];

/** Your own pace scale, from lesson 3's slow and fast reads (words a minute). */
export interface PaceScale {
  slow: number;
  fast: number;
}

/** A pace on your own scale: your slow read is gear 1, your fast read 10. */
export const ownGear = (wpm: number, scale: PaceScale) =>
  Math.max(1, Math.min(10, Math.round(1 + (9 * (wpm - scale.slow)) / (scale.fast - scale.slow))));
