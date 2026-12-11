// Practice settings: the daily reminder and weekly goal, what you're
// working towards, and your data: how much is kept, a backup to move it
// between the Mac and the iPhone, and deleting everything.
import { useEffect, useRef, useState } from "react";
import { Bell, HardDrive, Trash2, Upload } from "lucide-react";
import { backupName, makeBackup, readBackup, type BackupSummary } from "./backup";
import { useHost, type ReminderPermission } from "./host";
import { PRACTICE_LANGUAGES, languageOf } from "./languages";
import { megabytes } from "./Library";
import { ModelManager } from "./coach/ModelManager";
import { SyncSection } from "./SyncSection";
import { DEFAULT_REMINDER, GOALS, WEEKLY_GOALS } from "./options";
import type { Dump } from "./store";
import type { PracticeSettings } from "./types";
import { ghost, primary, secondary } from "./ui";

export function ReminderNote({ permission }: { permission: ReminderPermission | null }) {
  const host = useHost();
  if (!host.reminders) {
    return (
      <p className="text-xs text-ink-3" data-reminder-note="unsupported">
        Reminders come from the Mac and iPhone apps. Here, Today shows a nudge after 8 p.m. when
        your streak is at risk.
      </p>
    );
  }
  if (permission === "denied") {
    return (
      <p className="text-xs text-ink-3" data-reminder-note="denied">
        Notifications are off for Marshmemos. Turn them on in{" "}
        {host.platform === "iphone" ? "Settings" : "System Settings"}, Notifications. Until then,
        Today shows a nudge after 8 p.m. when your streak is at risk.
      </p>
    );
  }
  if (host.platform === "mac" || host.platform === "desktop") {
    return (
      <p className="text-xs text-ink-3">
        The reminder shows while Marshmemos is running, in the menu bar or open.
      </p>
    );
  }
  return null;
}

