//! Practice's rules for the Mac app's Practice screens, straight from
//! marshmemos-core (the iPhone app runs the same rules as WebAssembly).

use marshmemos_core::practice::fillers::{self, FillerHit, Word};
use marshmemos_core::practice::mission::{self, CheckIn, Mission, MissionStatus};
use marshmemos_core::practice::pace::{self, Gear, Pace};
use marshmemos_core::practice::streak::{self, Streak};
use marshmemos_core::practice::unlock::{self, LessonState, Progress};

/// Each lesson's state on the path, given the progress so far and today's
/// local day.
#[tauri::command]
#[specta::specta]
pub fn practice_lesson_states(count: u32, progress: Vec<Progress>, today: i64) -> Vec<LessonState> {
    unlock::lesson_states(count, &progress, today)
}

/// The streak from the days with qualifying activity.
#[tauri::command]
#[specta::specta]
pub fn practice_streak(active_days: Vec<i64>, today: i64) -> Streak {
    streak::streak(&active_days, today)
}

/// The day an action at `local_ms` (local wall-clock milliseconds) counts
/// for, with the 3 a.m. grace.
#[tauri::command]
#[specta::specta]
pub fn practice_activity_day(local_ms: i64) -> i64 {
    streak::activity_day(local_ms)
}

/// Where a mission stands today, given its check-ins.
#[tauri::command]
#[specta::specta]
pub fn practice_mission_status(
    mission: Mission,
    check_ins: Vec<CheckIn>,
    today: i64,
) -> MissionStatus {
    mission::status(&mission, &check_ins, today)
}

/// Pace of a read: the passage's word count, where speech was found
/// (`[start_ms, end_ms]`) and the lesson's gear table.
#[tauri::command]
#[specta::specta]
pub fn practice_pace(words: u32, speech: Vec<(u64, u64)>, table: Vec<Gear>) -> Pace {
    pace::pace(words as usize, &speech, &table)
}

/// A Practice clip's words with their times, ums and all, for lesson 6's
/// filler count. `pcm16` is the clip's sound as 16 kHz mono 16-bit samples,
/// base64-encoded. Loads the speech model first if it isn't loaded.
#[tauri::command]
#[specta::specta]
pub async fn practice_transcribe(
    app: tauri::AppHandle,
    pcm16: String,
) -> Result<Vec<crate::managers::transcription::SpokenWord>, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(pcm16.as_bytes())
        .map_err(|_| "bad_audio".to_string())?;
    let samples: Vec<f32> = bytes
        .chunks_exact(2)
        .map(|b| f32::from(i16::from_le_bytes([b[0], b[1]])) / 32768.0)
        .collect();
    let manager = app
        .try_state::<std::sync::Arc<crate::managers::transcription::TranscriptionManager>>()
        .ok_or_else(|| "no_engine".to_string())?
        .inner()
        .clone();
    tauri::async_runtime::spawn_blocking(move || {
        manager.initiate_model_load(false);
        manager.transcribe_words(samples)
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string())
}

/// Lesson 6's two passes over a transcript: the sounds that aren't words
/// (`non_words`, or English's um and uh when none are given), then the words
/// used as filler from `filler_words`.
#[tauri::command]
#[specta::specta]
pub fn practice_fillers(
    words: Vec<Word>,
    filler_words: Vec<String>,
    non_words: Option<Vec<String>>,
) -> Vec<FillerHit> {
    let non_words: Vec<String> = match non_words {
        Some(list) if !list.is_empty() => list,
        _ => fillers::DEFAULT_NON_WORDS
            .iter()
            .map(|s| s.to_string())
            .collect(),
    };
    fillers::find_fillers(&words, &non_words, &filler_words)
}

// --- Sync between devices -------------------------------------------------------

use base64::Engine as _;
use tauri::{AppHandle, Manager};

/// The folder inside the notes sync folder that Practice syncs through.
pub const PRACTICE_SYNC_DIR: &str = "Marshmemos Practice";

