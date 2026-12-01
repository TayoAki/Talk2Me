// The app icon's shortcut (long-press it on the home screen): "Voice note"
// opens Marshmemos already recording. The phone apps' native side keeps the
// shortcut the app was opened with (AppDelegate.swift, QuickActionsPlugin.java)
// until this code takes it; the installed web app's comes in the address
// (?start=voice, from manifest.webmanifest).
import { Capacitor, registerPlugin } from "@capacitor/core";

export type QuickAction = "voice";

interface QuickActionsPlugin {
  take(): Promise<{ action?: string }>;
  addListener(event: "action", listener: () => void): Promise<{ remove(): Promise<void> }>;
}

const QuickActions = registerPlugin<QuickActionsPlugin>("QuickActions");

const known = (action: string | null | undefined): action is QuickAction => action === "voice";

/** Calls `run` with each shortcut the app is opened with, now and later. */
export function onQuickAction(run: (action: QuickAction) => void): () => void {
  if (!Capacitor.isNativePlatform()) {
    const url = new URL(location.href);
    const action = url.searchParams.get("start");
    if (known(action)) {
      url.searchParams.delete("start");
      history.replaceState(null, "", url);
      run(action);
    }
    return () => {};
  }
  const take = () =>
    void QuickActions.take()
      .then(({ action }) => {
        if (known(action)) {
          console.info(`Marshmemos quick action: ${action}`);
          run(action);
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
