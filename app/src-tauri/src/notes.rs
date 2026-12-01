//! Voice notes and meeting notes: one recording at a time, then a background
//! queue that transcribes each note and writes it up with the AI provider
//! (Marshmemos Local AI by default), without blocking dictation.
//!
//! A meeting's transcript comes from two tracks, the microphone ("You") and
//! the computer's audio ("Others"), each cut at pauses and transcribed piece
//! by piece so the turns can be put back in time order.

use anyhow::{anyhow, Result};
use log::{error, info, warn};
use marshmemos_core::notes::{
    self, NoteKind, NoteTemplate, RewritePreset, Segment, SpanOptions, Speaker, SAMPLE_RATE,
};
use serde::{Deserialize, Serialize};
use specta::Type;
use std::cell::Cell;
use std::collections::VecDeque;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager};
use tauri_specta::Event;

use crate::audio_toolkit::{decode_audio_file, read_wav_samples, save_wav_file};
use crate::managers::transcription::{ChunkControl, Transcription, TranscriptionManager};
use crate::meeting_capture::{Capture, CaptureWarnings};
use crate::notes_store::{Note, NoteQuery, NoteStatus, NotesStore};
use crate::settings::get_settings;

/// Most words sent to the model at once; Local AI's context holds about
/// 4,000 tokens, prompt and reply included.
const WORDS_PER_PART: usize = 1_400;
/// Deadline for one writing step. A long part on a laptop CPU is slow.
const WRITE_TIMEOUT: Duration = Duration::from_secs(300);
const REWRITE_TIMEOUT: Duration = Duration::from_secs(180);
/// How often the recorder's meters update.
const LEVELS_EVERY: Duration = Duration::from_millis(250);
const DICTATION_POLL: Duration = Duration::from_millis(200);
/// How often the sync folder is checked for edits and new recordings.
const SYNC_EVERY: Duration = Duration::from_secs(20);
/// Audio dropped here (from a phone's voice memos, through iCloud Drive,
/// Dropbox, Google Drive or OneDrive) becomes a voice note; in `Meetings`,
/// a meeting.
pub const INBOX: &str = "Inbox";
const INBOX_MEETINGS: &str = "Meetings";
const INBOX_IMPORTED: &str = "Imported";
/// Recordings Marshmemos can read (`decode_audio_file`).
const INBOX_EXTENSIONS: &[&str] = &[
    "m4a", "mp3", "aac", "wav", "flac", "ogg", "oga", "opus", "webm", "mp4", "mov",
];

/// Live state of the recording, for the recorder screen and the tray.
#[derive(Clone, Debug, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct NoteRecordingState {
    pub note_id: i64,
    pub kind: NoteKind,
    pub elapsed_ms: u64,
    /// `None` when the microphone isn't being recorded.
    pub mic_level: Option<f32>,
    /// `None` when the computer's audio isn't being recorded.
    pub system_level: Option<f32>,
    /// A device stopped delivering audio.
    pub failed: bool,
    /// Why the microphone isn't being recorded (privacy settings, no device).
    pub mic_warning: Option<String>,
    /// Why the computer's audio isn't being recorded, if it was asked for.
    pub system_warning: Option<String>,
}

/// A note was added, changed or deleted.
#[derive(Clone, Debug, Serialize, Deserialize, Type, tauri_specta::Event)]
#[serde(tag = "action", rename_all = "snake_case")]
pub enum NotesChanged {
    Saved { note: Note },
    Deleted { id: i64 },
}

/// How far processing a note has got.
#[derive(Clone, Debug, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct NoteProgress {
    pub note_id: i64,
    pub stage: NoteStage,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, Type)]
#[serde(tag = "stage", rename_all = "snake_case")]
pub enum NoteStage {
    Queued,
    Transcribing { percent: u8 },
    Writing { part: u32, parts: u32 },
    Done,
}

struct Recording {
    note_id: i64,
    kind: NoteKind,
    capture: Capture,
    warnings: CaptureWarnings,
}

#[derive(Default)]
struct Queue {
    waiting: VecDeque<i64>,
    running: Option<i64>,
}

pub struct NotesManager {
    app: AppHandle,
    store: NotesStore,
    recording: Mutex<Option<Recording>>,
    queue: Mutex<Queue>,
    wake: Condvar,
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|p| p.into_inner())
}

impl NotesManager {
    pub fn new(app: &AppHandle) -> Result<Arc<Self>> {
        let data_dir = crate::portable::app_data_dir(app)?;
        let manager = Arc::new(Self {
            app: app.clone(),
            store: NotesStore::open(&data_dir)?,
            recording: Mutex::new(None),
            queue: Mutex::new(Queue::default()),
            wake: Condvar::new(),
        });
        let worker = Arc::clone(&manager);
        thread::Builder::new()
            .name("notes".into())
            .spawn(move || worker.run_queue())?;
        let syncer = Arc::clone(&manager);
        thread::Builder::new()
            .name("notes-sync".into())
            .spawn(move || syncer.run_folder_sync())?;
        // Anything a quit or crash left half done still has its audio.
        for id in manager.store.interrupted()? {
            info!("Resuming note {id} after a restart");
            manager.store.set_status(id, NoteStatus::Processing, None)?;
            manager.enqueue(id);
        }
        Ok(manager)
    }

