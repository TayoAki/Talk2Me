import { Capacitor } from "@capacitor/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { core } from "./lib/core";
import { resumeUnfinished } from "./lib/pipeline";
import { listNotes } from "./lib/store";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

void resumeUnfinished();

// Works offline once loaded, and installs to a phone's home screen. The phone
// apps carry their files with them and need no service worker.
if (
  "serviceWorker" in navigator &&
  import.meta.env.PROD &&
  !Capacitor.isNativePlatform() &&
  location.protocol !== "chrome-extension:"
) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}

// The phone apps check their parts on launch (the notes logic in WebAssembly
// and the notes store) and say so in the native log, where CI looks for it.
if (Capacitor.isNativePlatform()) {
  Promise.all([core(), listNotes()])
    .then(([c, notes]) => {
      const tone = new Float32Array(16_000).map((_, i) => Math.sin(i / 8) * 0.3);
      const found = c.speechWindows(tone).length > 0;
      console.info(
        `Marshmemos ready on ${Capacitor.getPlatform()}: notes logic ${found ? "ok" : "BROKEN"}, ${notes.length} notes`,
      );
    })
    .catch((e) => console.error(`Marshmemos failed to start: ${(e as Error).message}`));
  void import("./lib/watch").then((watch) => watch.receiveWatchRecordings());
}