fn practice_sync_root(app: &AppHandle) -> Option<std::path::PathBuf> {
    let folder = std::path::PathBuf::from(
        crate::settings::get_settings(app)
            .notes_sync_folder
            .trim()
            .to_string(),
    );
    (!folder.as_os_str().is_empty() && folder.is_dir()).then(|| folder.join(PRACTICE_SYNC_DIR))
}

/// `path` ("devices/abc.json") inside `root`, refusing any way out of it.
fn inside(root: &std::path::Path, path: &str) -> Result<std::path::PathBuf, String> {
    let mut out = root.to_path_buf();
    for part in path.split('/').filter(|p| !p.is_empty()) {
        if part == "." || part == ".." || part.contains(['\\', ':', '\0']) {
            return Err(format!("not a path inside the sync folder: {path}"));
        }
        out.push(part);
    }
    Ok(out)
}

/// Where Practice syncs, for showing: the notes sync folder's Practice folder,
/// or none when no notes sync folder is set.
#[tauri::command]
#[specta::specta]
pub fn practice_sync_folder(app: AppHandle) -> Option<String> {
    let root = practice_sync_root(&app)?;
    let shown = root.display().to_string();
    Some(match app.path().home_dir() {
        Ok(home) => shown.replacen(&home.display().to_string(), "~", 1),
        Err(_) => shown,
    })
}

/// The names in a folder inside the Practice sync folder. Files iCloud hasn't
/// downloaded yet (hidden placeholders) aren't listed, so they're waited for.
#[tauri::command]
#[specta::specta]
pub fn practice_sync_list(app: AppHandle, dir: String) -> Result<Vec<String>, String> {
    let Some(root) = practice_sync_root(&app) else {
        return Ok(Vec::new());
    };
    let Ok(entries) = std::fs::read_dir(inside(&root, &dir)?) else {
        return Ok(Vec::new());
    };
    Ok(entries
        .flatten()
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .filter(|n| !n.starts_with('.'))
        .collect())
}

/// A file in the Practice sync folder, base64, or none when it isn't there.
#[tauri::command]
#[specta::specta]
pub fn practice_sync_read(app: AppHandle, path: String) -> Result<Option<String>, String> {
    let Some(root) = practice_sync_root(&app) else {
        return Ok(None);
    };
    match std::fs::read(inside(&root, &path)?) {
        Ok(bytes) => Ok(Some(
            base64::engine::general_purpose::STANDARD.encode(bytes),
        )),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Writes a file (base64) into the Practice sync folder, whole or not at all.
#[tauri::command]
#[specta::specta]
pub fn practice_sync_write(app: AppHandle, path: String, data: String) -> Result<(), String> {
    let root = practice_sync_root(&app).ok_or("No notes sync folder is set")?;
    let target = inside(&root, &path)?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data)
        .map_err(|e| e.to_string())?;
    let parent = target.parent().ok_or("not a file path")?;
    std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    let name = target
        .file_name()
        .ok_or("not a file path")?
        .to_string_lossy()
        .into_owned();
    let partial = parent.join(format!(".{name}.part"));
    std::fs::write(&partial, bytes).map_err(|e| e.to_string())?;
    std::fs::rename(&partial, &target).map_err(|e| e.to_string())
}

#[cfg(test)]
mod sync_tests {
    use super::inside;
    use std::path::Path;

    #[test]
    fn paths_stay_inside_the_sync_folder() {
        let root = Path::new("/sync/Marshmemos Practice");
        assert_eq!(
            inside(root, "devices/a.json").unwrap(),
            root.join("devices").join("a.json")
        );
        assert!(inside(root, "../notes.md").is_err());
        assert!(inside(root, "files/..").is_err());
        assert!(inside(root, "files/a\\b").is_err());
        assert_eq!(
            inside(root, "/files//x").unwrap(),
            root.join("files").join("x")
        );
    }
}
