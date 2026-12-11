// Practice: onboarding on first open, then Today (the next lesson, the
// streak, missions), the video library, progress, sparks and settings.
// Shared by the iPhone app and the Mac app.
import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CalendarCheck,
  Library as LibraryIcon,
  Lock,
  Settings,
  Sparkles,
} from "lucide-react";
import { Baseline } from "./Baseline";
import { LessonFlow } from "./LessonFlow";
import { useHost } from "./host";
import { lessonOf } from "./lessons";
import { Library } from "./Library";
import { Onboarding } from "./Onboarding";
import { planReminder, readPicture, type Picture } from "./picture";
import { ProgressView } from "./ProgressView";
import { SeatingContext, seatedLesson } from "./seating";
import { SettingsView } from "./SettingsView";
import { syncPractice } from "./sync";
import { Sparks } from "./Sparks";
import { Today } from "./Today";
import type { Lesson, PracticeSettings } from "./types";
import { primary } from "./ui";

type Tab = "today" | "library" | "progress" | "sparks" | "settings";

const TABS: { tab: Tab; label: string; icon: typeof Settings }[] = [
  { tab: "today", label: "Today", icon: CalendarCheck },
  { tab: "library", label: "Library", icon: LibraryIcon },
  { tab: "progress", label: "Progress", icon: BarChart3 },
  { tab: "sparks", label: "Sparks", icon: Sparkles },
  { tab: "settings", label: "Settings", icon: Settings },
];

/** Opening Practice syncs at most this often. */
const AUTO_SYNC_EVERY_MS = 2 * 60_000;
let lastAutoSync = 0;

export function PracticeApp() {
  const host = useHost();
  const [picture, setPicture] = useState<Picture | null>(null);
  const [tab, setTab] = useState<Tab>("today");
  const [composeSpark, setComposeSpark] = useState(false);
  const [openLesson, setOpenLessonState] = useState<number | null>(null);
  const [open, setOpen] = useState(true);
  // Coming back from a lesson shows Today only once it's read afresh.
  const setOpenLesson = (n: number | null) => {
    setPicture(null);
    setOpenLessonState(n);
  };

  const refresh = useCallback(async () => {
    if (host.access) setOpen((await host.access()).open);
    let p = await readPicture(host);
    // Practice from before onboarding existed carries on without it.
    if (!p.settings.onboarded && p.events.length > 0) {
      const settings = { ...p.settings, onboarded: true };
      await host.store.saveSettings(settings);
      p = { ...p, settings };
    }
    setPicture(p);
    void planReminder(host, p);
    // Then a sync, if a folder is set up, and the picture again if it brought anything.
    if (host.syncFolder && Date.now() - lastAutoSync > AUTO_SYNC_EVERY_MS) {
      lastAutoSync = Date.now();
      const folder = await host.syncFolder().catch(() => null);
      const result = folder ? await syncPractice(host, folder).catch(() => null) : null;
      if (result?.pulled) setPicture(await readPicture(host));
    }
  }, [host]);

  useEffect(() => {
    if (openLesson === null) void refresh();
  }, [refresh, openLesson, tab]);

  const saveSettings = async (s: PracticeSettings) => {
    await host.store.saveSettings(s);
    await refresh();
  };

  const lesson = openLesson === null ? null : lessonOf(openLesson);
  if (lesson) return <OpenLesson lesson={lesson} onBack={() => setOpenLesson(null)} />;
  if (!picture) return null;
  if (!open) {
    return (
      <div className="space-y-6" data-practice-locked>
        <div className="space-y-3 rounded-lg border border-logo-primary/40 bg-logo-primary/5 p-5">
          <p className="flex items-center gap-2 font-semibold">
            <Lock size={16} /> Practice needs a license
          </p>
          <p className="text-sm text-ink-2">
            Your free trial has ended. A lifetime license opens Practice again, along with the AI
            features. Your recordings, notes and progress are all still here.
          </p>
          {host.openLicense && (
            <button type="button" className={primary} onClick={() => host.openLicense?.()}>
              Buy or enter a license
            </button>
          )}
        </div>
        <SettingsView
          settings={picture.settings}
          onChange={saveSettings}
          onRestored={() => void refresh()}
        />
      </div>
    );
  }
  if (!picture.settings.onboarded) {
    return (
      <Onboarding
        settings={picture.settings}
        onDone={async (s) => {
          setTab("today");
          await saveSettings(s);
        }}
      />
    );
  }

  const go = (t: Tab) => {
    setComposeSpark(false);
    setTab(t);
  };

  return (
    <div className="space-y-5" data-practice-tab={tab}>
      <nav className="flex items-center gap-1" role="tablist" aria-label="Practice">
        {TABS.map(({ tab: t, label, icon: Icon }) => {
          const iconOnly = t === "settings";
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              aria-label={iconOnly ? "Practice settings" : undefined}
              title={iconOnly ? "Practice settings" : undefined}
              onClick={() => go(t)}
              data-tab={t}
              className={`flex min-w-0 cursor-pointer items-center gap-1.5 rounded-full py-1.5 text-sm ${iconOnly ? "ml-auto px-2" : "px-2.5 sm:px-3"} ${tab === t ? "bg-logo-primary/15 font-medium text-text" : "text-ink-3 hover:bg-wash hover:text-text"}`}
            >
              <Icon size={14} className={`shrink-0 ${iconOnly ? "" : "hidden sm:block"}`} />
              {!iconOnly && <span className="truncate">{label}</span>}
            </button>
          );
        })}
      </nav>

      {tab === "today" && (
        <Today
          picture={picture}
          onOpenLesson={setOpenLesson}
          onSpark={() => {
            setComposeSpark(true);
            setTab("sparks");
          }}
          onChanged={() => void refresh()}
        />
      )}
      {tab === "library" && <Library onToday={() => go("today")} />}
      {tab === "progress" && <ProgressView picture={picture} />}
      {tab === "sparks" && <Sparks composeFirst={composeSpark} />}
      {tab === "settings" && (
        <SettingsView
          settings={picture.settings}
          onChange={saveSettings}
          onRestored={() => void refresh()}
        />
      )}
    </div>
  );
}

/** A lesson, standing or seated as last chosen. */
function OpenLesson({ lesson, onBack }: { lesson: Lesson; onBack: () => void }) {
  const host = useHost();
  const [seated, setSeated] = useState<boolean | null>(null);
  useEffect(() => {
    void host.store.settings().then((s) => setSeated(!!s.seated));
  }, [host]);
  if (seated === null) return null;
  const set = (value: boolean) => {
    setSeated(value);
    void host.store.settings().then((s) => host.store.saveSettings({ ...s, seated: value }));
  };
  const shown = seatedLesson(lesson, seated);
  return (
    <SeatingContext.Provider value={{ seated, set }}>
      {shown.kind === "baseline" ? (
        <Baseline lesson={shown} onBack={onBack} />
      ) : (
        <LessonFlow lesson={shown} onBack={onBack} />
      )}
    </SeatingContext.Provider>
  );
}
