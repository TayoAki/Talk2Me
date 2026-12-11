// Shown on the preview when the camera is off and the lesson only needs the
// voice: it records sound alone. It sits above the record controls.
import { Mic } from "lucide-react";

export function VoiceOnly() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-20 flex flex-col items-center gap-1 px-6 text-center text-sm text-white/80"
      data-audio-only
    >
      <p className="flex items-center gap-1.5 font-medium text-white">
        <Mic size={16} /> Voice only
      </p>
      <p className="max-w-xs">
        The camera is off, so this lesson records your voice alone. Looking back, you'll listen
        rather than watch. Allow the camera to record video again.
      </p>
    </div>
  );
}
