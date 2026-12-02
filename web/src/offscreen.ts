// The Chrome and Edge extension's dictation recorder. An offscreen document
// (extension/background.js creates it) can use the microphone without a tab of
// its own; it records while dictation is on, then transcribes on this computer
// and sends the text back to be typed into the page.
import { Recording } from "./lib/audio";
import { textOf } from "./lib/dictate";

interface Message {
  target?: string;
  type?: string;
}

// The extension APIs; the web app doesn't ship their types.
declare const chrome: {
  runtime: {
    onMessage: {
      addListener(
        listener: (
          message: Message,
          sender: unknown,
          reply: (answer: object) => void,
        ) => boolean | void,
      ): void;
    };
    sendMessage(message: object): Promise<unknown>;
  };
};

let recording: Recording | null = null;

const toggle = async (reply: (answer: object) => void) => {
  if (!recording) {
    try {
      recording = await Recording.start(false);
      reply({ state: "listening" });
    } catch {
      reply({ state: "no-microphone" });
    }
    return;
  }
  const current = recording;
  recording = null;
  reply({ state: "writing" });
  try {
    const done = await current.stop();
    const text = done.me ? await textOf(done.me) : "";
    await chrome.runtime.sendMessage({ type: "dictated", text });
  } catch (e) {
    await chrome.runtime.sendMessage({ type: "dictation-failed", error: (e as Error).message });
  }
};

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message.target !== "offscreen" || message.type !== "toggle") return;
  void toggle(reply);
  return true;
});
