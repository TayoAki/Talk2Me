import React from "react";
import { useTranslation } from "react-i18next";
import { Mic, Search, Users, X } from "lucide-react";
import type { Note, NoteKind, NoteStage } from "@/bindings";
import { formatDateTime } from "@/utils/dateFormat";
import { Input } from "../../ui/Input";
import { Spinner } from "../../ui/Spinner";
import type { NotesFilter } from "./useNotes";

/** What a note is doing right now, in words, or null when it's done. */
export const useStatusText = () => {
  const { t } = useTranslation();
  return (note: Note, stage: NoteStage | undefined): string | null => {
    if (note.status === "recording")
      return t("settings.notes.status.recording");
    if (note.status === "failed") {
      return t("settings.notes.status.failed", { error: note.error ?? "" });
    }
    if (note.status !== "processing") return null;
    switch (stage?.stage) {
      case "queued":
        return t("settings.notes.status.queued");
      case "transcribing":
        return t("settings.notes.status.transcribing", {
          percent: stage.percent,
        });
      case "writing":
        return t("settings.notes.status.writing", {
          part: stage.part,
          parts: stage.parts,
        });
      default:
        return t("settings.notes.status.processing");
    }
  };
};

/** The first line of the written notes (or what was said), for the list. */
const preview = (note: Note) => {
  const source = note.body.trim() || note.transcript.trim();
  const line = source
    .split("\n")
    .map((l) =>
      l
        .replace(/^#+\s*/, "")
        .replace(/^[-*]\s*(\[[ xX]\]\s*)?/, "")
        .replace(/^\[[\d:]+\]\s*(You|Others):\s*/, "")
        .trim(),
    )
    .find((l) => l.length > 0 && !/^(summary|notes)$/i.test(l));
  return line ?? "";
};

const KindIcon: React.FC<{ kind: NoteKind }> = ({ kind }) =>
  kind === "meeting" ? (
    <Users className="w-3.5 h-3.5 text-ink-3 shrink-0" />
  ) : (
    <Mic className="w-3.5 h-3.5 text-ink-3 shrink-0" />
  );

interface NoteListProps {
  notes: Note[];
  tags: string[];
  loaded: boolean;
  progress: Record<number, NoteStage>;
  filter: NotesFilter;
  onFilterChange: (filter: NotesFilter) => void;
  onOpen: (id: number) => void;
}

export const NoteList: React.FC<NoteListProps> = ({
  notes,
  tags,
  loaded,
  progress,
  filter,
  onFilterChange,
  onOpen,
}) => {
  const { t, i18n } = useTranslation();
  const statusText = useStatusText();
  const filtering = !!(filter.search.trim() || filter.tag || filter.kind);
  const kinds: { kind: NoteKind | null; label: string }[] = [
    { kind: null, label: t("settings.notes.list.all") },
    { kind: "meeting", label: t("settings.notes.list.meetings") },
    { kind: "voice", label: t("settings.notes.list.voiceNotes") },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-ink-3 absolute start-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={filter.search}
            onChange={(e) =>
              onFilterChange({ ...filter, search: e.target.value })
            }
            placeholder={t("settings.notes.list.search")}
            aria-label={t("settings.notes.list.search")}
            className="w-full ps-8"
          />
        </div>
        <div className="flex rounded-md border border-line-strong overflow-hidden">
          {kinds.map(({ kind, label }) => (
            <button
              key={label}
              type="button"
              onClick={() => onFilterChange({ ...filter, kind })}
              className={`px-2.5 py-1.5 text-xs cursor-pointer ${
                filter.kind === kind
                  ? "bg-logo-primary/15 text-text font-medium"
                  : "text-ink-3 hover:text-text"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.slice(0, 24).map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() =>
                onFilterChange({
                  ...filter,
                  tag: filter.tag === tag ? null : tag,
                })
              }
              className={`px-2 py-0.5 rounded-full text-xs cursor-pointer border ${
                filter.tag === tag
                  ? "border-logo-primary bg-logo-primary/15 text-text"
                  : "border-line-strong text-ink-3 hover:text-text"
              }`}
            >
              {`#${tag}`}
            </button>
          ))}
          {filter.tag && (
            <button
              type="button"
              onClick={() => onFilterChange({ ...filter, tag: null })}
              className="p-0.5 text-ink-3 hover:text-text cursor-pointer"
              title={t("settings.notes.list.clearTag")}
              aria-label={t("settings.notes.list.clearTag")}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {loaded && notes.length === 0 && (
        <p className="text-sm text-ink-3 py-6 text-center">
          {filtering
            ? t("settings.notes.list.noMatches")
            : t("settings.notes.list.empty")}
        </p>
      )}

      {notes.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {notes.map((note) => {
            const status = statusText(note, progress[note.id]);
            const minutes = Math.max(1, Math.ceil(note.duration_ms / 60000));
            return (
              <li key={note.id}>
                <button
                  type="button"
                  onClick={() => onOpen(note.id)}
                  className="w-full text-start px-3 py-2.5 hover:bg-wash cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <KindIcon kind={note.kind} />
                    <span className="text-sm font-medium text-text truncate flex-1">
                      {note.title || t("settings.notes.list.untitled")}
                    </span>
                    <span className="text-xs text-ink-3 shrink-0">
                      {formatDateTime(
                        String(Math.floor(note.created_at / 1000)),
                        i18n.language,
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1 ps-5">
                    {status ? (
                      <span
                        className={`text-xs flex items-center gap-1.5 ${
                          note.status === "failed"
                            ? "text-red-500"
                            : "text-ink-3"
                        }`}
                      >
                        {note.status === "processing" && (
                          <Spinner className="w-3 h-3" />
                        )}
                        {status}
                      </span>
                    ) : (
                      <span className="text-xs text-ink-3 truncate flex-1">
                        {preview(note)}
                      </span>
                    )}
                    <span className="text-xs text-ink-3 shrink-0 ms-auto">
                      {t("settings.notes.list.minutes", { count: minutes })}
                    </span>
                    {note.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] text-ink-3 shrink-0"
                      >{`#${tag}`}</span>
                    ))}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
