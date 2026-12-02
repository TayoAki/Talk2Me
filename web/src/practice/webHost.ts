// Practice in the iPhone app and in the browser: the WebAssembly rules and
// this device's IndexedDB.
import { Capacitor } from "@capacitor/core";
import type { PracticeHost } from "./host";
import { wasmRules } from "./wasmRules";
import { indexedDbStore } from "./store";

const DAY_MS = 86_400_000;

/** Tests move the clock forward by whole days. */
const dayOffset = () => {
  try {
    return Number(localStorage.getItem("marshmemos.practice.testDayOffset") ?? 0) || 0;
  } catch {
    return 0;
  }
};

export async function webHost(): Promise<PracticeHost> {
  return {
    rules: await wasmRules(),
    store: indexedDbStore(),
    platform: Capacitor.getPlatform() === "ios" ? "iphone" : "web",
    now: () => Date.now() + dayOffset() * DAY_MS,
  };
}
