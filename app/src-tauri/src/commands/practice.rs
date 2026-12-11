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
    use base64::Engine as _;
    use tauri::Manager;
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
