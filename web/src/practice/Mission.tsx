// A real-world mission: the brief, a check-in a day (did you do it, how easy
// was it, one line on how it went), and the way to finish: enough done, three
// more days once, or a skip with a reflection.
import { useCallback, useEffect, useState } from "react";
import { Check, Flag } from "lucide-react";
import { useHost } from "./host";
import { sinceFor } from "./seasons";
import { localMs } from "./rules";
import type { CheckIn, Lesson, MissionRecord, MissionSpec, MissionStatus, Track } from "./types";
import { primary, secondary } from "./ui";

const NO_TRAP = "None today";

/** Other ways to do a mission when there's no one around, by track. */
const ALTERNATIVES: Partial<Record<Track, string[]>> = {
  body: [
    "A video call counts: look at the camera while you talk, and at their eyes while you listen.",
    "A short exchange with shop staff, a barista or a receptionist is enough for one day.",
    "No one at all today? Hold the lens for a minute while you talk to the camera, and say so in your check-in.",
  ],
  bridge: [
    "Shop staff, a barista, a receptionist or a neighbour all count.",
    "A class, a club or a queue gives you people to greet without planning it.",
    "A video call with someone you don't know well, like a work call, counts for the conversation step.",
  ],
  stories: [
    "A message or a voice note counts: give one true detail instead of a one-word answer.",
    "A video call with a friend or family member counts.",
  ],
  listening: [
    "A video call counts: their words, pace and face are all there on the screen.",
    "Voice notes from friends: listen once for the words, then again for how they're said.",
    "No one to talk to today? An interview or a podcast with two people talking works for noticing.",
  ],
};

