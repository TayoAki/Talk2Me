// What sits on the camera preview while setting up and recording: the
// take's instruction over the top, near the lens, and the record controls
// over the bottom, so neither is a scroll away from the camera.
import type { ReactNode } from "react";

/** The top of the preview: the timer, then the instruction. Long text
 * scrolls inside its panel rather than covering the controls. */
export function OverlayTop({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 bottom-20 flex flex-col items-start gap-2 p-3">
      {children}
    </div>
  );
}

/** A panel of text on the preview. */
export function OverlayPanel({ children, ...data }: { children: ReactNode } & DataProps) {
  return (
    <div
      className="pointer-events-auto min-h-0 w-full overflow-y-auto rounded-lg bg-black/55 p-3 text-white"
      {...data}
    >
      {children}
    </div>
  );
}

/** The bottom of the preview: the record controls. */
export function OverlayControls({ children }: { children: ReactNode }) {
  return (
    <div
      className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-2 p-3 pb-4"
      data-recorder-controls
    >
      {children}
    </div>
  );
}

/** A short note beside the controls, in the timer's treatment. */
export const overlayNote = "rounded bg-black/50 px-2 py-0.5 text-sm text-white";

/** A button on the dark preview, as the camera problem's Try again. */
export const overlayButton =
  "cursor-pointer rounded-md bg-white/15 px-2.5 py-1 text-sm font-medium text-white hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-50";

type DataProps = { [key: `data-${string}`]: string | number | undefined };