    pub fn store(&self) -> &NotesStore {
        &self.store
    }

    fn saved(&self, id: i64) {
        match self.store.get(id) {
            Ok(Some(note)) => {
                if note.status == NoteStatus::Ready {
                    self.sync_note(&note);
                }
                let _ = NotesChanged::Saved { note }.emit(&self.app);
            }
            Ok(None) => {}
            Err(e) => error!("Couldn't read note {id}: {e}"),
        }
    }

    // --- Folder sync ----------------------------------------------------------

    /// The sync folder, when one is set and still exists.
    fn sync_folder(&self) -> Option<PathBuf> {
        let folder = get_settings(&self.app).notes_sync_folder;
        let folder = PathBuf::from(folder.trim());
        (!folder.as_os_str().is_empty() && folder.is_dir()).then_some(folder)
    }

    /// Writes the note to the sync folder as Markdown, replacing its old file
    /// (the title may have changed). Errors are logged; the note is safe in
    /// the app either way.
    fn sync_note(&self, note: &Note) {
        let Some(folder) = self.sync_folder() else {
            return;
        };
        if let Err(e) = write_synced(&folder, note) {
            warn!(
                "Couldn't save note {} to {}: {e}",
                note.id,
                folder.display()
            );
        }
    }

    fn unsync_note(&self, id: i64) {
        if let Some(folder) = self.sync_folder() {
            remove_synced(&folder, id, None);
        }
    }

    /// Keeps the sync folder and the notes in step, both ways: edits made to
    /// the files elsewhere come back in, and recordings dropped in the inbox
    /// become notes.
    fn run_folder_sync(&self) {
        let mut sizes: std::collections::HashMap<PathBuf, u64> = Default::default();
        loop {
            if let Some(folder) = self.sync_folder() {
                for id in import_web_notes(&self.store, &folder) {
                    info!("Note {id} came in from Marshmemos Web");
                    self.saved(id);
                }
                for id in apply_folder_edits(&self.store, &folder) {
                    info!("Note {id} was edited in the sync folder");
                    self.saved(id);
                }
                let inbox = folder.join(INBOX);
                ensure_inbox(&inbox);
                for (path, kind) in inbox_ready_files(&inbox, &mut sizes) {
                    match self.import_file(&path, kind) {
                        Ok(note) => {
                            info!("Imported {} as note {}", path.display(), note.id);
                            move_to_imported(&inbox, &path);
                        }
                        Err(e) => {
                            warn!("Couldn't import {}: {e}", path.display());
                            move_to_imported(&inbox, &path);
                        }
                    }
                }
            }
            thread::sleep(SYNC_EVERY);
        }
    }

    /// Saves every finished note to the sync folder. Returns how many.
    pub fn sync_all(&self) -> Result<usize> {
        let folder = self
            .sync_folder()
            .ok_or_else(|| anyhow!("choose a folder that exists first"))?;
        let notes = self.store.list(&NoteQuery {
            limit: Some(1000),
            ..Default::default()
        })?;
        let mut written = 0;
        for note in notes.iter().filter(|n| n.status == NoteStatus::Ready) {
            write_synced(&folder, note)?;
            written += 1;
        }
        Ok(written)
    }

    fn progress(&self, note_id: i64, stage: NoteStage) {
        let _ = NoteProgress { note_id, stage }.emit(&self.app);
    }

    // --- Recording -----------------------------------------------------------

    pub fn start_recording(self: &Arc<Self>, kind: NoteKind) -> Result<NoteRecordingState> {
        let mut recording = lock(&self.recording);
        if recording.is_some() {
            return Err(anyhow!("a recording is already running"));
        }
        let settings = get_settings(&self.app);
        let template = match kind {
            NoteKind::Meeting => settings.meeting_template,
            NoteKind::Voice => NoteTemplate::Standard,
        };
        let (note, dir) = self.store.create(kind, template, NoteStatus::Recording)?;
        let with_system = kind == NoteKind::Meeting && settings.meeting_system_audio;
        let (capture, warnings) =
            match Capture::start(&dir, with_system, settings.selected_microphone.as_deref()) {
                Ok(started) => started,
                Err(e) => {
                    let _ = self.store.delete(note.id);
                    return Err(e);
                }
            };
        info!("Recording {:?} note {}", kind, note.id);
        let state = NoteRecordingState {
            note_id: note.id,
            kind,
            elapsed_ms: 0,
            mic_level: warnings.microphone.is_none().then_some(0.0),
            system_level: with_system
                .then_some(0.0)
                .filter(|_| warnings.system.is_none()),
            failed: false,
            mic_warning: warnings.microphone.clone(),
            system_warning: warnings.system.clone(),
        };
        *recording = Some(Recording {
            note_id: note.id,
            kind,
            capture,
            warnings,
        });
        drop(recording);
        let _ = NotesChanged::Saved { note }.emit(&self.app);
        crate::tray::update_tray_menu(&self.app);

        let ticker = Arc::clone(self);
        thread::Builder::new()
            .name("notes-levels".into())
            .spawn(move || ticker.emit_levels_while_recording())?;
        Ok(state)
    }

    fn emit_levels_while_recording(&self) {
        loop {
            thread::sleep(LEVELS_EVERY);
            let Some(state) = self.recording_state() else {
                return;
            };
            let _ = state.emit(&self.app);
        }
    }

