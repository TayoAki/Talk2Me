/**
 * The tray icon as drawn in onboarding: the microphone glyph from
 * scripts/generate-icons.py in currentColor (like a macOS template image),
 * with the same status marks as the real tray icons.
 */
type TrayIconState = "idle" | "recording" | "transcribing";

/** Status mark colors, as in scripts/generate-icons.py. */
const RED = "#EF4444";
const AMBER = "#F59E0B";

const TrayIcon = ({
  state,
  size,
}: {
  state: TrayIconState;
  size: number | string;
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="23" y="6" width="18" height="32" rx="9" fill="currentColor" />
    <path
      d="M14 28c0 10 8 18 18 18s18-8 18-18"
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
    />
    <path
      d="M32 46v10M22 58h20"
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
    />
    {state === "recording" && (
      <circle cx="51" cy="51" r="11" fill={RED} stroke="#fff" strokeWidth="2" />
    )}
    {state === "transcribing" &&
      [38, 49, 60].map((cx) => (
        <circle key={cx} cx={cx} cy="56" r="4.5" fill={AMBER} />
      ))}
  </svg>
);

export default TrayIcon;
