// Shown in place of the camera preview when the camera is off and the
// lesson only needs the voice: it records sound alone.
import { Mic } from "lucide-react";

export function VoiceOnly() {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white/80"
      data-audio-only
    >
      <Mic size={22} />
      <p className="font-medium text-white">Voice only</p>
      <p className="max-w-xs">
        The camera is off, so this lesson records your voice alone. Looking back, you'll listen
        rather than watch. Allow the camera to record video again.
      </p>
    </div>
  );
}