    pub fn recording_state(&self) -> Option<NoteRecordingState> {
        let recording = lock(&self.recording);
        let r = recording.as_ref()?;
        let levels = r.capture.levels();
        Some(NoteRecordingState {
            note_id: r.note_id,
            kind: r.kind,
            elapsed_ms: levels.elapsed_ms,
            mic_level: levels.mic,
            system_level: levels.system,
            failed: levels.failed,
            mic_warning: r.warnings.microphone.clone(),
            system_warning: r.warnings.system.clone(),
        })
    }

    pub fn is_recording(&self) -> bool {
        lock(&self.recording).is_some()
    }

    /// Stops the recording and queues the note to be written up.
    pub fn stop_recording(&self) -> Result<Note> {
        let recording = lock(&self.recording)
            .take()
            .ok_or_else(|| anyhow!("nothing is being recorded"))?;
        let elapsed = recording.capture.elapsed();
        let id = recording.note_id;
        crate::tray::update_tray_menu(&self.app);
        let tracks = match recording.capture.finish() {
            Ok(tracks) => tracks,
            Err(e) => {
                self.store
                    .set_status(id, NoteStatus::Failed, Some(&e.to_string()))?;
                self.saved(id);
                return Err(e);
            }
        };
        for track in &tracks {
            info!(
                "Note {id}: {:?} track {} ({:.1}s)",
                track.speaker,
                track.path.display(),
                track.samples as f64 / SAMPLE_RATE as f64
            );
        }
        if tracks.iter().all(|t| t.samples == 0) {
            let message = "no audio reached Marshmemos; check the microphone";
            self.store
                .set_status(id, NoteStatus::Failed, Some(message))?;
            self.saved(id);
            return Err(anyhow!(message));
        }
        self.store.set_duration(id, elapsed.as_millis() as i64)?;
        self.store.set_status(id, NoteStatus::Processing, None)?;
        self.enqueue(id);
        self.saved(id);
        self.store
            .get(id)?
            .ok_or_else(|| anyhow!("note {id} vanished"))
    }

    /// Stops the recording and throws it away.
    pub fn cancel_recording(&self) -> Result<()> {
        let Some(recording) = lock(&self.recording).take() else {
            return Ok(());
        };
        crate::tray::update_tray_menu(&self.app);
        let id = recording.note_id;
        let _ = recording.capture.finish();
        self.store.delete(id)?;
        let _ = NotesChanged::Deleted { id }.emit(&self.app);
        Ok(())
    }

    // --- Files ------------------------------------------------------------------

    /// Turns an audio or video file into a note. A meeting recording is
    /// labelled "Others" throughout (the file can't tell speakers apart).
    pub fn import_file(&self, path: &Path, kind: NoteKind) -> Result<Note> {
        let template = match kind {
            NoteKind::Meeting => get_settings(&self.app).meeting_template,
            NoteKind::Voice => NoteTemplate::Standard,
        };
        let samples = catch_unwind(AssertUnwindSafe(|| decode_audio_file(path)))
            .unwrap_or_else(|_| Err(anyhow!("the file couldn't be read")))?;
        if samples.is_empty() {
            return Err(anyhow!("the file has no audio"));
        }
        let (note, dir) = self.store.create(kind, template, NoteStatus::Processing)?;
        let file = match kind {
            NoteKind::Meeting => "others.wav",
            NoteKind::Voice => "me.wav",
        };
        if let Err(e) = save_wav_file(dir.join(file), &samples) {
            let _ = self.store.delete(note.id);
            return Err(e);
        }
        let duration_ms = samples.len() as i64 * 1000 / SAMPLE_RATE as i64;
        self.store.set_duration(note.id, duration_ms)?;
        self.enqueue(note.id);
        self.saved(note.id);
        self.store
            .get(note.id)?
            .ok_or_else(|| anyhow!("note vanished"))
    }

    // --- Processing -------------------------------------------------------------

    pub fn enqueue(&self, id: i64) {
        {
            let mut queue = lock(&self.queue);
            if queue.running == Some(id) || queue.waiting.contains(&id) {
                return;
            }
            queue.waiting.push_back(id);
            self.app
                .state::<Arc<TranscriptionManager>>()
                .set_notes_active(true);
        }
        self.progress(id, NoteStage::Queued);
        self.wake.notify_one();
    }

    /// Writes the note up again (after an error, or after AI was turned on),
    /// transcribing the audio again first when `retranscribe` is set.
    pub fn retry(&self, id: i64, retranscribe: bool, template: Option<NoteTemplate>) -> Result<()> {
        if lock(&self.recording)
            .as_ref()
            .is_some_and(|r| r.note_id == id)
        {
            return Err(anyhow!("the note is still recording"));
        }
        if let Some(template) = template {
            self.store.set_template(id, template)?;
        }
        if retranscribe {
            self.store.set_transcript(id, "")?;
        }
        self.store.set_status(id, NoteStatus::Processing, None)?;
        self.saved(id);
        self.enqueue(id);
        Ok(())
    }

