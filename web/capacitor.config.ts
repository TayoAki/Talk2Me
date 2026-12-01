import type { CapacitorConfig } from "@capacitor/cli";

// The phone apps: Marshmemos Web's build (dist/) in a native shell, so it can be
// installed from the App Store and Google Play and keeps its files on the
// device. Rebuild the web app, then `bunx cap sync` to copy it in.
const config: CapacitorConfig = {
  appId: "com.marshmemos.notes",
  appName: "Marshmemos",
  webDir: "dist",
};

export default config;
