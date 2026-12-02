import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Presentation,
} from "lucide-react";
import { commands, events, type Filing, type InboxFile } from "@/bindings";
import { notify } from "@/stores/noticeStore";
import { FilingSuggestion, shown } from "./FilingBar";

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
};

const ICONS: [RegExp, typeof File][] = [
  [/^(pdf|docx?|docm|dotx|odt|ott|rtf|txt|md|markdown|pages|html?)$/, FileText],
  [/^(pptx?|pptm|odp|key)$/, Presentation],
  [/^(xlsx?|xlsm|ods|csv|tsv|numbers)$/, FileSpreadsheet],
  [/^(jpe?g|png|heic|heif|gif|webp|tiff?|bmp|svg)$/, FileImage],
];
const iconFor = (name: string) =>
  ICONS.find(([pattern]) => pattern.test(extensionOf(name)))?.[1] ?? File;

/** The files waiting in the sync folder's inbox, kept up to date. */
export const useInboxFiles = () => {
  const [files, setFiles] = useState<InboxFile[]>([]);
  useEffect(() => {
    let live = true;
    void commands.listInboxFiles().then((result) => {
      if (live && result.status === "ok") setFiles(result.data);
    });
    const unlisten = events.inboxChanged.listen((event) =>
      setFiles(event.payload.files),
    );
    return () => {
      live = false;
      void unlisten.then((stop) => stop());
    };
  }, []);
  return files;
};

/**
 * Documents, slides, sheets, PDFs and photos dropped in the notes folder's
 * Inbox, each with a suggested folder and name in the numbered system. One
 * click files it there; Change picks another place; Leave in Inbox keeps it.
 */
export const InboxFiles: React.FC = () => {
  const { t } = useTranslation();
  const files = useInboxFiles();
  if (files.length === 0) return null;

  const file = async (inboxFile: InboxFile, filing: Filing) => {
    const result = await commands.fileInboxFile(inboxFile.name, filing);
    if (result.status === "error") {
      notify({
        title: t("settings.notes.inbox.failed", { error: result.error }),
      });
      return false;
    }
    notify({
      title: t("settings.notes.filing.filed", { place: shown(filing.folders) }),
    });
    return true;
  };

  return (
    <section className="space-y-2" data-inbox-files>
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-sm font-semibold">
          {t("settings.notes.inbox.title", { count: files.length })}
        </h2>
        <p className="text-xs text-ink-3">{t("settings.notes.inbox.where")}</p>
      </div>
      {files.map((inboxFile) => {
        const Icon = iconFor(inboxFile.name);
        const extension = extensionOf(inboxFile.name);
        return (
          <FilingSuggestion
            key={`${inboxFile.name}-${inboxFile.modified_at}`}
            id={`inbox-${inboxFile.name}`}
            filing={inboxFile.filing}
            name={
              extension
                ? `${inboxFile.filing.name}.${extension}`
                : inboxFile.filing.name
            }
            heading={
              <p className="flex items-center gap-1.5 text-xs text-ink-3">
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{inboxFile.name}</span>
              </p>
            }
            dismissLabel={t("settings.notes.inbox.leave")}
            onFile={(filing) => file(inboxFile, filing)}
            onDismiss={() => void commands.leaveInboxFile(inboxFile.name)}
          />
        );
      })}
    </section>
  );
};