    fn run_queue(&self) {
        loop {
            let id = {
                let mut queue = lock(&self.queue);
                let id = loop {
                    if let Some(id) = queue.waiting.pop_front() {
                        break id;
                    }
                    queue = self.wake.wait(queue).unwrap_or_else(|p| p.into_inner());
                };
                queue.running = Some(id);
                id
            };
            let result = catch_unwind(AssertUnwindSafe(|| self.process(id)))
                .unwrap_or_else(|_| Err(anyhow!("processing crashed")));
            if let Err(e) = result {
                warn!("Note {id} failed: {e}");
                let _ = self
                    .store
                    .set_status(id, NoteStatus::Failed, Some(&e.to_string()));
            }
            let idle = {
                let mut queue = lock(&self.queue);
                queue.running = None;
                queue.waiting.is_empty()
            };
            if idle {
                let tm = self.app.state::<Arc<TranscriptionManager>>();
                tm.set_notes_active(false);
                if !crate::tray::dictation_in_progress(&self.app) {
                    tm.maybe_unload_immediately("notes");
                }
            }
            self.progress(id, NoteStage::Done);
            self.saved(id);
        }
    }

    fn process(&self, id: i64) -> Result<()> {
        let Some(note) = self.store.get(id)? else {
            return Ok(()); // deleted while queued
        };
        let dir = self
            .store
            .folder_of(id)?
            .ok_or_else(|| anyhow!("note {id} has no folder"))?;
        let settings = get_settings(&self.app);
        if settings.selected_model.is_empty() {
            return Err(anyhow!("choose a speech model in Settings first"));
        }

        let transcript = if note.transcript.trim().is_empty() {
            let transcript = self.transcribe(id, note.kind, &dir)?;
            if transcript.trim().is_empty() {
                return Err(anyhow!("no speech was found in the recording"));
            }
            self.store.set_transcript(id, &transcript)?;
            self.saved(id);
            transcript
        } else {
            // A retry keeps the transcript and only writes the notes again.
            note.transcript.clone()
        };

        let ai_ready = crate::smart::ai_configured(&settings);
        let pro = crate::licensing::pro_available(&self.app);
        let (title, body, unverified, ai_error) = if ai_ready && pro {
            match self.write_up(id, note.kind, note.template, &transcript) {
                Ok(written) => {
                    let (body, unverified) = notes::finalize_note(
                        note.template,
                        &written.title,
                        &written.body,
                        &transcript,
                    );
                    (written.title, body, unverified, None)
                }
                Err(e) => {
                    warn!("Couldn't write up note {id}: {e}");
                    (
                        notes::fallback_title(&transcript),
                        String::new(),
                        Vec::new(),
                        Some(e),
                    )
                }
            }
        } else {
            (
                notes::fallback_title(&transcript),
                String::new(),
                Vec::new(),
                None,
            )
        };
        // A title the user typed meanwhile wins over the model's.
        let current = self.store.get(id)?.map(|n| n.title).unwrap_or_default();
        let title = if current.trim().is_empty() || current == notes::fallback_title(&transcript) {
            title
        } else {
            current
        };
        self.store.finish(id, &title, &body, &unverified)?;
        if let Some(e) = ai_error {
            self.store.set_status(
                id,
                NoteStatus::Ready,
                Some(&format!("AI notes failed: {e}")),
            )?;
        }

        if settings.notes_webhook_auto && !settings.notes_webhook_url.trim().is_empty() {
            if let Some(note) = self.store.get(id)? {
                if let Err(e) =
                    tauri::async_runtime::block_on(send_webhook(&settings.notes_webhook_url, &note))
                {
                    warn!("Couldn't send note {id} to the webhook: {e}");
                }
            }
        }
        Ok(())
    }

    /// The note's transcript: plain text for a voice note, "[mm:ss] You:" /
    /// "Others:" lines for a meeting.
    fn transcribe(&self, id: i64, kind: NoteKind, dir: &Path) -> Result<String> {
        let tm = Arc::clone(&self.app.state::<Arc<TranscriptionManager>>());
        let tracks: Vec<(Speaker, PathBuf)> =
            [(Speaker::Me, "me.wav"), (Speaker::Others, "others.wav")]
                .into_iter()
                .map(|(speaker, file)| (speaker, dir.join(file)))
                .filter(|(_, path)| path.exists())
                .collect();
        if tracks.is_empty() {
            return Err(anyhow!("the recording is missing"));
        }
        let audio: Vec<(Speaker, Vec<f32>)> = tracks
            .into_iter()
            .map(|(speaker, path)| {
                read_wav_samples(&path)
                    .map(|samples| (speaker, samples))
                    .map_err(|e| anyhow!("couldn't read {}: {e}", path.display()))
            })
            .collect::<Result<_>>()?;
        let total: usize = audio.iter().map(|(_, s)| s.len()).sum::<usize>().max(1);
        let cancelled = AtomicBool::new(false);

        // Only the stretches with speech are transcribed: speech models make
        // words up in long silences.
        let mut segments = Vec::new();
        let mut offset = 0;
        for (speaker, samples) in audio {
            for span in notes::speech_spans(&samples, SpanOptions::default()) {
                let control = NoteControl {
                    manager: self,
                    note_id: id,
                    cancelled: &cancelled,
                    offset: offset + span.start,
                    total,
                    percent: Cell::new(255),
                };
                let clip = samples[span.start..span.end].to_vec();
                let Some(Transcription { text, .. }) = tm.transcribe_in_chunks(clip, &control)?
                else {
                    return Err(anyhow!("transcription was stopped"));
                };
                let span_ms = notes::samples_to_ms(span.end - span.start);
                if !notes::is_phantom(&text, span_ms) {
                    segments.push(Segment {
                        speaker,
                        start_ms: notes::samples_to_ms(span.start),
                        end_ms: notes::samples_to_ms(span.end),
                        text: text.trim().to_string(),
                    });
                }
            }
            offset += samples.len();
        }
        if kind == NoteKind::Voice && segments.iter().all(|s| s.speaker == Speaker::Me) {
            segments.sort_by_key(|s| s.start_ms);
            return Ok(notes::join_voice_segments(&segments));
        }
        let segments = notes::merge_segments(notes::drop_echo(segments));
        Ok(notes::format_transcript(&segments))
    }

