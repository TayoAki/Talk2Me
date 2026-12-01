// Dictation for the voice keyboards: what was said, as one line of text to
// type, transcribed on the device. The Android keyboard (keyboard.tsx) types
// it itself; on iPhone the app does the listening and hands the text to the
// keyboard (handToKeyboard in quick.ts).
import { decodeTo16k } from "./audio";

/** What was said, as one line of text: Whisper's chunks, without its sound labels. */
export async function textOf(blob: Blob): Promise<string> {
  const { transcribe } = await import("./transcribe");
  const chunks = await transcribe(await decodeTo16k(blob));
  return chunks
    .map((c) => c.text.trim())
    .filter((t) => t && !/^[[(].*[\])]$/.test(t))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