export function SettingsView({
  settings,
  onChange,
  onRestored,
}: {
  settings: PracticeSettings;
  onChange: (s: PracticeSettings) => Promise<void>;
  onRestored: () => void;
}) {
  const host = useHost();
  const [bytes, setBytes] = useState<number | null>(null);
  const [permission, setPermission] = useState<ReminderPermission | null>(null);
  const [atLogin, setAtLogin] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<{ dump: Dump; summary: BackupSummary } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void host.store.usage().then(setBytes);
    void host.reminders?.permission().then(setPermission);
    void host.launchAtLogin?.get().then(setAtLogin);
  }, [host]);

  const setReminder = async (time: string | null) => {
    if (time && host.reminders && permission !== "granted") {
      const ok = await host.reminders.request();
      setPermission(ok ? "granted" : "denied");
    }
    await onChange({ ...settings, reminder: time });
  };

  const backUp = async () => {
    setBusy("backup");
    setMessage(null);
    try {
      const at = host.now();
      const blob = await makeBackup(host.store, at);
      const result = await host.saveFile(backupName(at), blob);
      if (result === "saved") setMessage(`Backup saved (${megabytes(blob.size)}).`);
    } catch (e) {
      setMessage(`The backup didn't save: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    try {
      setRestoring(await readBackup(file));
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const restore = async () => {
    if (!restoring) return;
    setBusy("restore");
    try {
      await host.store.restore(restoring.dump);
      setRestoring(null);
      setMessage("Restored. Everything from the backup is on this device now.");
      setBytes(await host.store.usage());
      onRestored();
    } catch (e) {
      setMessage(`The restore didn't finish: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-6" data-practice-settings>
      <div className="space-y-3 rounded-lg border border-line p-4">
        <h3 className="flex items-center gap-2 font-medium">
          <Bell size={15} /> Reminder
        </h3>
        {host.reminders && (
          <>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Remind me to practise</span>
              <input
                type="checkbox"
                role="switch"
                checked={settings.reminder !== null}
                onChange={(e) => void setReminder(e.target.checked ? DEFAULT_REMINDER : null)}
                className="h-4 w-4 accent-logo-primary"
                data-reminder-toggle
              />
            </label>
            {settings.reminder !== null && (
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>At</span>
                <input
                  type="time"
                  value={settings.reminder}
                  onChange={(e) => e.target.value && void setReminder(e.target.value)}
                  className="rounded-md border border-line-strong bg-background px-2 py-1"
                  data-reminder-time
                />
              </label>
            )}
          </>
        )}
        <ReminderNote permission={permission} />
        {host.launchAtLogin && atLogin !== null && (
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Open Marshmemos at login</span>
            <input
              type="checkbox"
              role="switch"
              checked={atLogin}
              onChange={async (e) => {
                await host.launchAtLogin!.set(e.target.checked);
                setAtLogin(e.target.checked);
              }}
              className="h-4 w-4 accent-logo-primary"
            />
          </label>
        )}
        <fieldset className="space-y-1 text-sm">
          <legend>Days a week to aim for</legend>
          <div className="flex gap-1.5" role="radiogroup">
            {WEEKLY_GOALS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={settings.weekly_goal === n}
                onClick={() => void onChange({ ...settings, weekly_goal: n })}
                className={`h-9 w-12 cursor-pointer rounded-md border tabular-nums ${settings.weekly_goal === n ? "border-logo-primary bg-logo-primary text-white" : "border-line-strong hover:bg-wash"}`}
              >
                {n}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="space-y-3 rounded-lg border border-line p-4" data-settings-practise>
        <h3 className="font-medium">How you practise</h3>
        <fieldset className="space-y-1 text-sm">
          <legend>Body lessons</legend>
          <div className="flex gap-1.5" role="radiogroup">
            {[
              { seated: false, label: "Standing" },
              { seated: true, label: "Seated" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={!!settings.seated === o.seated}
                onClick={() => void onChange({ ...settings, seated: o.seated })}
                className={`h-9 cursor-pointer rounded-md border px-3 ${!!settings.seated === o.seated ? "border-logo-primary bg-logo-primary text-white" : "border-line-strong hover:bg-wash"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-3">
            Seated, the outline runs head to knees, and lessons that move about turn from the chair
            instead.
          </p>
        </fieldset>
        <fieldset className="space-y-1 text-sm">
          <legend>Which track comes first</legend>
          <div className="flex gap-1.5" role="radiogroup">
            {[
              { bodyFirst: false, label: "Voice first" },
              { bodyFirst: true, label: "Body first" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={!!settings.body_first === o.bodyFirst}
                onClick={() => void onChange({ ...settings, body_first: o.bodyFirst })}
                className={`h-9 cursor-pointer rounded-md border px-3 ${!!settings.body_first === o.bodyFirst ? "border-logo-primary bg-logo-primary text-white" : "border-line-strong hover:bg-wash"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-3">
            Body first suits anyone who'd rather start with what can be seen than what's heard, such
            as people who are deaf or hard of hearing.
          </p>
        </fieldset>
        <label className="block space-y-1 text-sm">
          <span>The language you practise in</span>
          <select
            className="block rounded-md border border-line-strong bg-background px-2 py-1.5"
            value={languageOf(settings.language).code}
            onChange={(e) => void onChange({ ...settings, language: e.target.value })}
            data-practice-language
          >
            {PRACTICE_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
          <span className="block text-xs text-ink-3">
            Sets which ums and filler words the transcript marks. Outside English, lesson 3's pace
            gears wait until your own reads set your scale.
          </span>
        </label>
        <fieldset className="space-y-1 text-sm">
          <legend>Teleprompter text</legend>
          <div className="flex gap-1.5" role="radiogroup">
            {["Small", "Medium", "Large", "Largest"].map((label, n) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={(settings.script_size ?? 1) === n}
                onClick={() => void onChange({ ...settings, script_size: n })}
                className={`h-9 cursor-pointer rounded-md border px-3 ${(settings.script_size ?? 1) === n ? "border-logo-primary bg-logo-primary text-white" : "border-line-strong hover:bg-wash"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <SyncSection onSynced={onRestored} />

      <ModelManager />

      <div className="space-y-2 rounded-lg border border-line p-4">
        <h3 className="font-medium">What you're working towards</h3>
        <div className="flex flex-wrap gap-1.5">
          {GOALS.map((g) => {
            const on = settings.goals.includes(g);
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  void onChange({
                    ...settings,
                    goals: on ? settings.goals.filter((x) => x !== g) : [...settings.goals, g],
                  })
                }
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-sm ${on ? "border-logo-primary bg-logo-primary/15 font-medium" : "border-line-strong hover:bg-wash"}`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-line p-4">
        <h3 className="flex items-center gap-2 font-medium">
          <HardDrive size={15} /> Your data
        </h3>
        <p className="text-sm text-ink-2">
          Recordings, notes and check-ins stay on this device. Nothing is uploaded.
          {bytes !== null && (
            <span className="text-ink-3" data-usage={bytes}>
              {" "}
              Recordings take {megabytes(bytes)}.
            </span>
          )}
        </p>
        <p className="text-sm text-ink-2">
          To move Practice between your Mac and iPhone, back up on one and restore on the other.
          Save the backup to iCloud Drive and it's there on both.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={secondary}
            disabled={busy !== null}
            onClick={() => void backUp()}
            data-backup
          >
            {busy === "backup" ? "Backing up…" : "Back up everything"}
          </button>
          <button
            type="button"
            className={secondary}
            disabled={busy !== null}
            onClick={() => fileInput.current?.click()}
          >
            <Upload size={14} /> Restore from a backup
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            data-restore-input
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
        {restoring && (
          <div className="space-y-2 rounded-md bg-warning-wash p-3 text-sm" data-confirm="restore">
            <p>
              This backup is from{" "}
              {new Intl.DateTimeFormat(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(restoring.summary.exported_at)}
              : {restoring.summary.lessons_done} lessons done, {restoring.summary.videos} recordings
              ({megabytes(restoring.summary.bytes)}). Restoring replaces everything Practice has on
              this device.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={primary}
                disabled={busy !== null}
                onClick={() => void restore()}
              >
                {busy === "restore" ? "Restoring…" : "Replace with the backup"}
              </button>
              <button type="button" className={ghost} onClick={() => setRestoring(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {message && (
          <p className="text-sm" role="status" data-data-message>
            {message}
          </p>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-line p-4">
        <h3 className="font-medium">Delete everything</h3>
        <p className="text-sm text-ink-2">
          Removes every recording, note, check-in and spark from this device, and starts the course
          again. Back up first if you might want them.
        </p>
        {deleting ? (
          <div className="flex flex-wrap items-center gap-2" data-confirm="delete-all">
            <span className="text-sm font-medium">Delete all of it? This can't be undone.</span>
            <button
              type="button"
              className={`${secondary} text-error`}
              onClick={async () => {
                await host.store.clear();
                setDeleting(false);
                onRestored();
              }}
            >
              <Trash2 size={14} /> Delete everything
            </button>
            <button type="button" className={ghost} onClick={() => setDeleting(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className={secondary} onClick={() => setDeleting(true)}>
            <Trash2 size={14} /> Delete everything…
          </button>
        )}
      </div>
    </section>
  );
}