    /// Asks the model for the notes, in parts for a long transcript, then
    /// merges the parts.
    fn write_up(
        &self,
        id: i64,
        kind: NoteKind,
        template: NoteTemplate,
        transcript: &str,
    ) -> Result<notes::StructuredNote, String> {
        let settings = get_settings(&self.app);
        let parts = notes::split_for_model(transcript, WORDS_PER_PART);
        let mut written: Vec<String> = Vec::new();
        let total_steps = parts.len() + usize::from(parts.len() > 1);
        for (i, part) in parts.iter().enumerate() {
            self.progress(
                id,
                NoteStage::Writing {
                    part: i as u32 + 1,
                    parts: total_steps as u32,
                },
            );
            let prompt = notes::note_prompt(kind, template, part, Some((i, parts.len())));
            let reply = tauri::async_runtime::block_on(crate::smart::complete_with_timeout(
                &settings,
                &prompt,
                WRITE_TIMEOUT,
            ))?;
            written.push(reply);
        }
        // Merge in groups small enough for the model, until one is left.
        while written.len() > 1 {
            self.progress(
                id,
                NoteStage::Writing {
                    part: total_steps as u32,
                    parts: total_steps as u32,
                },
            );
            let groups = group_by_words(std::mem::take(&mut written), WORDS_PER_PART);
            if groups.iter().all(|g| g.len() == 1) {
                // Each part is too long to merge with another: keep them in order.
                written = vec![groups
                    .into_iter()
                    .flatten()
                    .collect::<Vec<_>>()
                    .join("\n\n")];
                break;
            }
            for group in groups {
                if group.len() == 1 {
                    written.extend(group);
                    continue;
                }
                let prompt = notes::combine_prompt(kind, template, &group);
                written.push(tauri::async_runtime::block_on(
                    crate::smart::complete_with_timeout(&settings, &prompt, WRITE_TIMEOUT),
                )?);
            }
        }
        let reply = written.pop().unwrap_or_default();
        let note = notes::parse_note(&reply, transcript);
        if note.body.trim().is_empty() {
            return Err("the model returned empty notes".into());
        }
        Ok(note)
    }

    // --- Editing ----------------------------------------------------------------

    /// Rewrites the note's text per a preset or the user's own instruction,
    /// without saving it; the user decides what to do with the result.
    pub fn rewrite(
        &self,
        id: i64,
        preset: Option<RewritePreset>,
        instruction: Option<String>,
    ) -> Result<String, String> {
        let note = self
            .store
            .get(id)
            .map_err(|e| e.to_string())?
            .ok_or("the note no longer exists")?;
        let settings = get_settings(&self.app);
        if !crate::smart::ai_configured(&settings) {
            return Err("set up an AI provider (or Marshmemos Local AI) first".into());
        }
        if !crate::licensing::pro_available(&self.app) {
            return Err("rewriting needs a Marshmemos license".into());
        }
        let instruction = match (preset, instruction) {
            (_, Some(custom)) if !custom.trim().is_empty() => custom,
            (Some(preset), _) => preset.instruction().to_string(),
            _ => return Err("choose a rewrite".into()),
        };
        let text = if note.body.trim().is_empty() {
            &note.transcript
        } else {
            &note.body
        };
        let prompt = notes::rewrite_prompt(&instruction, text);
        let reply = tauri::async_runtime::block_on(crate::smart::complete_with_timeout(
            &settings,
            &prompt,
            REWRITE_TIMEOUT,
        ))?;
        let reply = marshmemos_core::guard::tidy(&reply, text);
        if reply.trim().is_empty() {
            return Err("the model returned nothing".into());
        }
        Ok(reply)
    }

    pub fn update(&self, id: i64, title: &str, body: &str, tags: &[String]) -> Result<Note> {
        self.store.update(id, title, body, tags)?;
        self.saved(id);
        self.store.get(id)?.ok_or_else(|| anyhow!("note vanished"))
    }

    pub fn delete(&self, id: i64) -> Result<()> {
        if lock(&self.recording)
            .as_ref()
            .is_some_and(|r| r.note_id == id)
        {
            return self.cancel_recording();
        }
        lock(&self.queue).waiting.retain(|&q| q != id);
        self.store.delete(id)?;
        self.unsync_note(id);
        let _ = NotesChanged::Deleted { id }.emit(&self.app);
        Ok(())
    }

    pub fn list(&self, query: &NoteQuery) -> Result<Vec<Note>> {
        self.store.list(query)
    }

