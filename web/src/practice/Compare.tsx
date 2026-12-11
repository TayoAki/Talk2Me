// Compare: the baseline beside the practice clip, the practice clip counted
// the same way, and what changed. The pace lesson adds each read's words per
// minute and gear; the facial-expression lesson shows the selfies before and
// after the warm-up side by side.
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { decodeAudio, frameLevels, speechIn, wordCount } from "./audio";
import { PhotoCoach } from "./coach/PhotoCoach";
import { currentSeason, seasonSince, seasonSpan } from "./seasons";
import { useHost } from "./host";
import { languageOf, ownGear, type PaceScale } from "./languages";
import { GEARS, lookForSound } from "./lessons";
import { ModeSwitch, Player } from "./Player";
import { ReviewPanel } from "./Review";
import type { Lesson, Pace, Photo, PlayMode, Review, Video } from "./types";
import { primary } from "./ui";

interface Read {
  title: string;
  pace: Pace;
}

function PaceTable({
  reads,
  guess,
  own,
  note,
}: {
  reads: Read[];
  guess: number | null;
  /** Gears on your own scale, or none shown (null) until there is one. */
  own: PaceScale | null | undefined;
  note: string | null;
}) {
  // English speech sets the usual gears; another language uses your own
  // scale once lesson 3's reads have set it.
  const gearOf = (r: Read) =>
    own === undefined ? r.pace.gear : own === null ? null : ownGear(r.pace.words_per_minute, own);
  const showGear = own !== null;
  return (
    <div className="space-y-2" data-pace>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-ink-3">
          <tr>
            <th className="py-1 font-normal">Read</th>
            <th className="py-1 text-right font-normal">Time</th>
            <th className="py-1 text-right font-normal">Words/min</th>
            {showGear && <th className="py-1 text-right font-normal">Gear</th>}
          </tr>
        </thead>
        <tbody>
          {reads.map((r) => (
            <tr key={r.title} className="border-t border-line" data-read={r.title}>
              <td className="py-1.5">{r.title}</td>
              <td className="py-1.5 text-right tabular-nums">
                {(r.pace.speaking_ms / 1000).toFixed(1)} s
              </td>
              <td className="py-1.5 text-right tabular-nums">
                {Math.round(r.pace.words_per_minute)}
              </td>
              {showGear && (
                <td
                  className="py-1.5 text-right font-semibold tabular-nums"
                  data-gear={gearOf(r) ?? ""}
                >
                  {gearOf(r) ?? "–"}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {guess !== null && reads[0] && gearOf(reads[0]) != null && (
        <p className="text-sm text-ink-2">
          You guessed gear {guess}; your natural read came out at gear {gearOf(reads[0])}.
        </p>
      )}
      {note && (
        <p className="text-sm text-ink-3" data-pace-note>
          {note}
        </p>
      )}
    </div>
  );
}

function PhotoGrid({ lesson, photos }: { lesson: Lesson; photos: Photo[] }) {
  const host = useHost();
  const [urls, setUrls] = useState<Record<number, string>>({});
  useEffect(() => {
    let made: string[] = [];
    void Promise.all(
      photos.map(async (p) => [p.id!, await host.store.photoBlob(p.id!)] as const),
    ).then((pairs) => {
      const next: Record<number, string> = {};
      for (const [id, blob] of pairs) if (blob) next[id] = URL.createObjectURL(blob);
      made = Object.values(next);
      setUrls(next);
    });
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [host.store, photos]);
  const cards = lesson.stretch?.kind === "photos" ? lesson.stretch.cards : [];
  const of = (phase: Photo["phase"], card: number) =>
    photos.filter((p) => p.phase === phase && p.card === card).sort((a, b) => b.at - a.at)[0];
  const pairs = cards.map((c, i) => ({
    title: c.title,
    before: of("cold", i)?.id,
    after: of("warm", i)?.id,
  }));
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto" data-photo-grid>
        <table className="text-xs">
          <thead>
            <tr>
              <th />
              {cards.map((c) => (
                <th key={c.title} className="px-1 pb-1 font-normal text-ink-3">
                  {c.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(["cold", "warm"] as const).map((phase) => (
              <tr key={phase}>
                <th className="pr-2 text-right font-normal text-ink-3">
                  {phase === "cold" ? "Before" : "After"}
                </th>
                {cards.map((c, i) => {
                  const p = of(phase, i);
                  return (
                    <td key={c.title} className="p-1">
                      {p && urls[p.id!] ? (
                        <img
                          src={urls[p.id!]}
                          alt={`${c.title}, ${phase === "cold" ? "before" : "after"}`}
                          className="h-20 w-16 rounded object-cover"
                        />
                      ) : (
                        <div className="h-20 w-16 rounded bg-wash" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pairs.some((p) => p.before !== undefined || p.after !== undefined) && (
        <PhotoCoach pairs={pairs} />
      )}
    </div>
  );
}

/** Before and after, one count per line. */
function Delta({ before, after }: { before?: Review; after: Review }) {
  const names = Object.keys(after.counts);
  const measured = [
    ...new Set([...Object.keys(before?.measures ?? {}), ...Object.keys(after.measures ?? {})]),
  ];
  return (
    <div className="space-y-2 rounded-lg border border-line p-4" data-delta>
      <p className="font-medium">What changed</p>
      <table className="w-full text-sm">
        <thead className="text-xs text-ink-3" data-delta-head>
          <tr>
            <th className="py-1 font-normal" />
            <th className="py-1 text-right font-normal">Before</th>
            <th />
            <th className="py-1 text-right font-normal">After</th>
          </tr>
        </thead>
        <tbody>
          {names.map((n) => (
            <tr key={n} className="border-t border-line">
              <td className="py-1">{n}</td>
              <td className="py-1 text-right tabular-nums">{before?.counts[n] ?? "–"}</td>
              <td className="px-2 text-ink-3">→</td>
              <td className="py-1 text-right font-semibold tabular-nums">{after.counts[n]}</td>
            </tr>
          ))}
          {measured.map((n) => (
            <tr key={n} className="border-t border-line" data-measured-row={n}>
              <td className="py-1 text-ink-2">Coach: {n}</td>
              <td className="py-1 text-right tabular-nums">{before?.measures?.[n] ?? "–"}</td>
              <td className="px-2 text-ink-3">→</td>
              <td className="py-1 text-right font-semibold tabular-nums">
                {after.measures?.[n] ?? "–"}
              </td>
            </tr>
          ))}
          <tr className="border-t border-line">
            <td className="py-1">Your rating</td>
            <td className="py-1 text-right tabular-nums" data-before-guess>
              {before?.guess ?? "–"}
            </td>
            <td className="px-2 text-ink-3">→</td>
            <td className="py-1 text-right font-semibold tabular-nums" data-after-guess>
              {after.guess}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Which gears lesson 3 shows: English's, your own scale, or none until your
 * slow and fast reads set one (and then it's saved). */
async function scaleFor(
  host: ReturnType<typeof useHost>,
  reads: Read[],
): Promise<{ own: PaceScale | null | undefined; note: string | null }> {
  const settings = await host.store.settings();
  const language = languageOf(settings.language);
  if (language.code === "en") return { own: undefined, note: null };
  if (settings.pace_scale) {
    return {
      own: settings.pace_scale,
      note: "These gears are on your own scale, set by your first slow and fast reads.",
    };
  }
  const wpm = (title: string) => reads.find((r) => r.title === title)?.pace.words_per_minute;
  const slow = wpm("Slow");
  const fast = wpm("Fast");
  const set = !!slow && !!fast && fast > slow;
  if (set) await host.store.saveSettings({ ...settings, pace_scale: { slow, fast } });
  return {
    own: null,
    note: `The gears are set from English speech, so they're hidden for ${language.name}. ${
      set
        ? "These reads now set your own scale: next time, your slow read is gear 1 and your fast read gear 10."
        : "Read it slow and fast again to set your own scale."
    }`,
  };
}

interface Season {
  n: number;
  video: Video;
  /** That season's first Look Back at this lesson, if it got that far. */
  review?: Review;
}

function SeasonSwitch({
  current,
  earlier,
  against,
  onChange,
}: {
  current: number;
  earlier: number[];
  against: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-1" data-season-switch>
      <p className="text-xs text-ink-3">Compare today with</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which baseline">
        {[current, ...[...earlier].reverse()].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={against === n}
            className={`rounded-full border px-3 py-1 text-sm ${against === n ? "border-logo-primary bg-logo-primary/10 font-medium" : "border-line text-ink-2 hover:bg-wash"}`}
            onClick={() => onChange(n)}
            data-season-option={n}
          >
            {n === current ? `This season (${n})` : `Season ${n}`}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Compare({
  lesson,
  baseline,
  nextLabel,
  onDone,
}: {
  lesson: Lesson;
  baseline: Video | undefined;
  nextLabel: string;
  onDone: () => void;
}) {
  const host = useHost();
  const [stretch, setStretch] = useState<Video | undefined>();
  const [blobs, setBlobs] = useState<{ before?: Blob; after?: Blob }>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [before, setBefore] = useState<Review | undefined>();
  const [after, setAfter] = useState<Review | undefined>();
  const [reads, setReads] = useState<Read[] | null>(null);
  const [paceScale, setPaceScale] = useState<{
    own: PaceScale | null | undefined;
    note: string | null;
  }>({ own: undefined, note: null });
  const [mode, setMode] = useState<PlayMode>(lesson.look?.modes[0] ?? "normal");
  /** The seasons whose baseline today's practice can be compared with. */
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [season, setSeason] = useState(1);
  const [against, setAgainst] = useState<number | null>(null);
  const spec = lesson.stretch;

  useEffect(() => {
    void (async () => {
      const settings = await host.store.settings();
      const since = seasonSince(settings, lesson.track);
      const clips = (await host.store.videos(lesson.number)).filter(
        (v) => v.kind === "stretch" && v.created_at >= since,
      );
      const latest = clips.find((v) => v.status === "complete") ?? clips[0];
      setStretch(latest);
      setBlobs({
        before: baseline ? await host.store.videoBlob(baseline.id) : undefined,
        after: latest ? await host.store.videoBlob(latest.id) : undefined,
      });
      setPhotos((await host.store.photos(lesson.number)).filter((p) => p.at >= since));
      const reviews = (await host.store.reviews(lesson.number)).filter((r) => r.phase === "before");
      setBefore(reviews.filter((r) => r.at >= since).pop());
      // A track in its second season or later can also compare with the
      // baselines and counts of the seasons before.
      const now = currentSeason(settings, lesson.track);
      if (!baseline || now < 2) return;
      const baselines = (await host.store.videos(baseline.lesson)).filter(
        (v) => v.kind === "baseline",
      );
      const earlier: Season[] = [];
      for (let n = 1; n < now; n++) {
        const { from, to } = seasonSpan(settings, lesson.track, n);
        const within = baselines.filter((v) => v.created_at >= from && v.created_at < to);
        const video = within.find((v) => v.status === "complete") ?? within[0];
        if (!video) continue;
        earlier.push({
          n,
          video,
          review: reviews.filter((r) => r.at >= from && r.at < to).pop(),
        });
      }
      setSeasons(earlier);
      setSeason(now);
      setAgainst(now);
    })();
  }, [baseline, host.store, lesson.number, lesson.track]);

  // Switching the baseline to an earlier season's.
  const chosen = seasons.find((x) => x.n === against);
  const [earlierBlob, setEarlierBlob] = useState<Blob | undefined>();
  useEffect(() => {
    if (!chosen) return setEarlierBlob(undefined);
    void host.store.videoBlob(chosen.video.id).then(setEarlierBlob);
  }, [chosen, host.store]);
  const beforeReview = chosen ? chosen.review : before;

  // Pace: each card's read, trimmed of silence, against the passage's words.
  useEffect(() => {
    if (!spec || spec.kind !== "cards" || !spec.pace || !blobs.after || !stretch) return;
    void (async () => {
      try {
        const { samples, rate } = await decodeAudio(blobs.after!);
        const levels = frameLevels(samples, rate);
        const marks = stretch.marks ?? [0];
        const words = wordCount(spec.script ?? "");
        const out: Read[] = [];
        for (const [i, c] of spec.cards.entries()) {
          const from = marks[i] ?? 0;
          const to = marks[i + 1] ?? stretch.duration_ms;
          const pace = await host.rules.pace(words, speechIn(levels, from, to), GEARS);
          out.push({ title: c.title, pace });
        }
        setPaceScale(await scaleFor(host, out));
        setReads(out);
      } catch {
        setReads([]);
      }
    })();
  }, [blobs.after, host, spec, stretch]);

  // With either recording sound only, the sound-off pass is dropped.
  const look =
    lesson.look &&
    lookForSound(
      lesson.look,
      baseline?.audio_only || stretch?.audio_only || chosen?.video.audio_only,
    );
  const shown = look && !look.modes.includes(mode) ? look.modes[0] : mode;
  return (
    <div className="space-y-4" data-compare>
      {spec?.kind === "photos" ? (
        <PhotoGrid lesson={lesson} photos={photos} />
      ) : (
        <>
          {seasons.length > 0 && against !== null && (
            <SeasonSwitch
              current={season}
              earlier={seasons.map((x) => x.n)}
              against={against}
              onChange={setAgainst}
            />
          )}
          {look && <ModeSwitch modes={look.modes} mode={shown} onChange={setMode} />}
          <div className="grid grid-cols-2 gap-3" data-compare-players>
            <Player
              blob={chosen ? earlierBlob : blobs.before}
              mode={shown}
              label={chosen ? `Before: your Season ${chosen.n} baseline` : "Before: your baseline"}
            />
            <Player blob={blobs.after} mode={shown} label="After: today's practice" />
          </div>
        </>
      )}
      {reads && reads.length > 0 && (
        <PaceTable
          reads={reads}
          guess={beforeReview?.guess ?? null}
          own={paceScale.own}
          note={paceScale.note}
        />
      )}
      {after ? (
        <>
          <Delta before={beforeReview} after={after} />
          <button type="button" className={primary} onClick={onDone}>
            {nextLabel} <ArrowRight size={14} />
          </button>
        </>
      ) : (
        look && (
          <div className="rounded-lg border border-line p-4">
            <p className="mb-3 font-medium">Now count the practice the same way</p>
            <ReviewPanel
              look={{ ...look, modes: spec?.kind === "photos" ? ["normal"] : look.modes }}
              blob={spec?.kind === "photos" ? undefined : blobs.after}
              label="Today's practice"
              saveLabel="Save the comparison"
              hidePlayer
              durationMs={stretch?.duration_ms}
              onSave={async (r) => {
                const review: Review = {
                  lesson: lesson.number,
                  phase: "after",
                  video_id: stretch?.id ?? null,
                  ...r,
                  at: host.now(),
                };
                await host.store.addReview(review);
                setAfter(review);
              }}
            />
          </div>
        )
      )}
    </div>
  );
}
