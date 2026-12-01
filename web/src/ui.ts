// The app's shared building blocks: button classes, formatters and the
// rewrite presets, used by every screen.

export const PRESETS: [string, string][] = [
  ["email", "Follow-up email"],
  ["shorter", "Shorter"],
  ["action_items", "Action items"],
  ["bullets", "Bullet points"],
  ["formal", "Formal"],
  ["social_post", "Social post"],
];

/** "01:23" from milliseconds. */
export const fmt = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export const date = (ms: number) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(ms);

const DAY = 86_400_000;
const startOfToday = (now: Date) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

/** The heading a note is listed under: Today, Yesterday, then wider spans, then its month. */
export const dayGroup = (ms: number, now = new Date()) => {
  const today = startOfToday(now);
  if (ms >= today) return "Today";
  if (ms >= today - DAY) return "Yesterday";
  if (ms >= today - 7 * DAY) return "Previous 7 days";
  if (ms >= today - 30 * DAY) return "Previous 30 days";
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(ms);
};

/** When a note was made, as much as its heading leaves out: the time, the weekday or the date. */
export const whenInGroup = (ms: number, now = new Date()) => {
  const today = startOfToday(now);
  const options: Intl.DateTimeFormatOptions =
    ms >= today - DAY
      ? { timeStyle: "short" }
      : ms >= today - 7 * DAY
        ? { weekday: "long" }
        : { month: "short", day: "numeric" };
  return new Intl.DateTimeFormat(undefined, options).format(ms);
};

export const button =
  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
export const primary = `${button} bg-logo-primary text-white hover:opacity-90`;
export const secondary = `${button} border border-line-strong text-text hover:bg-wash`;
/** A secondary button holding only an icon; give it an aria-label. */
export const iconButton = `${secondary} px-2`;
