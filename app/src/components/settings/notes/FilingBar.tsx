import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FolderCheck, FolderInput } from "lucide-react";
import { commands, type Filing, type Note } from "@/bindings";
import { notify } from "@/stores/noticeStore";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";

export const shown = (folders: string[]) => folders.join(" › ");
/** A filed note's folders, from its place in the sync folder. */
const foldersOf = (place: string) => place.split("/").slice(0, -1);
const nameOf = (place: string) =>
  (place.split("/").pop() ?? "").replace(/\.md$/, "");

/** Choosing another folder and name than the one suggested. */
export const FilingForm: React.FC<{
  id: string;
  filing: Filing;
  busy: boolean;
  onFile: (filing: Filing) => void;
  onCancel: () => void;
}> = ({ id, filing, busy, onFile, onCancel }) => {
  const { t } = useTranslation();
  const [folder, setFolder] = useState(filing.folders.join("/"));
  const [name, setName] = useState(filing.name);
  const [folders, setFolders] = useState<string[]>([]);

  useEffect(() => {
    void commands.listFilingFolders().then(setFolders);
  }, []);

  const listId = `filing-folders-${id}`;
  return (
    <form
      className="space-y-2 rounded-lg border border-line p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onFile({
          folders: folder
            .split("/")
            .map((f) => f.trim())
            .filter(Boolean),
          name,
        });
      }}
    >
      <label className="block space-y-1 text-xs text-ink-3">
        <span>{t("settings.notes.filing.folder")}</span>
        <Input
          value={folder}
          list={listId}
          onChange={(e) => setFolder(e.target.value)}
          className="w-full"
        />
        <datalist id={listId}>
          {folders.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <span>{t("settings.notes.filing.folderHint")}</span>
      </label>
      <label className="block space-y-1 text-xs text-ink-3">
        <span>{t("settings.notes.filing.name")}</span>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full"
        />
      </label>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {t("settings.notes.filing.fileHere")}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCancel}>
          {t("settings.notes.filing.cancel")}
        </Button>
      </div>
    </form>
  );
};

/**
 * A suggested place and name, filed with one click (File It), changed first
 * (Change), or turned down. The form takes the card's place while changing.
 */
export const FilingSuggestion: React.FC<{
  id: string;
  filing: Filing;
  /** Shown before the place, such as the file's name. */
  heading?: React.ReactNode;
  /** The name as it will read, such as with the file's extension. */
  name?: string;
  dismissLabel: string;
  onFile: (filing: Filing) => Promise<boolean>;
  onDismiss: () => void;
}> = ({ id, filing, heading, name, dismissLabel, onFile, onDismiss }) => {
  const { t } = useTranslation();
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);

  const file = async (chosen: Filing) => {
    setBusy(true);
    const done = await onFile(chosen);
    setBusy(false);
    if (done) setChanging(false);
  };

  if (changing) {
    return (
      <FilingForm
        id={id}
        filing={filing}
        busy={busy}
        onFile={(chosen) => void file(chosen)}
        onCancel={() => setChanging(false)}
      />
    );
  }
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-logo-primary/40 bg-logo-primary/5 p-3"
      data-filing={id}
    >
      <FolderInput className="w-4 h-4 shrink-0 text-logo-primary" />
      <div className="min-w-0 flex-1 text-sm">
        {heading}
        <p className="font-medium">
          {t("settings.notes.filing.fileIn", { place: shown(filing.folders) })}
        </p>
        <p className="truncate text-xs text-ink-3">
          {t("settings.notes.filing.asName", { name: name ?? filing.name })}
        </p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => void file(filing)}>
          {t("settings.notes.filing.fileIt")}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setChanging(true)}>
          {t("settings.notes.filing.change")}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDismiss}>
          {dismissLabel}
        </Button>
      </div>
    </div>
  );
};

/**
 * Where the note goes in the sync folder's numbered folders: Marshmemos
 * suggests a place and a name, and the note is filed there with one click,
 * or wherever the user changes it to.
 */
export const FilingBar: React.FC<{ note: Note }> = ({ note }) => {
  const { t } = useTranslation();
  const [moving, setMoving] = useState<Filing | null>(null);
  const [busy, setBusy] = useState(false);

  const file = async (filing: Filing) => {
    setBusy(true);
    const result = await commands.fileNote(note.id, filing);
    setBusy(false);
    if (result.status === "error") {
      notify({
        title: t("settings.notes.filing.failed", { error: result.error }),
      });
      return false;
    }
    setMoving(null);
    notify({
      title: t("settings.notes.filing.filed", { place: shown(filing.folders) }),
    });
    return true;
  };

  if (moving) {
    return (
      <FilingForm
        id={`note-${note.id}`}
        filing={moving}
        busy={busy}
        onFile={(chosen) => void file(chosen)}
        onCancel={() => setMoving(null)}
      />
    );
  }

  if (note.filing) {
    return (
      <FilingSuggestion
        id={`note-${note.id}`}
        filing={note.filing}
        dismissLabel={t("settings.notes.filing.notNow")}
        onFile={file}
        onDismiss={() => void commands.dismissNoteFiling(note.id)}
      />
    );
  }

  if (note.place) {
    const place = note.place;
    return (
      <div className="flex items-center gap-2 text-xs text-ink-3">
        <FolderCheck className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">
          {t("settings.notes.filing.filedIn", {
            place: shown(foldersOf(place)),
          })}
        </span>
        <button
          type="button"
          className="underline hover:text-text cursor-pointer"
          onClick={() =>
            setMoving({ folders: foldersOf(place), name: nameOf(place) })
          }
        >
          {t("settings.notes.filing.move")}
        </button>
      </div>
    );
  }
  return null;
};