    pub fn markdown(&self, id: i64) -> Result<String> {
        let note = self.store.get(id)?.ok_or_else(|| anyhow!("no such note"))?;
        let created = chrono::DateTime::from_timestamp_millis(note.created_at)
            .map(|t| {
                t.with_timezone(&chrono::Local)
                    .format("%-d %b %Y, %H:%M")
                    .to_string()
            })
            .unwrap_or_default();
        Ok(notes::to_markdown(&note.export(), &created))
    }
}

/// Applies edits made to note files in `folder` (title, tags, notes) to the
/// notes they came from, and returns the ids that changed. Files of deleted
/// or unfinished notes are left alone.
fn apply_folder_edits(store: &NotesStore, folder: &Path) -> Vec<i64> {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return Vec::new();
    };
    let mut changed = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("md") {
            continue;
        }
        let Ok(text) = std::fs::read_to_string(&path) else {
            continue;
        };
        let Some(edit) = notes::parse_synced_markdown(&text) else {
            continue;
        };
        let Ok(Some(note)) = store.get(edit.id) else {
            continue;
        };
        if note.status != NoteStatus::Ready {
            continue;
        }
        let title = if edit.title.trim().is_empty() {
            note.title.clone()
        } else {
            edit.title
        };
        if title == note.title && edit.tags == note.tags && edit.body == note.body.trim() {
            continue;
        }
        match store.update(edit.id, &title, &edit.body, &edit.tags) {
            Ok(()) => changed.push(edit.id),
            Err(e) => warn!("Couldn't apply edits from {}: {e}", path.display()),
        }
    }
    changed
}

/// Takes in notes that Marshmemos Web saved into `folder`: each becomes a note
/// here (or updates the one it already became) and its file is removed, since
/// the app then writes the note's own file. Returns the ids that changed.
fn import_web_notes(store: &NotesStore, folder: &Path) -> Vec<i64> {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return Vec::new();
    };
    let mut changed = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("md") {
            continue;
        }
        let Ok(text) = std::fs::read_to_string(&path) else {
            continue;
        };
        let Some(web) = notes::parse_web_markdown(&text) else {
            continue;
        };
        let id = match store.find_same(web.created_at, &web.transcript) {
            Ok(Some(id)) => store
                .update(id, &web.title, &web.body, &web.tags)
                .map(|()| id),
            Ok(None) => store.insert_web_note(&web).map(|note| note.id),
            Err(e) => Err(e),
        };
        match id {
            Ok(id) => {
                if let Err(e) = std::fs::remove_file(&path) {
                    warn!("Couldn't remove {}: {e}", path.display());
                }
                changed.push(id);
            }
            Err(e) => warn!("Couldn't take in {}: {e}", path.display()),
        }
    }
    changed
}

fn ensure_inbox(inbox: &Path) {
    for dir in [inbox.to_path_buf(), inbox.join(INBOX_MEETINGS)] {
        if let Err(e) = std::fs::create_dir_all(&dir) {
            warn!("Couldn't create {}: {e}", dir.display());
        }
    }
}

/// Recordings in the inbox that are ready to import: a size that hasn't
/// changed since the last look, so a file still syncing from a phone is left
/// alone until it has fully arrived.
fn inbox_ready_files(
    inbox: &Path,
    sizes: &mut std::collections::HashMap<PathBuf, u64>,
) -> Vec<(PathBuf, NoteKind)> {
    let mut ready = Vec::new();
    for (dir, kind) in [
        (inbox.to_path_buf(), NoteKind::Voice),
        (inbox.join(INBOX_MEETINGS), NoteKind::Meeting),
    ] {
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let audio = path
                .extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| INBOX_EXTENSIONS.contains(&e.to_lowercase().as_str()));
            let hidden = path
                .file_name()
                .and_then(|n| n.to_str())
                .is_some_and(|n| n.starts_with('.'));
            if !audio || hidden || !path.is_file() {
                continue;
            }
            let Ok(size) = entry.metadata().map(|m| m.len()) else {
                continue;
            };
            if size > 0 && sizes.get(&path) == Some(&size) {
                sizes.remove(&path);
                ready.push((path, kind));
            } else {
                sizes.insert(path, size);
            }
        }
    }
    ready
}

/// Moves an imported recording out of the inbox, never overwriting.
fn move_to_imported(inbox: &Path, path: &Path) {
    let done = inbox.join(INBOX_IMPORTED);
    if let Err(e) = std::fs::create_dir_all(&done) {
        warn!("Couldn't create {}: {e}", done.display());
        return;
    }
    let name = path
        .file_name()
        .map(|n| n.to_os_string())
        .unwrap_or_default();
    let mut target = done.join(&name);
    if target.exists() {
        let stamp = chrono::Utc::now().timestamp_millis();
        target = done.join(format!("{stamp}-{}", name.to_string_lossy()));
    }
    if let Err(e) = std::fs::rename(path, &target) {
        warn!("Couldn't move {} out of the inbox: {e}", path.display());
    }
}

/// Writes `note` into `folder` (atomically) and removes any older file of
/// the same note under another title.
fn write_synced(folder: &Path, note: &Note) -> Result<()> {
    let export = note.export();
    let name = notes::sync_file_name(&export);
    let path = folder.join(&name);
    let partial = folder.join(format!(".{name}.partial"));
    std::fs::write(&partial, notes::to_synced_markdown(&export))?;
    std::fs::rename(&partial, &path)?;
    remove_synced(folder, note.id, Some(&name));
    Ok(())
}

