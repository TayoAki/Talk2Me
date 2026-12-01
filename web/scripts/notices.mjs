// Writes public/THIRD_PARTY_NOTICES.txt: every package whose code ends up in
// the browser bundle, with its license text, plus the Whisper model. Run it
// after changing dependencies: node scripts/notices.mjs
import { build } from "vite";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const packages = new Map();
const outDir = mkdtempSync(path.join(tmpdir(), "marshmemos-notices-"));
await build({
  logLevel: "error",
  build: { outDir, emptyOutDir: true },
  plugins: [
    {
      name: "list-bundled-packages",
      generateBundle(_, bundle) {
        for (const file of Object.values(bundle)) {
          const ids =
            file.type === "chunk" ? Object.keys(file.modules) : (file.originalFileNames ?? []);
          for (const id of ids) {
            const match = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/.exec(id.replace(/\\/g, "/"));
            if (match && existsSync(path.join(match[1], "package.json"))) {
              packages.set(match[1], JSON.parse(readFileSync(path.join(match[1], "package.json"))));
            }
          }
        }
      },
    },
  ],
});
rmSync(outDir, { recursive: true, force: true });

const MIT = (holder) => `MIT License

Copyright (c) ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

// Packages published without a license file, and who holds their copyright.
const HOLDERS = {
  "onnxruntime-common": "Microsoft Corporation",
  "onnxruntime-web": "Microsoft Corporation",
};

const licenseText = (dir, pkg, license) => {
  const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
  if (file) return readFileSync(path.join(dir, file), "utf8").trim();
  if (license === "MIT" && HOLDERS[pkg.name]) return MIT(HOLDERS[pkg.name]);
  throw new Error(`${pkg.name} has no license file: add its copyright holder to HOLDERS`);
};

const unique = new Map();
for (const [dir, pkg] of packages) unique.set(`${pkg.name}@${pkg.version}`, { dir, pkg });
const sections = [...unique.values()]
  .sort((a, b) => a.pkg.name.localeCompare(b.pkg.name))
  .map(({ dir, pkg }) => {
    const license =
      typeof pkg.license === "string" ? pkg.license : (pkg.license?.type ?? "unknown");
    return `${pkg.name} ${pkg.version} (${license})\n\n${licenseText(dir, pkg, license)}`;
  });

const whisper = `Whisper speech model (MIT), by OpenAI, converted to ONNX by onnx-community
(huggingface.co/onnx-community/whisper-base). Downloaded on first use, not bundled.

${MIT("2022 OpenAI")}`;

const rule = "\n\n" + "-".repeat(78) + "\n\n";
writeFileSync(
  "public/THIRD_PARTY_NOTICES.txt",
  `Marshmemos Web includes the following third-party software.${rule}${[...sections, whisper].join(rule)}\n`,
);
console.log(`${sections.length} packages written to public/THIRD_PARTY_NOTICES.txt`);
