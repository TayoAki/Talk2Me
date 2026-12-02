import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { convertFileSrc } from "@tauri-apps/api/core";
import { readFile } from "@tauri-apps/plugin-fs";
import {
  ArrowLeft,
  ClipboardCopy,
  MoreHorizontal,
  Pencil,
  WandSparkles,
  X,
} from "lucide-react";
import {
  commands,
  type Note,
  type NoteAudio,
  type NoteStage,
  type NoteTemplate,
  type RewritePreset,
} from "@/bindings";
import { notify } from "@/stores/noticeStore";
import { useOsType } from "@/hooks/useOsType";
import { useSettings } from "@/hooks/useSettings";
import { formatDateTime } from "@/utils/dateFormat";
import { Alert } from "../../ui/Alert";
import { AudioPlayer, AudioPlayerGroup } from "../../ui/AudioPlayer";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";
import { Spinner } from "../../ui/Spinner";
import { Textarea } from "../../ui/Textarea";
import { copyToClipboard } from "../history/clipboard";
import { FilingBar } from "./FilingBar";
import { NoteMarkdown } from "./NoteMarkdown";
import { useStatusText } from "./NoteList";

const PRESETS: RewritePreset[] = [
  "shorter",
  "clearer",
  "formal",
  "friendly",
  "email",
  "bullets",
  "social_post",
  "action_items",
];

interface NoteDetailProps {
  note: Note;
  stage: NoteStage | undefined;
  onBack: () => void;
}

