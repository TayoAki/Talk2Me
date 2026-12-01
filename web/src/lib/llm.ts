// Writing notes needs a language model. Marshmemos Web calls an
// OpenAI-compatible endpoint you choose (OpenAI, OpenRouter, Groq, a local
// Ollama or llama.cpp server...) straight from the browser. Only the
// transcript's text is sent, and only there. The key stays in this browser.
import type { Prompt } from "./core";

export interface LlmSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
}

const KEY = "marshmemos-web.llm";

export const loadLlm = (): LlmSettings => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<LlmSettings>;
    return { baseUrl: saved.baseUrl ?? "", apiKey: saved.apiKey ?? "", model: saved.model ?? "" };
  } catch {
    return { baseUrl: "", apiKey: "", model: "" };
  }
};

export const saveLlm = (settings: LlmSettings) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private windows may refuse storage; the settings last for this visit.
  }
};

export const llmReady = (s: LlmSettings) => s.baseUrl.trim() !== "" && s.model.trim() !== "";

/** Sends one prompt and returns the reply's text. */
export async function complete(settings: LlmSettings, prompt: Prompt): Promise<string> {
  const base = settings.baseUrl.trim().replace(/\/+$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (settings.apiKey.trim()) headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: settings.model.trim(),
      temperature: 0,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(
      `the AI endpoint answered ${response.status}: ${(await response.text()).slice(0, 200)}`,
    );
  }
  const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content;
  if (!text?.trim()) throw new Error("the AI endpoint returned nothing");
  return text;
}
