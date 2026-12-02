// A real-world mission: the brief, a check-in a day (did you do it, how easy
// was it, one line on how it went), and the way to finish: enough done, three
// more days once, or a skip with a reflection.
import { useCallback, useEffect, useState } from "react";
import { Check, Flag } from "lucide-react";
import { useHost } from "./host";
import { localMs } from "./rules";
import type { CheckIn, Lesson, MissionRecord, MissionSpec, MissionStatus } from "./types";
import { primary, secondary } from "./ui";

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

  const load = useCallback(async () => {
    const day = await host.rules.activityDay(localMs(host.now()));
    setToday(day);
    const rec = (await host.store.mission(lesson.number)) ?? null;
    const list = (await host.store.checkIns(lesson.number)).sort((a, b) => a.at - b.at);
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
  }, [host, lesson.number, spec.kind]);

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
              slot: kind.type === "count" ? slot : null,
              level: kind.type === "ladder" ? status.level : null,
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
            disabled={didIt === null || (didIt && ease === null)}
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
                {c.reflection ? ` · ${c.reflection}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
