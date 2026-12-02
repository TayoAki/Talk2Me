import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { open } from "@tauri-apps/plugin-dialog";
import { FileUp, Mic, Square, Users, X } from "lucide-react";
import {
  commands,
  type NoteKind,
  type NoteRecordingState,
  type NoteTemplate,
} from "@/bindings";
import { useSettings } from "@/hooks/useSettings";
import { notify } from "@/stores/noticeStore";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { MEDIA_EXTENSIONS } from "../history/transcribeFiles";
import { ActionMenu } from "./ActionMenu";
import { formatElapsed } from "./useNotes";

/** A level meter: the recent RMS level on a rough log scale. */
const Meter: React.FC<{ label: string; level: number }> = ({
  label,
  level,
}) => {
  const db = 20 * Math.log10(Math.max(level, 1e-4));
  const percent = Math.min(100, Math.max(0, ((db + 60) / 60) * 100));
  return (
    <div className="flex items-center gap-3">
      <span className="w-14 text-xs text-ink-3">{label}</span>
      <div className="h-2 flex-1 rounded-full bg-line overflow-hidden">
        <div
          className="h-full rounded-full bg-logo-primary transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

/** Starts a recording; a setting that applies to it sits inside, below. */
const StartCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  hint: string;
  onClick: () => void;
  disabled: boolean;
  children?: React.ReactNode;
}> = ({ icon, title, hint, onClick, disabled, children }) => (
  <div className="flex-1 min-w-[200px] rounded-lg border border-line-strong transition-colors has-[>button:enabled:hover]:border-logo-primary has-[>button:enabled:hover]:bg-logo-primary/5">
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="block w-full text-start p-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <div className="flex items-center gap-2 text-text font-medium">
        {icon}
        {title}
      </div>
      <p className="text-xs text-ink-3 mt-1">{hint}</p>
    </button>
    {children && <div className="-mt-1 px-4 pb-3">{children}</div>}
  </div>
);

interface RecorderProps {
  recording: NoteRecordingState | null;
  onRecordingChange: (state: NoteRecordingState | null) => void;
  onOpenNote: (id: number) => void;
}

export const Recorder: React.FC<RecorderProps> = ({
  recording,
  onRecordingChange,
  onOpenNote,
}) => {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const { getSetting, updateSetting } = useSettings();
  const template: NoteTemplate = getSetting("meeting_template") ?? "standard";
  const templates: { value: NoteTemplate; label: string }[] = [
    { value: "standard", label: t("settings.notes.recorder.templateStandard") },
    {
      value: "board_minutes",
      label: t("settings.notes.recorder.templateMinutes"),
    },
  ];

  const start = async (kind: NoteKind) => {
    setBusy(true);
    const result = await commands.startNoteRecording(kind);
    setBusy(false);
    if (result.status === "ok") {
      onRecordingChange(result.data);
    } else {
      notify({
        title: t("settings.notes.recorder.startFailed", {
          error: result.error,
        }),
      });
    }
  };

  const stop = async () => {
    setBusy(true);
    const result = await commands.stopNoteRecording();
    setBusy(false);
    onRecordingChange(null);
    if (result.status === "ok") {
      onOpenNote(result.data.id);
    } else {
      notify({
        title: t("settings.notes.recorder.stopFailed", { error: result.error }),
      });
    }
  };

  const discard = async () => {
    if (!window.confirm(t("settings.notes.recorder.discardConfirm"))) return;
    setBusy(true);
    await commands.cancelNoteRecording();
    setBusy(false);
    onRecordingChange(null);
  };

  const importFile = async (kind: NoteKind) => {
    const selected = await open({
      multiple: false,
      directory: false,
      filters: [
        {
          name: t("settings.notes.recorder.importFilter"),
          extensions: MEDIA_EXTENSIONS,
        },
      ],
    });
    if (typeof selected !== "string") return;
    setBusy(true);
    const result = await commands.importNoteFile(selected, kind);
    setBusy(false);
    if (result.status === "ok") {
      onOpenNote(result.data.id);
    } else {
      notify({
        title: t("settings.notes.recorder.importFailed", {
          error: result.error,
        }),
      });
    }
  };

  if (recording) {
    const meeting = recording.kind === "meeting";
    return (
      <div className="rounded-lg border border-logo-primary/50 bg-logo-primary/5 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
            </span>
            <span className="text-sm font-medium text-text">
              {meeting
                ? t("settings.notes.recorder.recordingMeeting")
                : t("settings.notes.recorder.recordingVoice")}
            </span>
          </div>
          <span className="font-mono text-lg tabular-nums text-text">
            {formatElapsed(recording.elapsed_ms)}
          </span>
        </div>
        <div className="space-y-2">
          {recording.mic_level !== null && (
            <Meter
              label={t("settings.notes.recorder.you")}
              level={recording.mic_level}
            />
          )}
          {recording.system_level !== null && (
            <Meter
              label={t("settings.notes.recorder.others")}
              level={recording.system_level}
            />
          )}
        </div>
        {recording.mic_warning && (
          <Alert variant="warning">
            {t("settings.notes.recorder.micWarning", {
              reason: recording.mic_warning,
            })}
          </Alert>
        )}
        {recording.system_warning && (
          <Alert variant="warning">
            {t("settings.notes.recorder.systemWarning", {
              reason: recording.system_warning,
            })}
          </Alert>
        )}
        {recording.failed && (
          <Alert variant="error">
            {t("settings.notes.recorder.deviceFailed")}
          </Alert>
        )}
        <div className="flex items-center justify-between gap-2">
          <Button onClick={stop} disabled={busy}>
            <span className="flex items-center gap-1.5">
              <Square className="w-3.5 h-3.5" />
              {t("settings.notes.recorder.stop")}
            </span>
          </Button>
          <Button variant="danger-ghost" onClick={discard} disabled={busy}>
            <span className="flex items-center gap-1.5">
              <X className="w-3.5 h-3.5" />
              {t("settings.notes.recorder.discard")}
            </span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <StartCard
          icon={<Mic className="w-4 h-4 text-logo-primary" />}
          title={t("settings.notes.recorder.voiceNote")}
          hint={t("settings.notes.recorder.voiceNoteHint")}
          onClick={() => start("voice")}
          disabled={busy}
        />
        <StartCard
          icon={<Users className="w-4 h-4 text-logo-primary" />}
          title={t("settings.notes.recorder.meeting")}
          hint={t("settings.notes.recorder.meetingHint")}
          onClick={() => start("meeting")}
          disabled={busy}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-xs text-ink-3">
              {t("settings.notes.recorder.writeUpAs")}
            </span>
            <div className="flex rounded-md border border-line-strong overflow-hidden">
              {templates.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => updateSetting("meeting_template", value)}
                  title={
                    value === "board_minutes"
                      ? t("settings.notes.recorder.templateMinutesHint")
                      : undefined
                  }
                  className={`px-2.5 py-1 text-xs cursor-pointer ${
                    template === value
                      ? "bg-logo-primary/15 text-text font-medium"
                      : "text-ink-3 hover:text-text"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </StartCard>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-3">
          {t("settings.notes.recorder.consent")}
        </p>
        <ActionMenu
          label={t("settings.notes.recorder.import")}
          icon={FileUp}
          variant="ghost"
          groups={[
            [
              {
                label: t("settings.notes.recorder.importRecording"),
                onSelect: () => void importFile("voice"),
                disabled: busy,
              },
              {
                label: t("settings.notes.recorder.importAsMeeting"),
                onSelect: () => void importFile("meeting"),
                disabled: busy,
              },
            ],
          ]}
        />
      </div>
    </div>
  );
};
