import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSettings } from "@/hooks/useSettings";
import { Alert } from "../../ui/Alert";
import { TrialEndedNotice } from "../license/TrialEndedNotice";
import { NoteDetail } from "./NoteDetail";
import { NoteList } from "./NoteList";
import { NotesOptions } from "./NotesOptions";
import { Recorder } from "./Recorder";
import { useNoteRecording, useNotes, type NotesFilter } from "./useNotes";

/** Voice notes and meeting notes: record, browse, read and rewrite. */
export const NotesSettings: React.FC = () => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<NotesFilter>({
    search: "",
    tag: null,
    kind: null,
  });
  const [openId, setOpenId] = useState<number | null>(null);
  const { notes, tags, loaded, progress } = useNotes(filter);
  const { recording, setRecording } = useNoteRecording();
  const { getSetting } = useSettings();
  // The Fast Local AI model misses action items and invents decisions in
  // meeting notes; the Polished one doesn't (tested 1 Dec 2026).
  const fastLocalModel =
    getSetting("post_process_provider_id") === "local_ai" &&
    getSetting("post_process_models")?.["local_ai"] ===
      "qwen2.5-1.5b-instruct-q4";
  const open =
    openId === null ? null : (notes.find((n) => n.id === openId) ?? null);

  return (
    <div className="max-w-3xl w-full mx-auto space-y-6">
      <TrialEndedNotice message={t("settings.notes.trialEnded")} />
      {fastLocalModel && (
        <Alert variant="info">{t("settings.notes.betterModel")}</Alert>
      )}

      <Recorder
        recording={recording}
        onRecordingChange={setRecording}
        onOpenNote={(id) => {
          setFilter({ search: "", tag: null, kind: null });
          setOpenId(id);
        }}
      />

      {open ? (
        <NoteDetail
          key={open.id}
          note={open}
          stage={progress[open.id]}
          onBack={() => setOpenId(null)}
        />
      ) : (
        <NoteList
          notes={notes.filter((n) => n.id !== recording?.note_id)}
          tags={tags}
          loaded={loaded}
          progress={progress}
          filter={filter}
          onFilterChange={setFilter}
          onOpen={setOpenId}
        />
      )}

      {!open && <NotesOptions />}
    </div>
  );
};