/// Removes note `id`'s files from `folder`, except `keep`.
fn remove_synced(folder: &Path, id: i64, keep: Option<&str>) {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if notes::is_sync_file_of(&name, id) && Some(name.as_str()) != keep {
            if let Err(e) = std::fs::remove_file(entry.path()) {
                warn!("Couldn't remove {}: {e}", entry.path().display());
            }
        }
    }
}

/// Packs `parts` into groups of at most `max_words` (a part longer than that
/// gets a group of its own), keeping their order.
fn group_by_words(parts: Vec<String>, max_words: usize) -> Vec<Vec<String>> {
    let mut groups: Vec<Vec<String>> = Vec::new();
    let mut words = 0;
    for part in parts {
        let n = notes::word_count(&part);
        match groups.last_mut() {
            Some(group) if words + n <= max_words => {
                words += n;
                group.push(part);
            }
            _ => {
                words = n;
                groups.push(vec![part]);
            }
        }
    }
    groups
}

/// Posts a note to the user's webhook (Zapier, Make, n8n...).
pub async fn send_webhook(url: &str, note: &Note) -> Result<(), String> {
    let url = url.trim();
    let parsed = reqwest::Url::parse(url)
        .map_err(|_| "the webhook address isn't a valid URL".to_string())?;
    let local = matches!(parsed.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
    if parsed.scheme() != "https" && !(parsed.scheme() == "http" && local) {
        return Err("the webhook address must start with https://".into());
    }
    let created = marshmemos_core::mcp::iso_utc(note.created_at);
    let export = note.export();
    let body = serde_json::json!({
        "source": "marshmemos",
        "event": "note.ready",
        "note": export,
        "created_at_iso": created,
        "markdown": notes::to_markdown(&export, &created),
    });
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;
    let response = client
        .post(parsed)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("couldn't reach the webhook: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("the webhook answered {}", response.status()));
    }
    Ok(())
}

/// Reports a clip's progress as part of the whole note, and waits out
/// dictation between chunks so notes never slow down typing.
struct NoteControl<'a> {
    manager: &'a NotesManager,
    note_id: i64,
    cancelled: &'a AtomicBool,
    /// Where this clip starts among all the note's samples.
    offset: usize,
    total: usize,
    percent: Cell<u8>,
}

