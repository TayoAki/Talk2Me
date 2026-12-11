// The Stories track's writing steps: the story banks (lesson 15), building
// a story around its spark, details and point (17), linking it to new
// situations (18), and the optional, private reframing journal (19).
import { useCallback, useEffect, useState } from "react";
import { HeartHandshake, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useHost } from "./host";
import { sinceFor } from "./seasons";
import type { Lesson, Spark, StoryBank, StoryDraft, StoryEntry } from "./types";
import { ghost, primary, secondary } from "./ui";

export const BANKS: { bank: StoryBank; title: string; hint: string }[] = [
  {
    bank: "stakes",
    title: "High stakes",
    hint: "Times a lot hung on what happened next: a deadline, a decision, a risk.",
  },
  {
    bank: "vulnerable",
    title: "Vulnerable",
    hint: "Times you felt exposed, unsure or let down, and what you did.",
  },
  {
    bank: "funny",
    title: "Funny",
    hint: "Times something went sideways and you can laugh about it now.",
  },
];

const input = "w-full rounded-md border border-line-strong bg-background px-2.5 py-2 text-sm";

function useStories() {
  const host = useHost();
  const [entries, setEntries] = useState<StoryEntry[] | null>(null);
  const load = useCallback(async () => setEntries(await host.store.stories()), [host]);
  useEffect(() => {
    void load();
  }, [load]);
  return { entries, load };
}

