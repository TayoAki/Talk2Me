//! Practice's rules for the Mac app's Practice screens, straight from
//! marshmemos-core (the iPhone app runs the same rules as WebAssembly).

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
