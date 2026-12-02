// Practice's building blocks, in the theme both apps share.

export const button =
  "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
export const primary = `${button} bg-logo-primary text-white hover:opacity-90`;
export const secondary = `${button} border border-line-strong text-text hover:bg-wash`;
export const ghost = `${button} text-ink-2 hover:bg-wash`;

/** "1:05" from milliseconds. */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