export const NoteDetail: React.FC<NoteDetailProps> = ({
  note,
  stage,
  onBack,
}) => {
  const { t, i18n } = useTranslation();
  const osType = useOsType();
  const { getSetting } = useSettings();
  const statusText = useStatusText();
  const status = statusText(note, stage);
  const [tab, setTab] = useState<"notes" | "transcript">(
    note.body.trim() ? "notes" : "transcript",
  );
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [tagInput, setTagInput] = useState("");
  const [rewriting, setRewriting] = useState(false);
  const [rewrite, setRewrite] = useState<string | null>(null);
  const [customRewrite, setCustomRewrite] = useState("");
  const [showRewrites, setShowRewrites] = useState(false);
  const styles = getSetting("note_styles") ?? [];
  const webhookUrl = getSetting("notes_webhook_url") ?? "";

  // Follow the note as processing fills it in, unless the user is editing.
  useEffect(() => {
    if (editing) return;
    setTitle(note.title);
    setBody(note.body);
  }, [note.title, note.body, editing]);

  useEffect(() => {
    if (note.status === "ready" && note.body.trim()) setTab("notes");
  }, [note.status, note.body]);

  const save = async (next: {
    title?: string;
    body?: string;
    tags?: string[];
  }) => {
    const result = await commands.updateNote(
      note.id,
      next.title ?? note.title,
      next.body ?? note.body,
      next.tags ?? note.tags,
    );
    if (result.status === "error") {
      notify({
        title: t("settings.notes.detail.saveFailed", { error: result.error }),
      });
      return false;
    }
    return true;
  };

  const saveEdits = async () => {
    if (await save({ title, body })) setEditing(false);
  };

  const addTag = async () => {
    const tag = tagInput.trim();
    if (!tag) return;
    if (await save({ tags: [...note.tags, tag] })) setTagInput("");
  };

  const removeTag = (tag: string) =>
    save({ tags: note.tags.filter((t) => t !== tag) });

  const copy = async (text: string) => {
    const ok = await copyToClipboard(text);
    notify({
      title: ok
        ? t("settings.notes.detail.copied")
        : t("settings.notes.detail.copyFailed"),
    });
  };

  const copyMarkdown = async () => {
    const result = await commands.noteMarkdown(note.id);
    if (result.status === "ok") await copy(result.data);
  };

  const sendWebhook = async () => {
    const result = await commands.sendNoteToWebhook(note.id);
    notify({
      title:
        result.status === "ok"
          ? t("settings.notes.detail.sent")
          : t("settings.notes.detail.sendFailed", { error: result.error }),
    });
  };

  const retry = async (
    retranscribe: boolean,
    template: NoteTemplate | null = null,
  ) => {
    const result = await commands.retryNote(note.id, retranscribe, template);
    if (result.status === "error") {
      notify({
        title: t("settings.notes.detail.retryFailed", { error: result.error }),
      });
    }
  };

  const remove = async () => {
    if (!window.confirm(t("settings.notes.detail.deleteConfirm"))) return;
    const result = await commands.deleteNote(note.id);
    if (result.status === "ok") {
      onBack();
    } else {
      notify({
        title: t("settings.notes.detail.deleteFailed", { error: result.error }),
      });
    }
  };

  const runRewrite = async (
    preset: RewritePreset | null,
    instruction: string | null,
  ) => {
    setShowRewrites(false);
    setRewriting(true);
    setRewrite(null);
    const result = await commands.rewriteNote(note.id, preset, instruction);
    setRewriting(false);
    if (result.status === "ok") {
      setRewrite(result.data);
    } else {
      notify({
        title: t("settings.notes.detail.rewriteFailed", {
          error: result.error,
        }),
      });
    }
  };

  const useRewrite = async () => {
    if (rewrite === null) return;
    if (await save({ body: rewrite })) {
      setRewrite(null);
      setTab("notes");
    }
  };

  const loadAudio = useCallback(
    async (audio: NoteAudio) => {
      try {
        if (osType === "linux") {
          const data = await readFile(audio.path);
          return URL.createObjectURL(new Blob([data], { type: "audio/wav" }));
        }
        return convertFileSrc(audio.path, "asset");
      } catch (error) {
        console.error("Failed to load note audio:", error);
        return null;
      }
    },
    [osType],
  );

  const busy = note.status === "processing" || note.status === "recording";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <span className="flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" />
            {t("settings.notes.detail.back")}
          </span>
        </Button>
        <div className="flex flex-wrap justify-end gap-1.5">
          {editing ? (
            <>
              <Button size="sm" onClick={saveEdits}>
                {t("settings.notes.detail.save")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setTitle(note.title);
                  setBody(note.body);
                }}
              >
                {t("settings.notes.detail.cancelEdit")}
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setEditing(true)}
                disabled={busy}
              >
                <span className="flex items-center gap-1.5">
                  <Pencil className="w-3.5 h-3.5" />
                  {t("settings.notes.detail.edit")}
                </span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowRewrites((v) => !v)}
                disabled={
                  busy ||
                  rewriting ||
                  !(note.body.trim() || note.transcript.trim())
                }
              >
                <span className="flex items-center gap-1.5">
                  <WandSparkles className="w-3.5 h-3.5" />
                  {t("settings.notes.detail.rewrite")}
                </span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  copy(note.body.trim() ? note.body : note.transcript)
                }
              >
                <span className="flex items-center gap-1.5">
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  {t("settings.notes.detail.copy")}
                </span>
              </Button>
              <MoreMenu
                label={t("settings.notes.detail.more")}
                groups={[
                  [
                    {
                      label: t("settings.notes.detail.copyMarkdown"),
                      onSelect: copyMarkdown,
                    },
                    ...(webhookUrl.trim()
                      ? [
                          {
                            label: t("settings.notes.detail.sendWebhook"),
                            onSelect: sendWebhook,
                            disabled: busy,
                          },
                        ]
                      : []),
                  ],
                  [
                    {
                      label: t("settings.notes.detail.writeAgain"),
                      onSelect: () => retry(false),
                      disabled: busy,
                    },
                    {
                      label: t("settings.notes.detail.transcribeAgain"),
                      onSelect: () => retry(true),
                      disabled: busy,
                    },
                    ...(note.kind === "meeting"
                      ? [
                          {
                            label:
                              note.template === "board_minutes"
                                ? t("settings.notes.detail.asNotes")
                                : t("settings.notes.detail.asMinutes"),
                            onSelect: () =>
                              retry(
                                false,
                                note.template === "board_minutes"
                                  ? "standard"
                                  : "board_minutes",
                              ),
                            disabled: busy || !note.transcript.trim(),
                          },
                        ]
                      : []),
                  ],
                  [
                    {
                      label: t("settings.notes.detail.delete"),
                      onSelect: remove,
                      danger: true,
                    },
                  ],
                ]}
              />
            </>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {editing ? (
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("settings.notes.detail.titlePlaceholder")}
            aria-label={t("settings.notes.detail.titlePlaceholder")}
            className="w-full text-base font-semibold"
          />
        ) : (
          <h2 className="text-lg font-semibold text-text select-text">
            {note.title || t("settings.notes.list.untitled")}
          </h2>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="me-1.5 text-xs text-ink-3">
            {formatDateTime(
              String(Math.floor(note.created_at / 1000)),
              i18n.language,
            )}
          </span>
          {note.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full border border-line-strong ps-2 pe-1 py-0.5 text-xs text-text"
            >
              {`#${tag}`}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                className="text-ink-3 hover:text-text cursor-pointer"
                aria-label={t("settings.notes.detail.removeTag", { tag })}
                title={t("settings.notes.detail.removeTag", { tag })}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <Input
            variant="compact"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void addTag();
            }}
            onBlur={() => void addTag()}
            placeholder={t("settings.notes.detail.tagPlaceholder")}
            aria-label={t("settings.notes.detail.tagPlaceholder")}
            className="w-32"
          />
        </div>
      </div>

      {note.status === "ready" && <FilingBar note={note} />}

      {status && (
        <Alert variant={note.status === "failed" ? "error" : "info"}>
          <span className="flex items-center gap-2">
            {busy && <Spinner className="w-3.5 h-3.5" />}
            {status}
          </span>
        </Alert>
      )}
      {note.status === "ready" && note.error && (
        <Alert variant="warning">{note.error}</Alert>
      )}
      {note.template === "board_minutes" && note.body.trim() && (
        <Alert variant="info">{t("settings.notes.detail.draftMinutes")}</Alert>
      )}
      {note.unverified_numbers.length > 0 && (
        <Alert variant="warning">
          {t("settings.notes.detail.unverified", {
            numbers: note.unverified_numbers.join(", "),
          })}
        </Alert>
      )}

      {showRewrites && (
        <div className="rounded-lg border border-line-strong p-3 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <Button
                key={preset}
                size="sm"
                variant="outline"
                onClick={() => runRewrite(preset, null)}
              >
                {t(`settings.notes.detail.presets.${preset}`)}
              </Button>
            ))}
            {styles.map((style) => (
              <Button
                key={style.id}
                size="sm"
                variant="primary-soft"
                onClick={() => runRewrite(null, style.instruction)}
                title={style.instruction}
              >
                {style.name}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={customRewrite}
              onChange={(e) => setCustomRewrite(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && customRewrite.trim()) {
                  void runRewrite(null, customRewrite.trim());
                }
              }}
              placeholder={t("settings.notes.detail.customRewrite")}
              aria-label={t("settings.notes.detail.customRewrite")}
              className="flex-1"
            />
            <Button
              size="sm"
              onClick={() => runRewrite(null, customRewrite.trim())}
              disabled={!customRewrite.trim()}
            >
              {t("settings.notes.detail.runCustom")}
            </Button>
          </div>
        </div>
      )}

      {rewriting && (
        <Alert variant="info">
          <span className="flex items-center gap-2">
            <Spinner className="w-3.5 h-3.5" />
            {t("settings.notes.detail.rewriting")}
          </span>
        </Alert>
      )}

      {rewrite !== null && (
        <div className="rounded-lg border border-logo-primary/40 bg-logo-primary/5 p-3 space-y-3">
          <p className="text-xs font-medium text-ink-3">
            {t("settings.notes.detail.rewriteResult")}
          </p>
          <NoteMarkdown markdown={rewrite} />
          <div className="flex gap-1.5">
            <Button size="sm" onClick={useRewrite}>
              {t("settings.notes.detail.useRewrite")}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy(rewrite)}>
              {t("settings.notes.detail.copyRewrite")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRewrite(null)}>
              {t("settings.notes.detail.discardRewrite")}
            </Button>
          </div>
        </div>
      )}

      <div className="flex gap-4 border-b border-line">
        {(["notes", "transcript"] as const).map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setTab(name)}
            className={`pb-2 text-sm cursor-pointer -mb-px border-b-2 ${
              tab === name
                ? "border-logo-primary text-text font-medium"
                : "border-transparent text-ink-3 hover:text-text"
            }`}
          >
            {name === "notes"
              ? t("settings.notes.detail.notesTab")
              : t("settings.notes.detail.transcriptTab")}
          </button>
        ))}
      </div>

      {tab === "notes" &&
        (editing ? (
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={16}
            className="w-full font-mono text-[13px]"
            aria-label={t("settings.notes.detail.notesTab")}
          />
        ) : note.body.trim() ? (
          <NoteMarkdown markdown={note.body} />
        ) : (
          <p className="text-sm text-ink-3">
            {busy
              ? statusText(note, stage)
              : t("settings.notes.detail.noNotesYet")}
          </p>
        ))}

      {tab === "transcript" &&
        (note.transcript.trim() ? (
          <div className="space-y-2">
            {note.kind === "meeting" && (
              <p className="text-xs text-ink-3">
                {t("settings.notes.detail.speakers")}
              </p>
            )}
            <pre className="whitespace-pre-wrap text-sm leading-relaxed text-text font-sans select-text">
              {note.transcript}
            </pre>
          </div>
        ) : (
          <p className="text-sm text-ink-3">
            {t("settings.notes.detail.noTranscript")}
          </p>
        ))}

      {note.audio.length > 0 && (
        <AudioPlayerGroup>
          {/* Docked to the bottom of the window while the notes or the
              transcript scroll past, so a moment can be played back from
              wherever it's read. */}
          <div
            className="sticky bottom-0 z-10 -mx-4 space-y-1 border-t border-line bg-background px-4 py-2"
            data-note-audio
          >
            {note.audio.map((audio) => (
              <div key={audio.path} className="flex items-center gap-3">
                <span className="w-28 shrink-0 text-xs text-ink-3">
                  {audio.speaker === "me"
                    ? t("settings.notes.detail.trackMe")
                    : t("settings.notes.detail.trackOthers")}
                </span>
                <AudioPlayer
                  onLoadRequest={() => loadAudio(audio)}
                  className="min-w-0 flex-1"
                />
              </div>
            ))}
          </div>
        </AudioPlayerGroup>
      )}
    </div>
  );
};

interface MoreItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

/**
 * The note's less frequent actions: copying as Markdown and sending it,
 * writing or transcribing it again, and deleting it, each group apart and
 * Delete last. Drawn like the app's dropdown menus.
 */
const MoreMenu: React.FC<{ label: string; groups: MoreItem[][] }> = ({
  label,
  groups,
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div
      ref={ref}
      className="relative flex"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setOpen(false);
        ref.current?.querySelector("button")?.focus();
      }}
    >
      <Button
        size="sm"
        variant="secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex items-center gap-1.5">
          <MoreHorizontal className="w-3.5 h-3.5" />
          {label}
        </span>
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-1 min-w-[200px] rounded-lg border border-line bg-background p-1 shadow-lg"
        >
          {groups
            .filter((group) => group.length > 0)
            .map((group, i) => (
              <div
                key={i}
                className={i > 0 ? "mt-1 border-t border-line pt-1" : ""}
              >
                {group.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false);
                      item.onSelect();
                    }}
                    className={`flex w-full items-center rounded-md px-2 py-1.5 text-sm text-start transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                      item.danger
                        ? "text-error hover:bg-error-wash"
                        : "hover:bg-wash"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