impl ChunkControl for NoteControl<'_> {
    fn proceed(&self) -> bool {
        loop {
            if self.cancelled.load(Ordering::Acquire) {
                return false;
            }
            if !crate::tray::dictation_in_progress(&self.manager.app) {
                return true;
            }
            thread::sleep(DICTATION_POLL);
        }
    }

    fn progress(&self, done: usize, _total: usize) {
        let percent = ((self.offset + done) * 100 / self.total).min(99) as u8;
        if self.percent.replace(percent) != percent {
            self.manager
                .progress(self.note_id, NoteStage::Transcribing { percent });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sync_files_follow_title_changes_and_deletes() {
        let dir = std::env::temp_dir().join(format!("t2m-sync-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("unrelated (7).md.txt"), "keep").unwrap();
        let mut note = Note {
            id: 7,
            kind: NoteKind::Meeting,
            template: NoteTemplate::Standard,
            created_at: 1_796_083_199_000,
            duration_ms: 60_000,
            title: "First title".into(),
            body: "## Summary\nDone.".into(),
            transcript: "[00:00] You: done".into(),
            tags: vec!["team".into()],
            status: NoteStatus::Ready,
            error: None,
            unverified_numbers: Vec::new(),
            audio: Vec::new(),
        };
        write_synced(&dir, &note).unwrap();
        note.title = "Renamed".into();
        write_synced(&dir, &note).unwrap();
        let mut names: Vec<String> = std::fs::read_dir(&dir)
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        assert_eq!(
            names,
            vec!["2026-11-30 Renamed (7).md", "unrelated (7).md.txt"]
        );
        let text = std::fs::read_to_string(dir.join("2026-11-30 Renamed (7).md")).unwrap();
        assert!(text.contains("marshmemos_id: 7") && text.contains("## Summary"));
        remove_synced(&dir, 7, None);
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 1);
        let _ = std::fs::remove_dir_all(&dir);
    }

    fn temp(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "t2m-{name}-{}-{}",
            std::process::id(),
            chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn edits_in_the_sync_folder_come_back() {
        let data = temp("sync-edits");
        let folder = temp("sync-folder");
        let store = NotesStore::open(&data).unwrap();
        let (note, _) = store
            .create(
                NoteKind::Meeting,
                NoteTemplate::Standard,
                NoteStatus::Processing,
            )
            .unwrap();
        store.set_transcript(note.id, "[00:00] You: done").unwrap();
        store
            .finish(note.id, "Weekly sync", "## Summary\nDone.", &[])
            .unwrap();
        let ready = store.get(note.id).unwrap().unwrap();
        write_synced(&folder, &ready).unwrap();

        // Untouched files change nothing.
        assert!(apply_folder_edits(&store, &folder).is_empty());

        let file = std::fs::read_dir(&folder)
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path();
        let text = std::fs::read_to_string(&file).unwrap();
        std::fs::write(
            &file,
            text.replace("# Weekly sync", "# Weekly sync (edited on phone)")
                .replace("Done.", "Done.\n- Follow up with Sam.")
                .replace("tags: []", "tags: [team]"),
        )
        .unwrap();
        assert_eq!(apply_folder_edits(&store, &folder), vec![note.id]);
        let edited = store.get(note.id).unwrap().unwrap();
        assert_eq!(edited.title, "Weekly sync (edited on phone)");
        assert_eq!(edited.body, "## Summary\nDone.\n- Follow up with Sam.");
        assert_eq!(edited.tags, vec!["team"]);
        assert_eq!(edited.transcript, "[00:00] You: done");
        // Applied once; the next look finds nothing new.
        write_synced(&folder, &edited).unwrap();
        assert!(apply_folder_edits(&store, &folder).is_empty());
        let _ = std::fs::remove_dir_all(&data);
        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn notes_saved_from_marshmemos_web_are_taken_in_once() {
        let data = temp("web-notes");
        let folder = temp("web-folder");
        let store = NotesStore::open(&data).unwrap();
        // What Marshmemos Web's Download writes: the desktop format with a web id.
        let web = notes::NoteExport {
            id: 1,
            kind: NoteKind::Voice,
            title: "Roof leak".into(),
            created_at: 1_796_111_702_000,
            duration_secs: 11,
            tags: vec!["unit-12".into()],
            notes: "## Action items\n- [ ] Call the roofer on Tuesday".into(),
            transcript: "Call the roofing company on Tuesday.".into(),
        };
        let file = folder.join(notes::sync_file_name(&web).replace("(1).md", "(w1).md"));
        let markdown =
            notes::to_synced_markdown(&web).replace("\nmarshmemos_id: ", "\nmarshmemos_web_id: ");
        std::fs::write(&file, &markdown).unwrap();

        let ids = import_web_notes(&store, &folder);
        assert_eq!(ids.len(), 1);
        let note = store.get(ids[0]).unwrap().unwrap();
        assert_eq!(note.title, "Roof leak");
        assert_eq!(note.created_at, 1_796_111_702_000);
        assert_eq!(note.kind, NoteKind::Voice);
        assert_eq!(note.status, NoteStatus::Ready);
        assert_eq!(note.tags, vec!["unit-12"]);
        assert_eq!(
            note.body,
            "## Action items\n- [ ] Call the roofer on Tuesday"
        );
        assert_eq!(note.transcript, "Call the roofing company on Tuesday.");
        assert!(!file.exists(), "the web file gives way to the app's own");
        assert!(import_web_notes(&store, &folder).is_empty());

        // Saved from the browser again after an edit: the same note, updated.
        std::fs::write(
            &file,
            markdown.replace("# Roof leak", "# Roof leak, unit 12"),
        )
        .unwrap();
        assert_eq!(import_web_notes(&store, &folder), ids);
        assert_eq!(
            store.get(ids[0]).unwrap().unwrap().title,
            "Roof leak, unit 12"
        );
        assert_eq!(store.list(&Default::default()).unwrap().len(), 1);

        // The app's own files are not web notes.
        write_synced(&folder, &store.get(ids[0]).unwrap().unwrap()).unwrap();
        assert!(import_web_notes(&store, &folder).is_empty());
        let _ = std::fs::remove_dir_all(&data);
        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn inbox_waits_for_files_to_finish_syncing() {
        let inbox = temp("inbox");
        ensure_inbox(&inbox);
        std::fs::write(inbox.join("memo.m4a"), b"part").unwrap();
        std::fs::write(inbox.join(INBOX_MEETINGS).join("board.MP3"), b"whole").unwrap();
        std::fs::write(inbox.join("notes.txt"), b"not audio").unwrap();
        std::fs::write(inbox.join(".memo.m4a.icloud"), b"placeholder").unwrap();
        let mut sizes = Default::default();
        // First look: sizes recorded, nothing ready.
        assert!(inbox_ready_files(&inbox, &mut sizes).is_empty());
        // The memo is still growing.
        std::fs::write(inbox.join("memo.m4a"), b"partial then more").unwrap();
        let ready = inbox_ready_files(&inbox, &mut sizes);
        assert_eq!(ready.len(), 1);
        assert_eq!(ready[0].1, NoteKind::Meeting);
        let ready = inbox_ready_files(&inbox, &mut sizes);
        assert_eq!(ready.len(), 1);
        assert_eq!(ready[0].1, NoteKind::Voice);

        move_to_imported(&inbox, &ready[0].0);
        assert!(inbox.join(INBOX_IMPORTED).join("memo.m4a").exists());
        std::fs::write(inbox.join("memo.m4a"), b"again").unwrap();
        move_to_imported(&inbox, &inbox.join("memo.m4a"));
        assert_eq!(
            std::fs::read_dir(inbox.join(INBOX_IMPORTED))
                .unwrap()
                .count(),
            2
        );
        let _ = std::fs::remove_dir_all(&inbox);
    }

    #[test]
    fn groups_parts_for_merging() {
        let part = |n: usize| "w ".repeat(n).trim().to_string();
        let groups = group_by_words(
            vec![part(500), part(600), part(500), part(2000), part(100)],
            1_400,
        );
        let sizes: Vec<usize> = groups.iter().map(|g| g.len()).collect();
        assert_eq!(sizes, vec![2, 1, 1, 1]);
        assert!(group_by_words(Vec::new(), 10).is_empty());
    }
}