/** Lesson 15: three banks of one-liners, vulnerable ones flagged. */
export function StoryBankStep({ onDone }: { onDone: () => void }) {
  const host = useHost();
  const { entries, load } = useStories();
  const [drafts, setDrafts] = useState<Record<StoryBank, string>>({
    stakes: "",
    vulnerable: "",
    funny: "",
  });
  const [sparks, setSparks] = useState<Spark[]>([]);
  useEffect(() => {
    void host.store.sparks().then((s) => setSparks(s.filter((x) => x.text).slice(0, 8)));
  }, [host]);

  if (!entries) return null;
  const add = async (bank: StoryBank, line: string) => {
    if (!line.trim()) return;
    await host.store.saveStory({
      bank,
      line: line.trim(),
      flag: bank === "vulnerable" ? null : undefined,
      at: host.now(),
    });
    setDrafts((d) => ({ ...d, [bank]: "" }));
    await load();
  };
  const inBank = (bank: StoryBank) => entries.filter((e) => e.bank === bank);
  const unflagged = inBank("vulnerable").some((e) => !e.flag);
  const ready = BANKS.every(({ bank }) => inBank(bank).length > 0) && !unflagged;

  return (
    <div className="space-y-5" data-story-bank>
      {sparks.length > 0 && (
        <details className="rounded-lg border border-line p-3 text-sm">
          <summary className="flex cursor-pointer items-center gap-1.5 font-medium">
            <Sparkles size={14} className="text-logo-primary" /> Borrow from your sparks
          </summary>
          <ul className="mt-2 space-y-2">
            {sparks.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 text-ink-2">{s.text}</span>
                {BANKS.map(({ bank, title }) => (
                  <button
                    key={bank}
                    type="button"
                    className={`${ghost} px-2 py-1 text-xs`}
                    onClick={() => setDrafts((d) => ({ ...d, [bank]: s.text }))}
                  >
                    {title}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </details>
      )}

      {BANKS.map(({ bank, title, hint }) => {
        const list = inBank(bank);
        return (
          <section
            key={bank}
            className="space-y-2 rounded-lg border border-line p-4"
            data-bank={bank}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-medium">{title}</h3>
              <span className="text-xs text-ink-3 tabular-nums">{list.length} of 3</span>
            </div>
            <p className="text-sm text-ink-2">{hint}</p>
            <ul className="space-y-1.5">
              {list.map((e) => (
                <li key={e.id} className="space-y-1.5 rounded-md bg-wash px-2.5 py-2 text-sm">
                  <div className="flex items-start gap-2">
                    <span className="min-w-0 flex-1">{e.line}</span>
                    <button
                      type="button"
                      className={`${ghost} px-1.5 py-0.5`}
                      aria-label="Remove story"
                      onClick={async () => {
                        await host.store.deleteStory(e.id!);
                        await load();
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  {bank === "vulnerable" && (
                    <div
                      className="flex flex-wrap gap-1.5"
                      role="radiogroup"
                      aria-label="Wound or scar"
                    >
                      {(
                        [
                          ["wound", "Still hurts (a wound)"],
                          ["scar", "Healed enough to tell (a scar)"],
                        ] as const
                      ).map(([flag, label]) => (
                        <button
                          key={flag}
                          type="button"
                          role="radio"
                          aria-checked={e.flag === flag}
                          onClick={async () => {
                            await host.store.saveStory({ ...e, flag });
                            await load();
                          }}
                          className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-xs ${e.flag === flag ? "border-logo-primary bg-logo-primary/15 font-medium" : "border-line-strong hover:bg-background"}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <form
              className="flex gap-2"
              onSubmit={(ev) => {
                ev.preventDefault();
                void add(bank, drafts[bank]);
              }}
            >
              <input
                value={drafts[bank]}
                onChange={(ev) => setDrafts((d) => ({ ...d, [bank]: ev.target.value }))}
                placeholder="One line you'd recognise later"
                aria-label={`Add a ${title.toLowerCase()} story`}
                className={input}
              />
              <button type="submit" className={secondary} disabled={!drafts[bank].trim()}>
                <Plus size={14} /> Add
              </button>
            </form>
          </section>
        );
      })}

      {unflagged && (
        <p className="text-sm text-ink-3">Mark each vulnerable story as a wound or a scar.</p>
      )}
      <button type="button" className={primary} disabled={!ready} onClick={onDone}>
        My banks are ready
      </button>
    </div>
  );
}

/** A story to work on: picked from the banks, or written here. */
function StoryPicker({
  entries,
  value,
  onChange,
  only,
}: {
  entries: StoryEntry[];
  value: number | null;
  onChange: (id: number | null) => void;
  only?: (e: StoryEntry) => boolean;
}) {
  const list = only ? entries.filter(only) : entries;
  if (list.length === 0) return null;
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-ink-3">Which story</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        className={input}
        data-story-picker
      >
        <option value="">Another story</option>
        {list.map((e) => (
          <option key={e.id} value={e.id}>
            {e.line}
          </option>
        ))}
      </select>
    </label>
  );
}

const emptyDraft = (lesson: number, at: number): StoryDraft => ({
  lesson,
  entry_id: null,
  spark: "",
  who: "",
  where: "",
  when: "",
  what: "",
  point: "",
  script: "",
  keywords: [],
  bridges: [
    { audience: "", sentence: "" },
    { audience: "", sentence: "" },
  ],
  at,
});

/** A first script from the parts, to edit into your own words. */
export function draftScript(d: StoryDraft) {
  const scene = [d.when, d.where].filter(Boolean).join(", ");
  return [
    scene && `${scene[0].toUpperCase()}${scene.slice(1)}.`,
    d.who && `${d.who}.`,
    d.what,
    d.spark,
    d.point,
  ]
    .filter(Boolean)
    .map((part) => String(part).trim())
    .join(" ");
}

/** Lesson 17: build the story around its spark, details and point. */
export function StoryBuildStep({ lesson, onDone }: { lesson: Lesson; onDone: () => void }) {
  const host = useHost();
  const { entries } = useStories();
  const [draft, setDraft] = useState<StoryDraft | null>(null);
  useEffect(() => {
    void (async () => {
      const since = await sinceFor(host, lesson.track);
      const mine = (await host.store.drafts()).find(
        (d) => d.lesson === lesson.number && d.at >= since,
      );
      if (mine) return setDraft(mine);
      // Start on the first story from the banks that's ready to tell.
      const first = (await host.store.stories()).find((e) => e.flag !== "wound");
      setDraft({ ...emptyDraft(lesson.number, host.now()), entry_id: first?.id ?? null });
    })();
  }, [host, lesson.number, lesson.track]);
  if (!entries || !draft) return null;
  const set = (patch: Partial<StoryDraft>) => setDraft({ ...draft, ...patch });
  const field = (key: keyof StoryDraft, label: string, hint: string, rows = 2) => (
    <label className="block space-y-1 text-sm">
      <span className="font-medium">{label}</span>
      <span className="block text-ink-3">{hint}</span>
      {rows === 1 ? (
        <input
          value={String(draft[key] ?? "")}
          onChange={(e) => set({ [key]: e.target.value })}
          className={input}
          data-field={key}
        />
      ) : (
        <textarea
          value={String(draft[key] ?? "")}
          onChange={(e) => set({ [key]: e.target.value })}
          rows={rows}
          className={input}
          data-field={key}
        />
      )}
    </label>
  );
  const ready = draft.spark.trim() && draft.point.trim() && draft.script.trim();
  return (
    <form
      className="space-y-4"
      data-story-build
      onSubmit={async (e) => {
        e.preventDefault();
        await host.store.saveDraft({ ...draft, at: host.now() });
        onDone();
      }}
    >
      <StoryPicker
        entries={entries}
        value={draft.entry_id}
        onChange={(id) => set({ entry_id: id })}
        only={(e) => e.flag !== "wound"}
      />
      <div className="space-y-3 rounded-lg border border-line p-4">
        <p className="text-sm font-medium text-ink-3">1. The spark</p>
        {field(
          "spark",
          "The moment it turns",
          "What you saw, heard or felt right then. Start close to it.",
        )}
      </div>
      <div className="grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-2">
        <p className="text-sm font-medium text-ink-3 sm:col-span-2">
          2. The details that put us there
        </p>
        {field("who", "Who", "Who was there, in a few words.", 1)}
        {field("where", "Where", "Somewhere we can picture.", 1)}
        {field("when", "When", "When it happened.", 1)}
        {field("what", "What led up to it", "Only what we need to follow the spark.", 2)}
      </div>
      <div className="space-y-3 rounded-lg border border-line p-4">
        <p className="text-sm font-medium text-ink-3">3. The point</p>
        {field(
          "point",
          "One sentence to end on",
          "What changed for you, or what you'd want someone to take away.",
        )}
      </div>
      <div className="space-y-2 rounded-lg border border-line p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-ink-3">4. Your script</p>
          <button
            type="button"
            className={`${ghost} text-xs`}
            onClick={() => set({ script: draftScript(draft) })}
          >
            Put the parts together
          </button>
        </div>
        <p className="text-sm text-ink-2">
          Two or three minutes read aloud. Then edit it until it sounds like you talking.
        </p>
        <textarea
          value={draft.script}
          onChange={(e) => set({ script: e.target.value })}
          rows={8}
          className={input}
          data-field="script"
        />
        <p className="text-xs text-ink-3">
          {draft.script.trim() ? draft.script.trim().split(/\s+/).length : 0} words
        </p>
      </div>
      <button type="submit" className={primary} disabled={!ready}>
        Save and record it
      </button>
    </form>
  );
}

/** Lesson 18: what the story is about, and a bridge into it for two situations. */
export function StoryLinkStep({ lesson, onDone }: { lesson: Lesson; onDone: () => void }) {
  const host = useHost();
  const { entries } = useStories();
  const [built, setBuilt] = useState<StoryDraft[]>([]);
  const [draft, setDraft] = useState<StoryDraft | null>(null);
  const [word, setWord] = useState("");
  useEffect(() => {
    void (async () => {
      const since = await sinceFor(host, lesson.track);
      const all = (await host.store.drafts()).filter((d) => d.at >= since);
      setBuilt(all.filter((d) => d.lesson !== lesson.number && d.script));
      const mine = all.find((d) => d.lesson === lesson.number);
      const from = all.find((d) => d.lesson !== lesson.number && d.script);
      setDraft(
        mine ?? {
          ...emptyDraft(lesson.number, host.now()),
          entry_id: from?.entry_id ?? null,
          point: from?.point ?? "",
        },
      );
    })();
  }, [host, lesson.number, lesson.track]);
  if (!entries || !draft) return null;
  const set = (patch: Partial<StoryDraft>) => setDraft({ ...draft, ...patch });
  const story =
    entries.find((e) => e.id === draft.entry_id)?.line ?? built[0]?.spark ?? "that story";
  const addWord = () => {
    const w = word.trim().toLowerCase();
    if (w && !draft.keywords.includes(w) && draft.keywords.length < 10)
      set({ keywords: [...draft.keywords, w] });
    setWord("");
  };
  const ready =
    draft.keywords.length >= 5 &&
    draft.bridges.every((b) => b.audience.trim() && b.sentence.trim());
  return (
    <form
      className="space-y-4"
      data-story-link
      onSubmit={async (e) => {
        e.preventDefault();
        await host.store.saveDraft({ ...draft, at: host.now() });
        onDone();
      }}
    >
      <StoryPicker
        entries={entries}
        value={draft.entry_id}
        onChange={(id) => set({ entry_id: id })}
        only={(e) => e.flag !== "wound"}
      />
      <div className="space-y-2 rounded-lg border border-line p-4">
        <p className="font-medium">What is it about?</p>
        <p className="text-sm text-ink-2">
          Five to ten single words: the themes someone might bring up that this story speaks to.
        </p>
        <div className="flex flex-wrap gap-1.5" data-keywords={draft.keywords.length}>
          {draft.keywords.map((k) => (
            <span
              key={k}
              className="inline-flex items-center gap-1 rounded-full bg-logo-primary/15 px-2.5 py-0.5 text-sm"
            >
              {k}
              <button
                type="button"
                aria-label={`Remove ${k}`}
                className="cursor-pointer text-ink-3 hover:text-text"
                onClick={() => set({ keywords: draft.keywords.filter((x) => x !== k) })}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={word}
            onChange={(e) => setWord(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addWord();
              }
            }}
            placeholder="patience, first jobs, trust…"
            aria-label="Add a word"
            className={input}
          />
          <button type="button" className={secondary} onClick={addWord} disabled={!word.trim()}>
            Add
          </button>
        </div>
        <p className="text-xs text-ink-3 tabular-nums">{draft.keywords.length} of 5 to 10</p>
      </div>

      {draft.bridges.map((b, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-line p-4" data-bridge={i}>
          <p className="font-medium">Situation {i + 1}</p>
          <input
            value={b.audience}
            onChange={(e) =>
              set({
                bridges: draft.bridges.map((x, j) =>
                  j === i ? { ...x, audience: e.target.value } : x,
                ),
              })
            }
            placeholder={i === 0 ? "A job interview" : "Catching up with a friend"}
            aria-label={`Situation ${i + 1}`}
            className={input}
          />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm text-ink-3">The sentence that leads into the story</span>
            <button
              type="button"
              className={`${ghost} text-xs`}
              onClick={() =>
                set({
                  bridges: draft.bridges.map((x, j) =>
                    j === i
                      ? {
                          ...x,
                          sentence: `When people talk about ${draft.keywords[i] ?? "this"}, I think of ${story.replace(/\.$/, "")}.`,
                        }
                      : x,
                  ),
                })
              }
            >
              Start it for me
            </button>
          </div>
          <textarea
            value={b.sentence}
            onChange={(e) =>
              set({
                bridges: draft.bridges.map((x, j) =>
                  j === i ? { ...x, sentence: e.target.value } : x,
                ),
              })
            }
            rows={2}
            aria-label={`Bridge sentence ${i + 1}`}
            className={input}
          />
        </div>
      ))}
      <p className="text-sm text-ink-3">
        If you like, tell the story out loud once after each bridge.
      </p>
      <button type="submit" className={primary} disabled={!ready}>
        Save the links
      </button>
    </form>
  );
}

const REFRAME_PROMPTS = [
  "What happened, in a sentence or two, as plainly as you can.",
  "What did it make you believe about yourself at the time?",
  "What do you know now that you didn't know then?",
  "What did it teach you, or leave you with, that you still use?",
  'Write the before and the after: "I used to think… Now I see…"',
];

/** Shown on every screen of the reframing journal. */
export function SupportNote({ onSkip }: { onSkip?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-wash p-3 text-sm" data-support role="note">
      <HeartHandshake size={18} className="mt-0.5 shrink-0 text-logo-primary" />
      <div className="space-y-1.5">
        <p>
          This is optional, and you can stop at any point; nothing is lost. If a memory brings up
          more than you want to handle alone, talk to someone you trust or a professional. If you're
          in crisis, contact your local emergency number or crisis line (in the US, call or text
          988).
        </p>
        {onSkip && (
          <button type="button" className={`${ghost} -ml-3`} onClick={onSkip}>
            Skip this lesson
          </button>
        )}
      </div>
    </div>
  );
}

/** Lesson 19: the private reframing journal. */
export function ReframeStep({ onDone, onSkip }: { onDone: () => void; onSkip: () => void }) {
  const host = useHost();
  const { entries, load } = useStories();
  const [entryId, setEntryId] = useState<number | null>(null);
  const [answers, setAnswers] = useState<string[]>(REFRAME_PROMPTS.map(() => ""));
  const [nowScar, setNowScar] = useState(false);
  useEffect(() => {
    const wound = entries?.find((e) => e.flag === "wound");
    if (wound && entryId === null) setEntryId(wound.id!);
  }, [entries, entryId]);
  if (!entries) return null;
  return (
    <form
      className="space-y-4"
      data-reframe
      onSubmit={async (e) => {
        e.preventDefault();
        await host.store.saveReframe({ entry_id: entryId, answers, at: host.now() });
        const entry = entries.find((x) => x.id === entryId);
        if (entry && nowScar) {
          await host.store.saveStory({ ...entry, flag: "scar" });
          await load();
        }
        onDone();
      }}
    >
      <SupportNote onSkip={onSkip} />
      <StoryPicker
        entries={entries}
        value={entryId}
        onChange={setEntryId}
        only={(e) => e.bank === "vulnerable"}
      />
      {REFRAME_PROMPTS.map((prompt, i) => (
        <label key={prompt} className="block space-y-1 text-sm">
          <span className="font-medium">{prompt}</span>
          <textarea
            value={answers[i]}
            onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))}
            rows={3}
            className={input}
            data-prompt={i}
          />
        </label>
      ))}
      <p className="text-xs text-ink-3">
        What you write here stays on this device and is never shared.
      </p>
      {entryId !== null && entries.find((e) => e.id === entryId)?.flag === "wound" && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={nowScar}
            onChange={(e) => setNowScar(e.target.checked)}
            className="h-4 w-4 accent-logo-primary"
          />
          This feels more like a scar now
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primary} disabled={!answers.some((a) => a.trim())}>
          Save privately and finish
        </button>
        <button type="button" className={ghost} onClick={onSkip}>
          Stop here
        </button>
      </div>
    </form>
  );
}
