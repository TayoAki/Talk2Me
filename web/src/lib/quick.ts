// The app icon's shortcut (long-press it on the home screen): "Voice note"
// opens Marshmemos already recording. On iPhone, the voice keyboard's Talk
// button opens it to dictate (marshmemos://dictate), and the text goes back
// to the keyboard. The phone apps' native side keeps the action the app was
// opened with (AppDelegate.swift, QuickActionsPlugin.java) until this code
// takes it; the installed web app's comes in the address (?start=voice).
import { Capacitor, registerPlugin } from "@capacitor/core";

export type QuickAction = "voice" | "dictate" | "meeting";

/** Tests only: a dictation that stops itself after this long, and a recording
 * (base64) to transcribe in place of what the microphone heard. */
export interface QuickOptions {
  autoStopMs?: number;
  testAudio?: string;
  /** The Chrome and Edge extension's capture of the meeting's tab. */
  tabStreamId?: string;
}

interface QuickActionsPlugin {
  take(): Promise<{ action?: string; autoStopMs?: number; testAudio?: string }>;
  finishDictation(options: { text: string }): Promise<{ via: string }>;
  addListener(event: "action", listener: () => void): Promise<{ remove(): Promise<void> }>;
}

const QuickActions = registerPlugin<QuickActionsPlugin>("QuickActions");

const known = (action: string | null | undefined): action is QuickAction =>
  action === "voice" || action === "dictate" || action === "meeting";

/** Leaves dictated text for the iPhone voice keyboard to type. */
export const handToKeyboard = (text: string) =>
  Capacitor.getPlatform() === "ios"
    ? QuickActions.finishDictation({ text }).then((r) => r.via)
    : Promise.resolve(null);

/** Calls `run` with each shortcut the app is opened with, now and later. */
export function onQuickAction(
  run: (action: QuickAction, options: QuickOptions) => void,
): () => void {
  if (location.protocol === "chrome-extension:") {
    // The Chrome and Edge extension sends a captured tab to start meeting
    // notes from (extension/background.js).
    type Start = { type?: string; tabStream?: string };
    const messages = (
      globalThis as {
        chrome?: {
          runtime?: {
            onMessage?: {
              addListener(listener: (message: Start) => void): void;
              removeListener(listener: (message: Start) => void): void;
            };
          };
        };
      }
    ).chrome?.runtime?.onMessage;
    const listener = (message: Start) => {
      if (message.type === "start-meeting" && message.tabStream) {
        run("meeting", { tabStreamId: message.tabStream });
      }
    };
    messages?.addListener(listener);
    return () => messages?.removeListener(listener);
  }
  if (!Capacitor.isNativePlatform()) {
    const url = new URL(location.href);
    const action = url.searchParams.get("start");
    // The extension opens its app page with ?start=meeting&tabStream=…
    const tabStreamId = url.searchParams.get("tabStream") ?? undefined;
    if (known(action)) {
      url.searchParams.delete("start");
      url.searchParams.delete("tabStream");
      history.replaceState(null, "", url);
      run(action, { tabStreamId });
    }
    return () => {};
  }
  const take = () =>
    void QuickActions.take()
      .then(({ action, autoStopMs, testAudio }) => {
        if (known(action)) {
          console.info(`Marshmemos quick action: ${action}`);
          run(action, { autoStopMs, testAudio });
        }
      })
      .catch(() => {});
  take();
  const listening = QuickActions.addListener("action", take);
  const visible = () => document.visibilityState === "visible" && take();
  document.addEventListener("visibilitychange", visible);
  return () => {
    void listening.then((l) => l.remove());
    document.removeEventListener("visibilitychange", visible);
  };
}
