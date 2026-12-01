import { useCallback, useEffect, useRef, useState } from "react";
import {
  commands,
  events,
  type Note,
  type NoteKind,
  type NoteRecordingState,
  type NoteStage,
} from "@/bindings";

export interface NotesFilter {
  search: string;
  tag: string | null;
  kind: NoteKind | null;
}

/** The note list, kept in sync with the backend's events. */
export const useNotes = (filter: NotesFilter) => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [progress, setProgress] = useState<Record<number, NoteStage>>({});
  const filterRef = useRef(filter);
  filterRef.current = filter;

  const reload = useCallback(async () => {
    const { search, tag, kind } = filterRef.current;
    const [list, allTags] = await Promise.all([
      commands.listNotes({
        search: search.trim() || null,
        tag,
        kind,
        limit: 300,
      }),
      commands.listNoteTags(),
    ]);
    if (list.status === "ok") setNotes(list.data);
    if (allTags.status === "ok") setTags(allTags.data);
    setLoaded(true);
  }, []);

  // Searching waits for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(reload, filter.search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [filter.search, filter.tag, filter.kind, reload]);

  useEffect(() => {
    const changed = events.notesChanged.listen(({ payload }) => {
      if (payload.action === "deleted") {
        setNotes((prev) => prev.filter((n) => n.id !== payload.id));
        return;
      }
      const note = payload.note;
      setNotes((prev) => {
        const index = prev.findIndex((n) => n.id === note.id);
        if (index === -1) {
          // New notes go first; a filtered list reloads to decide.
          const { search, tag, kind } = filterRef.current;
          if (search || tag || kind) {
            void reload();
            return prev;
          }
          return [note, ...prev];
        }
        const next = [...prev];
        next[index] = note;
        return next;
      });
      if (note.tags.length) {
        void commands.listNoteTags().then((r) => {
          if (r.status === "ok") setTags(r.data);
        });
      }
    });
    const progressed = events.noteProgress.listen(({ payload }) => {
      setProgress((prev) => {
        if (payload.stage.stage === "done") {
          const { [payload.note_id]: _done, ...rest } = prev;
          return rest;
        }
        return { ...prev, [payload.note_id]: payload.stage };
      });
    });
    return () => {
      changed.then((fn) => fn());
      progressed.then((fn) => fn());
    };
  }, [reload]);

  return { notes, tags, loaded, progress, reload };
};

/** The recording in progress, if any, with live levels. */
export const useNoteRecording = () => {
  const [recording, setRecording] = useState<NoteRecordingState | null>(null);

  useEffect(() => {
    void commands.getNoteRecording().then(setRecording);
    const levels = events.noteRecordingState.listen(({ payload }) =>
      setRecording(payload),
    );
    // A recording ends when its note is no longer recording.
    const changed = events.notesChanged.listen(({ payload }) => {
      setRecording((current) => {
        if (!current) return current;
        if (payload.action === "deleted" && payload.id === current.note_id) {
          return null;
        }
        if (
          payload.action === "saved" &&
          payload.note.id === current.note_id &&
          payload.note.status !== "recording"
        ) {
          return null;
        }
        return current;
      });
    });
    return () => {
      levels.then((fn) => fn());
      changed.then((fn) => fn());
    };
  }, []);

  return { recording, setRecording };
};

/** `12:05` or `1:02:03`. */
export const formatElapsed = (ms: number) => {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};
