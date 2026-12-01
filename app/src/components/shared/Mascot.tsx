import React from "react";
import MarshmemosMascot from "../icons/MarshmemosMascot";

interface MascotProps {
  /** Height in px. */
  size: number;
  /** Wave once on arrival, or bounce on a click (re-key it to play again). */
  animation?: "wave" | "slap" | null;
}

// The drawing's viewBox (624×584), so sizes and the wave's pivot match it.
const BOX_ASPECT = 624 / 584;

/** Marshmemos' mascot, the speech bubble and mic, optionally animated. */
export const Mascot: React.FC<MascotProps> = ({ size, animation = null }) => (
  <span
    style={{ width: size * BOX_ASPECT, height: size }}
    className={`relative block origin-[50%_90%] rotate-[-8deg] select-none ${animation === "wave" ? "animate-wave" : animation === "slap" ? "animate-slap" : ""}`}
  >
    <MarshmemosMascot className="absolute inset-0 h-full w-full" />
  </span>
);
