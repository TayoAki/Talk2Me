// Finishes the Chrome and Edge extension after `vite build --config
// vite.extension.config.ts`: copies in the manifest (with the web app's
// version), service worker, popup, page script and icons.
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const out = "dist-extension";
for (const file of readdirSync("extension")) copyFileSync(`extension/${file}`, `${out}/${file}`);
for (const file of ["icon-192.png", "icon-512.png", "THIRD_PARTY_NOTICES.txt"]) {
  copyFileSync(`public/${file}`, `${out}/${file}`);
}
const manifest = JSON.parse(readFileSync(`${out}/manifest.json`, "utf8"));
manifest.version = JSON.parse(readFileSync("package.json", "utf8")).version;
writeFileSync(`${out}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Marshmemos extension ${manifest.version} built in ${out}/`);
