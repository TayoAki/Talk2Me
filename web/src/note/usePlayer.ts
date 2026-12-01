// One player for a note's recording. A meeting has two tracks (your
// microphone and the meeting's audio); one plays at a time, and switching
// keeps the place. Tapping a transcript time seeks there, on that speaker's
// track.
import { useCallback, useEffect, useRef, useState } from "react";
import { getAudio, type Note } from "../lib/store";

export type Track = "me" | "others";

export interface Player {
  tracks: Track[];
  track: Track;
  playing: boolean;
  timeMs: number;
  durationMs: number;
  toggle: () => void;
  seek: (ms: number, track?: Track) => void;
  skip: (seconds: number) => void;
  setTrack: (track: Track) => void;
}

export function usePlayer(note: Note): Player {
  const audio = useRef<Partial<Record<Track, HTMLAudioElement>>>({});
  const [tracks, setTracks] = useState<Track[]>([]);
  const [track, setTrackState] = useState<Track>("me");
  const [playing, setPlaying] = useState(false);
  const [timeMs, setTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(note.duration_ms);

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    const made: Partial<Record<Track, HTMLAudioElement>> = {};
    void Promise.all(
      note.audio.map(async (speaker) => {
        const blob = await getAudio(note.id, speaker);
        if (!blob || cancelled) return;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        const element = new Audio(url);
        element.preload = "metadata";
        made[speaker] = element;
      }),
    ).then(() => {
      if (cancelled) return;
      audio.current = made;
      const found = (["others", "me"] as const).filter((t) => made[t]);
      setTracks(found);
      if (found[0]) setTrackState(found[0]);
    });
    return () => {
      cancelled = true;
      Object.values(made).forEach((a) => a?.pause());
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [note.id, note.audio]);

  const current = audio.current[track];
  useEffect(() => {
    if (!current) return;
    const tick = () => setTimeMs(current.currentTime * 1000);
    const meta = () => {
      if (Number.isFinite(current.duration)) setDurationMs(current.duration * 1000);
    };
    const stop = () => setPlaying(false);
    current.addEventListener("timeupdate", tick);
    current.addEventListener("loadedmetadata", meta);
    current.addEventListener("ended", stop);
    current.addEventListener("pause", stop);
    return () => {
      current.removeEventListener("timeupdate", tick);
      current.removeEventListener("loadedmetadata", meta);
      current.removeEventListener("ended", stop);
      current.removeEventListener("pause", stop);
    };
  }, [current]);

  const play = useCallback((element: HTMLAudioElement) => {
    void element.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    );
  }, []);

  const toggle = useCallback(() => {
    const element = audio.current[track];
    if (!element) return;
    if (element.paused) play(element);
    else element.pause();
  }, [track, play]);

  const setTrack = useCallback(
    (next: Track) => {
      const from = audio.current[track];
      const to = audio.current[next];
      if (!to || next === track) return;
      const wasPlaying = from ? !from.paused : false;
      from?.pause();
      if (from) to.currentTime = from.currentTime;
      setTrackState(next);
      if (wasPlaying) play(to);
    },
    [track, play],
  );

  const seek = useCallback(
    (ms: number, on?: Track) => {
      const target = on && audio.current[on] ? on : track;
      if (target !== track) {
        audio.current[track]?.pause();
        setTrackState(target);
      }
      const element = audio.current[target];
      if (!element) return;
      element.currentTime = Math.max(0, ms / 1000);
      setTimeMs(ms);
      play(element);
    },
    [track, play],
  );

  const skip = useCallback(
    (seconds: number) => {
      const element = audio.current[track];
      if (!element) return;
      element.currentTime = Math.max(0, element.currentTime + seconds);
      setTimeMs(element.currentTime * 1000);
    },
    [track],
  );

  return { tracks, track, playing, timeMs, durationMs, toggle, seek, skip, setTrack };
}
