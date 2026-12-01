// The language people speak in their recordings: Whisper needs to be told.

export const LANGUAGES = (
  "en zh de es ru ko fr ja pt tr pl ca nl ar sv it id hi fi vi he uk el ms cs ro da hu ta no " +
  "th ur hr bg lt la mi ml cy sk te fa lv bn sr az sl kn et mk br eu is hy ne mn bs kk sq sw " +
  "gl mr pa si km sn yo so af oc ka be tg sd gu am yi lo uz fo ht ps tk nn mt sa lb my bo tl " +
  "mg as tt haw ln ha ba jw su"
).split(" ");

const LANGUAGE_KEY = "marshmemos-web.language";

/** The spoken language: the saved choice, else this browser's if Whisper knows it. */
export const loadLanguage = (): string => {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved && LANGUAGES.includes(saved)) return saved;
  } catch {
    // Storage can be blocked; fall back to the browser's language.
  }
  const browser = navigator.language.split("-")[0].toLowerCase();
  return LANGUAGES.includes(browser) ? browser : "en";
};

export const saveLanguage = (code: string) => {
  try {
    localStorage.setItem(LANGUAGE_KEY, code);
  } catch {
    // Private windows may refuse storage; the choice lasts for this visit.
  }
};

/** A language's name in the browser's language ("German", "Deutsch"). */
export const languageName = (code: string) => {
  try {
    const name = new Intl.DisplayNames([navigator.language, "en"], { type: "language" }).of(code);
    return name && name !== code ? name : code;
  } catch {
    return code;
  }
};
