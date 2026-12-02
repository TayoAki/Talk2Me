import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FolderCheck, FolderInput } from "lucide-react";
import { commands, type Filing, type Note } from "@/bindings";
import { notify } from "@/stores/noticeStore";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";

const shown = (folders: string[]) => folders.join(" › ");
/** A filed note's folders, from its place in the sync folder. */
const foldersOf = (place: string) => place.split("/").slice(0, -1);
const nameOf = (place: string) =>
  (place.split("/").pop() ?? "").replace(/\.md$/, "");

/**
 * Where the note goes in the sync folder's numbered folders: Marshmemos
 * suggests a place and a name, and the note is filed there with one click,
 * or wherever the user changes it to.
 */
export const FilingBar: React.FC<{ note: Note }> = ({ note }) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<{
    folder: string;
    name: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [folders, setFolders] = useState<string[]>([]);
  const changing = editing !== null;

  useEffect(() => {
    if (changing) void commands.listFilingFolders().then(setFolders);
  }, [changing]);

  const file = async (filing: Filing) => {
    setBusy(true);
    const result = await commands.fileNote(note.id, filing);
    setBusy(false);
    if (result.status === "error") {
      notify({
        title: t("settings.notes.filing.failed", { error: result.error }),
      });
      return;
    }
    setEditing(null);
    notify({
      title: t("settings.notes.filing.filed", { place: shown(filing.folders) }),
    });
  };

  const change = (filing: Filing) =>
    setEditing({ folder: filing.folders.join("/"), name: filing.name });

  if (editing) {
    const listId = `filing-folders-${note.id}`;
    return (
      <form
        className="space-y-2 rounded-lg border border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void file({
            folders: editing.folder
              .split("/")
              .map((f) => f.trim())
              .filter(Boolean),
            name: editing.name,
          });
        }}
      >
        <label className="block space-y-1 text-xs text-ink-3">
          <span>{t("settings.notes.filing.folder")}</span>
          <Input
            value={editing.folder}
            list={listId}
            onChange={(e) => setEditing({ ...editing, folder: e.target.value })}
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
            value={editing.name}
            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            className="w-full"
          />
        </label>
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={busy}>
            {t("settings.notes.filing.fileHere")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setEditing(null)}
          >
            {t("settings.notes.filing.cancel")}
          </Button>
        </div>
      </form>
    );
  }

  if (note.filing) {
    const filing = note.filing;
    return (
      <div
        className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-logo-primary/40 bg-logo-primary/5 p-3"
        data-filing
      >
        <FolderInput className="w-4 h-4 shrink-0 text-logo-primary" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">
            {t("settings.notes.filing.fileIn", {
              place: shown(filing.folders),
            })}
          </p>
          <p className="truncate text-xs text-ink-3">
            {t("settings.notes.filing.asName", { name: filing.name })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" disabled={busy} onClick={() => void file(filing)}>
            {t("settings.notes.filing.fileIt")}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => change(filing)}>
            {t("settings.notes.filing.change")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void commands.dismissNoteFiling(note.id)}
          >
            {t("settings.notes.filing.notNow")}
          </Button>
        </div>
      </div>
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
            change({ folders: foldersOf(place), name: nameOf(place) })
          }
        >
          {t("settings.notes.filing.move")}
        </button>
      </div>
    );
  }
  return null;
};
