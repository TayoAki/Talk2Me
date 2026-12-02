import type { Framing } from "./types";

/** The outline the person lines up with before a baseline: head and
 * shoulders when seated, the whole body when standing. */
export function FramingGuide({ framing }: { framing: Framing }) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      data-framing={framing}
    >
      <g fill="none" stroke="white" strokeWidth="0.8" strokeDasharray="2.5 2" opacity="0.9">
        {framing === "head_and_shoulders" ? (
          <>
            <ellipse cx="50" cy="38" rx="13" ry="17" />
            <path d="M14 100 C 16 74, 34 64, 50 64 C 66 64, 84 74, 86 100" />
          </>
        ) : (
          <>
            <circle cx="50" cy="12" r="6" />
            <path d="M50 18 L50 58 M38 24 C 44 21, 56 21, 62 24 L66 52 M38 24 L34 52 M50 58 L43 94 M50 58 L57 94" />
          </>
        )}
      </g>
    </svg>
  );
}
