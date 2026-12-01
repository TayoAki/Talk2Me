// A stand-in for an OpenAI-compatible AI endpoint, for CI where no language
// model runs: it answers note prompts with a plain note built from the
// transcript it was sent, so the tests check Marshmemos Web's plumbing, not a
// model's writing.
//   node tests/stub-llm.mjs [port]   (default 8097)
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 8097);

const note = (prompt) => {
  const transcript = /<transcript>\n([\s\S]*?)\n<\/transcript>/.exec(prompt)?.[1];
  if (!transcript) return prompt;
  const said = transcript
    .split("\n")
    .map((l) => l.replace(/^\[\d+:\d+\]\s*/, "").trim())
    .filter(Boolean);
  return [
    "# Test note",
    "",
    "## Summary",
    said[0] ?? "",
    "",
    "## Notes",
    ...said.map((l) => `- ${l}`),
    "",
    "## Action items",
    `- [ ] ${said[0] ?? ""}`,
  ].join("\n");
};

createServer((req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end('{"status":"ok"}');
  }
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    const { messages = [] } = JSON.parse(body || "{}");
    const user = messages.findLast((m) => m.role === "user")?.content ?? "";
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: note(user) } }] }));
  });
}).listen(port, () => console.log(`stub AI endpoint on http://127.0.0.1:${port}`));
