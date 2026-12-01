import { useId } from "react";

/** Brand gradient, as in scripts/generate-icons.py. */
const INDIGO = "#5B5BF6";
const VIOLET = "#A855F7";

/**
 * Marshmemos' mascot: the app icon's speech bubble and microphone, drawn as a
 * gradient bubble with a white mic. Shapes come from scripts/generate-icons.py.
 */
const MarshmemosMascot = ({ className }: { className?: string }) => {
  // useId has colons, which url(#…) references don't accept everywhere.
  const gradient = `t2m-mascot-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      viewBox="200 222 624 584"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={INDIGO} />
          <stop offset="1" stopColor={VIOLET} />
        </linearGradient>
      </defs>
      <path
        d="M512 238c-168 0-296 110-296 250 0 74 36 140 95 186l-25 116 122-63c33 9 68 13 104 13 168 0 296-110 296-252S680 238 512 238z"
        fill={`url(#${gradient})`}
      />
      <rect x="455" y="330" width="114" height="200" rx="57" fill="#fff" />
      <path
        d="M404 466c0 60 48 106 108 106s108-46 108-106"
        fill="none"
        stroke="#fff"
        strokeWidth="32"
        strokeLinecap="round"
      />
      <path
        d="M512 574v58"
        stroke="#fff"
        strokeWidth="32"
        strokeLinecap="round"
      />
    </svg>
  );
};

export default MarshmemosMascot;
