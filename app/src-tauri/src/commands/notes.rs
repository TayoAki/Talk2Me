//! Commands for voice notes, meeting notes and their settings.

use crate::notes::{send_webhook, NoteRecordingState, NotesManager};
use crate::notes_store::{InboxFile, Note, NoteQuery};
use crate::settings::{get_settings, write_settings, NoteStyle};
use marshmemos_core::notes::{NoteKind, NoteTemplate, RewritePreset};
use marshmemos_core::organize::Filing;
use serde::{Deserialize, Serialize};
use specta::Type;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{AppHandle, State};

/// Most saved rewrites kept.
const MAX_STYLES: usize = 50;

type Notes<'a> = State<'a, Arc<NotesManager>>;

#[tauri::command]
#[specta::specta]
pub fn start_note_recording(notes: Notes, kind: NoteKind) -> Result<NoteRecordingState, String> {
    notes.start_recording(kind).map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub fn stop_note_recording(notes: Notes) -> Result<Note, String> {
    notes.stop_recording().map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub fn cancel_note_recording(notes: Notes) -> Result<(), String> {
    notes.cancel_recording().map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub fn get_note_recording(notes: Notes) -> Option<NoteRecordingState> {
    notes.recording_state()
}

#[tauri::command]
#[specta::specta]
pub fn list_notes(notes: Notes, query: NoteQuery) -> Result<Vec<Note>, String> {
    notes.list(&query).map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub fn get_note(notes: Notes, id: i64) -> Result<Option<Note>, String> {
    notes.store().get(id).map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub fn list_note_tags(notes: Notes) -> Result<Vec<String>, String> {
    notes.store().tags().map_err(|e| e.to_string())
}

/// Files a note where `filing` says, in the sync folder.
#[tauri::command]
#[specta::specta]
pub fn file_note(notes: Notes, id: i64, filing: Filing) -> Result<Note, String> {
    notes.file_note(id, &filing).map_err(|e| e.to_string())
}

/// Drops a note's filing suggestion.
#[tauri::command]
#[specta::specta]
pub fn dismiss_note_filing(notes: Notes, id: i64) -> Result<Note, String> {
    notes.dismiss_filing(id).map_err(|e| e.to_string())
}

/// Asks again where a note goes.
#[tauri::command]
#[specta::specta]
pub async fn suggest_note_filing(notes: Notes<'_>, id: i64) -> Result<Note, String> {
    let manager = Arc::clone(&notes);
    tauri::async_runtime::spawn_blocking(move || manager.suggest_filing(id))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}

/// The folders in the sync folder, for filing somewhere else.
#[tauri::command]
#[specta::specta]
pub fn list_filing_folders(notes: Notes) -> Vec<String> {
    notes.filing_folders()
}

/// Files dropped in the sync folder's inbox, each with a suggestion of where
/// it goes.
#[tauri::command]
#[specta::specta]
pub fn list_inbox_files(notes: Notes) -> Result<Vec<InboxFile>, String> {
    notes.inbox_files().map_err(|e| e.to_string())
}

/// Moves an inbox file where `filing` says. Returns where it went, from the
/// top of the sync folder.
#[tauri::command]
#[specta::specta]
pub fn file_inbox_file(notes: Notes, name: String, filing: Filing) -> Result<String, String> {
    notes
        .file_inbox_file(&name, &filing)
        .map_err(|e| e.to_string())
}

/// Leaves an inbox file where it is.
#[tauri::command]
#[specta::specta]
pub fn leave_inbox_file(notes: Notes, name: String) -> Result<(), String> {
    notes.leave_inbox_file(&name).map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub fn update_note(
    notes: Notes,
    id: i64,
    title: String,
    body: String,
    tags: Vec<String>,
) -> Result<Note, String> {
    let title: String = title.trim().chars().take(300).collect();
    notes
        .update(id, &title, &body, &tags)
        .map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub fn delete_note(notes: Notes, id: i64) -> Result<(), String> {
    notes.delete(id).map_err(|e| e.to_string())
}

/// Writes the note up again; `retranscribe` also transcribes the audio again.
#[tauri::command]
#[specta::specta]
pub fn retry_note(
    notes: Notes,
    id: i64,
    retranscribe: bool,
    template: Option<NoteTemplate>,
) -> Result<(), String> {
    notes
        .retry(id, retranscribe, template)
        .map_err(|e| e.to_string())
}

/// How new meetings are written up: notes, or board minutes.
#[tauri::command]
#[specta::specta]
pub fn change_meeting_template_setting(
    app: AppHandle,
    template: NoteTemplate,
) -> Result<(), String> {
    let mut settings = get_settings(&app);
    settings.meeting_template = template;
    write_settings(&app, settings);
    Ok(())
}

/// Rewrites the note with a preset or the user's own instruction and returns
/// the result without saving it.
#[tauri::command]
#[specta::specta]
pub async fn rewrite_note(
    notes: Notes<'_>,
    id: i64,
    preset: Option<RewritePreset>,
    instruction: Option<String>,
) -> Result<String, String> {
    let manager = Arc::clone(&notes);
    tauri::async_runtime::spawn_blocking(move || manager.rewrite(id, preset, instruction))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
#[specta::specta]
pub fn note_markdown(notes: Notes, id: i64) -> Result<String, String> {
    notes.markdown(id).map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub async fn send_note_to_webhook(app: AppHandle, notes: Notes<'_>, id: i64) -> Result<(), String> {
    let url = get_settings(&app).notes_webhook_url;
    if url.trim().is_empty() {
        return Err("add a webhook address in Notes settings first".into());
    }
    let note = notes
        .store()
        .get(id)
        .map_err(|e| e.to_string())?
        .ok_or("the note no longer exists")?;
    send_webhook(&url, &note).await
}

/// Turns an audio or video file into a note.
#[tauri::command]
#[specta::specta]
pub async fn import_note_file(
    notes: Notes<'_>,
    path: String,
    kind: NoteKind,
) -> Result<Note, String> {
    let manager = Arc::clone(&notes);
    tauri::async_runtime::spawn_blocking(move || manager.import_file(&PathBuf::from(path), kind))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}

#[tauri::command]
#[specta::specta]
pub fn change_meeting_system_audio_setting(app: AppHandle, enabled: bool) -> Result<(), String> {
    let mut settings = get_settings(&app);
    settings.meeting_system_audio = enabled;
    write_settings(&app, settings);
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub fn set_notes_webhook(app: AppHandle, url: String, auto_send: bool) -> Result<(), String> {
    let url = url.trim().to_string();
    if !url.is_empty() {
        let parsed =
            reqwest::Url::parse(&url).map_err(|_| "that isn't a valid web address".to_string())?;
        if !matches!(parsed.scheme(), "https" | "http") {
            return Err("the address must start with https://".into());
        }
    }
    let mut settings = get_settings(&app);
    settings.notes_webhook_auto = auto_send && !url.is_empty();
    settings.notes_webhook_url = url;
    write_settings(&app, settings);
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub async fn test_notes_webhook(app: AppHandle) -> Result<(), String> {
    let url = get_settings(&app).notes_webhook_url;
    if url.trim().is_empty() {
        return Err("add a webhook address first".into());
    }
    let sample = Note {
        id: 0,
        kind: NoteKind::Voice,
        template: NoteTemplate::Standard,
        created_at: chrono::Utc::now().timestamp_millis(),
        duration_ms: 5_000,
        title: "Marshmemos test note".into(),
        body: "This is a test from Marshmemos. Your webhook works.".into(),
        transcript: "This is a test from Marshmemos.".into(),
        tags: vec!["test".into()],
        status: crate::notes_store::NoteStatus::Ready,
        error: None,
        unverified_numbers: Vec::new(),
        audio: Vec::new(),
        place: None,
        filing: None,
    };
    send_webhook(&url, &sample).await
}

#[tauri::command]
#[specta::specta]
pub fn set_note_styles(app: AppHandle, styles: Vec<NoteStyle>) -> Result<(), String> {
    let styles: Vec<NoteStyle> = styles
        .into_iter()
        .filter(|s| !s.name.trim().is_empty() && !s.instruction.trim().is_empty())
        .take(MAX_STYLES)
        .map(|s| NoteStyle {
            id: s.id,
            name: s.name.trim().chars().take(60).collect(),
            instruction: s.instruction.trim().chars().take(1000).collect(),
        })
        .collect();
    let mut settings = get_settings(&app);
    settings.note_styles = styles;
    write_settings(&app, settings);
    Ok(())
}

/// Sets the folder notes are saved to as Markdown (empty turns it off) and
/// saves every finished note there. Returns how many were saved.
#[tauri::command]
#[specta::specta]
pub async fn set_notes_sync_folder(
    app: AppHandle,
    notes: Notes<'_>,
    folder: String,
) -> Result<u32, String> {
    let folder = folder.trim().to_string();
    if !folder.is_empty() && !PathBuf::from(&folder).is_dir() {
        return Err("that folder doesn't exist".into());
    }
    let mut settings = get_settings(&app);
    settings.notes_sync_folder = folder.clone();
    write_settings(&app, settings);
    if folder.is_empty() {
        return Ok(0);
    }
    let inbox = PathBuf::from(&folder).join(crate::notes::INBOX);
    let _ = std::fs::create_dir_all(inbox.join("Meetings"));
    let manager = Arc::clone(&notes);
    tauri::async_runtime::spawn_blocking(move || manager.sync_all())
        .await
        .map_err(|e| e.to_string())?
        .map(|n| n as u32)
        .map_err(|e| e.to_string())
}

/// Saves every finished note to the sync folder again.
#[tauri::command]
#[specta::specta]
pub async fn sync_notes_now(notes: Notes<'_>) -> Result<u32, String> {
    let manager = Arc::clone(&notes);
    tauri::async_runtime::spawn_blocking(move || manager.sync_all())
        .await
        .map_err(|e| e.to_string())?
        .map(|n| n as u32)
        .map_err(|e| e.to_string())
}

/// How to connect an AI assistant to the user's notes.
#[derive(Serialize, Deserialize, Type)]
pub struct McpSetup {
    pub command: String,
    pub args: Vec<String>,
    /// A ready-to-paste `mcpServers` entry for Claude Desktop, Cursor and
    /// other clients that use the same file format.
    pub config_json: String,
}

#[tauri::command]
#[specta::specta]
pub fn get_mcp_setup() -> Result<McpSetup, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    // An AppImage runs from a temporary mount; its stable path is $APPIMAGE.
    let command = std::env::var("APPIMAGE")
        .ok()
        .filter(|p| !p.is_empty())
        .unwrap_or_else(|| exe.display().to_string());
    let args = vec!["--mcp".to_string()];
    let config = serde_json::json!({
        "mcpServers": { "marshmemos": { "command": command, "args": args } }
    });
    Ok(McpSetup {
        command,
        args,
        config_json: serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?,
    })
}