export function MissionView({ lesson, onFinish }: { lesson: Lesson; onFinish: () => void }) {
  const host = useHost();
  const spec = lesson.mission as MissionSpec;
  const [record, setRecord] = useState<MissionRecord | null | undefined>(undefined);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [status, setStatus] = useState<MissionStatus | null>(null);
  const [today, setToday] = useState(0);
  const [didIt, setDidIt] = useState<boolean | null>(null);
  const [ease, setEase] = useState<number | null>(null);
  const [slot, setSlot] = useState<string>("");
  const [reflection, setReflection] = useState("");
  const [skipNote, setSkipNote] = useState("");
  const [person, setPerson] = useState(spec.people?.[0] ?? "");
  const [trap, setTrap] = useState<string | null>(null);
  const [spark, setSpark] = useState("");

  const load = useCallback(async () => {
    const day = await host.rules.activityDay(localMs(host.now()));
    setToday(day);
    const rec = (await host.store.mission(lesson.number)) ?? null;
    const since = await sinceFor(host, lesson.track);
    let list = (await host.store.checkIns(lesson.number))
      .filter((c) => c.at >= since)
      .sort((a, b) => a.at - b.at);
    // The spark-collecting week: a day counts when it has a spark, kept here
    // or in the Sparks tab.
    if (rec && spec.fromSparks) {
      const fromSparks: CheckIn[] = [];
      for (const spark of await host.store.sparks()) {
        const sparkDay = await host.rules.activityDay(localMs(spark.at));
        if (sparkDay < rec.started_on || fromSparks.some((c) => c.day === sparkDay)) continue;
        fromSparks.push({
          lesson: lesson.number,
          day: sparkDay,
          did_it: true,
          reflection: spark.text,
          at: spark.at,
        });
      }
      list = [...list, ...fromSparks.filter((c) => !list.some((x) => x.day === c.day))].sort(
        (a, b) => a.at - b.at,
      );
    }
    setRecord(rec);
    setCheckIns(list);
    if (rec) {
      const s = await host.rules.missionStatus(
        {
          kind: spec.kind,
          started_on: rec.started_on,
          extra_days: rec.extra_days,
          skipped: rec.skipped,
          passed_by_choice: rec.passed_by_choice,
        },
        list,
        day,
      );
      setStatus(s);
      setSlot(s.slots_left[0] ?? "");
    }
  }, [host, lesson.number, spec.kind, spec.fromSparks]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (patch: Partial<MissionRecord>) => {
    if (!record) return;
    await host.store.setMission({ ...record, ...patch });
    await load();
  };

  if (record === undefined) return null;
  if (record === null) {
    return (
      <div className="space-y-4 rounded-lg border border-line p-4" data-mission-brief>
        <p className="flex items-center gap-2 font-medium">
          <Flag size={16} /> The mission
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {spec.brief.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        {spec.steps && (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-2">
            {spec.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        )}
        <button
          type="button"
          className={primary}
          onClick={async () => {
            await host.store.setMission({
              lesson: lesson.number,
              started_on: today,
              extra_days: 0,
              skipped: false,
              passed_by_choice: [],
            });
            await load();
          }}
        >
          Start the mission
        </button>
      </div>
    );
  }
  if (!status) return null;

  const kind = spec.kind;
  const heading =
    kind.type === "daily"
      ? `Day ${Math.min(status.day_number, kind.days + record.extra_days)} of ${kind.days + record.extra_days}`
      : kind.type === "count"
        ? `${status.done} of ${status.total} conversations`
        : status.level !== null && status.level <= kind.levels.length
          ? `Step ${status.level} of ${kind.levels.length}: ${kind.levels[status.level - 1]}`
          : "Every step passed";
  const stepHelp =
    kind.type === "ladder" && status.level !== null ? spec.steps?.[status.level - 1] : undefined;

  return (
    <div className="space-y-4" data-mission={status.done}>
      <div className="space-y-2 rounded-lg border border-line p-4">
        <p className="text-xs text-ink-3">Mission</p>
        <p className="text-lg font-semibold" data-mission-heading>
          {heading}
        </p>
        {stepHelp && <p className="text-sm text-ink-2">{stepHelp}</p>}
        {kind.type === "daily" && spec.steps && (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-2">
            {spec.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        )}
        <p className="text-sm text-ink-3">
          {status.done} done · {status.enough} needed to finish
          {status.top_trap && ` · Your #1 trap: ${status.top_trap}`}
        </p>
      </div>

      {spec.reference && (
        <details className="rounded-lg border border-line p-4 text-sm">
          <summary className="cursor-pointer font-medium">{spec.reference.title}</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {spec.reference.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </details>
      )}

      {!spec.fromSparks && ALTERNATIVES[lesson.track] && (
        <details className="rounded-lg border border-line p-4 text-sm" data-alternatives>
          <summary className="cursor-pointer font-medium">No one to practise with today?</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {ALTERNATIVES[lesson.track]!.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </details>
      )}

      {status.can_finish ? (
        <div
          className="space-y-3 rounded-lg border border-logo-primary/40 bg-logo-primary/5 p-4"
          data-can-finish
        >
          <p className="font-medium">You've done enough to finish this lesson.</p>
          <button type="button" className={primary} onClick={onFinish}>
            Write your One Thing
          </button>
        </div>
      ) : spec.fromSparks && !status.checked_in_today ? (
        <form
          className="space-y-3 rounded-lg border border-line p-4"
          data-spark-checkin
          onSubmit={async (e) => {
            e.preventDefault();
            if (!spark.trim()) return;
            const at = host.now();
            await host.store.addSpark({ text: spark.trim(), has_audio: false, emotion: null, at });
            await host.store.logEvent({ name: "spark", at, day: today });
            setSpark("");
            await load();
          }}
        >
          <p className="font-medium">{spec.question}</p>
          <textarea
            value={spark}
            onChange={(e) => setSpark(e.target.value)}
            rows={2}
            placeholder="The moment, in a line, while it's fresh"
            aria-label="Today's spark"
            className="w-full rounded-md border border-line-strong bg-background p-2 text-sm"
          />
          <button type="submit" className={primary} disabled={!spark.trim()}>
            Keep this spark
          </button>
        </form>
      ) : status.checked_in_today ? (
        <p
          className="flex items-center gap-2 rounded-lg border border-line p-4 text-sm"
          data-checked-in
        >
          <Check size={16} className="text-logo-primary" /> Checked in today. Come back tomorrow.
        </p>
      ) : (
        <form
          className="space-y-3 rounded-lg border border-line p-4"
          data-check-in
          onSubmit={async (e) => {
            e.preventDefault();
            if (didIt === null) return;
            await host.store.addCheckIn({
              lesson: lesson.number,
              day: today,
              did_it: didIt,
              ease: ease,
              slot: kind.type === "count" ? slot : spec.people ? person : null,
              level: kind.type === "ladder" ? status.level : null,
              trap: spec.traps && trap && trap !== NO_TRAP ? trap : null,
              reflection,
              at: host.now(),
            });
            await host.store.logEvent({
              name: "mission_checkin",
              lesson: lesson.number,
              at: host.now(),
              day: today,
            });
            setDidIt(null);
            setEase(null);
            setTrap(null);
            setReflection("");
            await load();
          }}
        >
          <p className="font-medium">{spec.question}</p>
          <div className="flex gap-2">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                type="button"
                className={didIt === v ? primary : secondary}
                aria-pressed={didIt === v}
                onClick={() => setDidIt(v)}
              >
                {v ? "Yes" : "Not today"}
              </button>
            ))}
          </div>
          {spec.people && (
            <label className="block space-y-1 text-sm">
              <span className="text-ink-3">Who with</span>
              <select
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                className="w-full rounded-md border border-line-strong bg-background p-2"
              >
                {spec.people.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          )}
          {spec.traps && (
            <fieldset className="space-y-1" data-traps>
              <legend className="text-sm text-ink-3">Which trap pulled you away today?</legend>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Listening trap">
                {[...spec.traps, NO_TRAP].map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={trap === t}
                    onClick={() => setTrap(t)}
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-sm ${trap === t ? "border-logo-primary bg-logo-primary/15 font-medium" : "border-line-strong hover:bg-wash"}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {kind.type === "count" && status.slots_left.length > 0 && (
            <label className="block space-y-1 text-sm">
              <span className="text-ink-3">Who with</span>
              <select
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="w-full rounded-md border border-line-strong bg-background p-2"
              >
                {status.slots_left.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
          {didIt && (
            <fieldset className="space-y-1">
              <legend className="text-sm text-ink-3">How easy was it?</legend>
              <div className="flex gap-1" role="radiogroup" aria-label="How easy was it?">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={ease === n}
                    onClick={() => setEase(n)}
                    className={`h-9 w-9 cursor-pointer rounded-md border text-sm ${ease === n ? "border-logo-primary bg-logo-primary text-white" : "border-line-strong hover:bg-wash"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <label className="block space-y-1 text-sm">
            <span className="text-ink-3">One line on how it went</span>
            <input
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              className="w-full rounded-md border border-line-strong bg-background p-2"
            />
          </label>
          <button
            type="submit"
            className={primary}
            disabled={didIt === null || (didIt && ease === null) || (!!spec.traps && trap === null)}
          >
            Check in
          </button>
        </form>
      )}

      {status.can_extend && (
        <button type="button" className={secondary} onClick={() => void save({ extra_days: 3 })}>
          Add 3 more days
        </button>
      )}
      {status.can_pass_by_choice && status.level !== null && (
        <button
          type="button"
          className={secondary}
          onClick={() =>
            void save({ passed_by_choice: [...record.passed_by_choice, status.level!] })
          }
        >
          Move on to the next step
        </button>
      )}

      {!status.can_finish && (
        <details className="rounded-lg border border-line p-4 text-sm">
          <summary className="cursor-pointer">Finish early with a reflection</summary>
          <div className="mt-2 space-y-2">
            <textarea
              value={skipNote}
              onChange={(e) => setSkipNote(e.target.value)}
              rows={2}
              placeholder="What got in the way, and what you'd do differently"
              className="w-full rounded-md border border-line-strong bg-background p-2"
            />
            <button
              type="button"
              className={secondary}
              disabled={!skipNote.trim()}
              onClick={() => void save({ skipped: true, skip_reflection: skipNote.trim() })}
            >
              Finish the mission
            </button>
          </div>
        </details>
      )}

      {checkIns.length > 0 && (
        <ul className="space-y-1 text-sm" data-history>
          {checkIns.map((c) => (
            <li key={c.id} className="flex gap-2 text-ink-2">
              <span className="w-24 shrink-0 text-ink-3">
                {new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric" }).format(
                  c.at,
                )}
              </span>
              <span>
                {c.did_it ? `Done${c.ease ? `, ease ${c.ease}/5` : ""}` : "Not today"}
                {c.slot ? ` · ${c.slot}` : ""}
                {c.trap ? ` · ${c.trap}` : ""}
                {c.reflection ? ` · ${c.reflection}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
