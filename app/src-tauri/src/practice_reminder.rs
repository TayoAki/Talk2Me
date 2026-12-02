//! Practice's daily reminder on the desktop: a notification at the chosen
//! time, once a day, skipped once the day has practice. The plan is kept in
//! the app data folder, so the reminder shows from login (the app starts in
//! the menu bar) before the Practice screen is ever opened.

use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;

use chrono::{Local, Timelike};
use marshmemos_core::practice::streak::activity_day;
use serde::{Deserialize, Serialize};
use specta::Type;
use tauri::{AppHandle, Manager};
use tauri_plugin_notification::NotificationExt;

const FILE: &str = "practice_reminder.json";
/// A reminder missed because the app wasn't running shows up to this long
/// after its time, and not later.
const LATE_MINUTES: u32 = 180;
const CHECK_EVERY: Duration = Duration::from_secs(30);

/// What the Practice screens set: when to remind, and the last day with
/// practice (marshmemos-core day numbers, with the 3 a.m. grace).
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize, Type)]
pub struct ReminderPlan {
    /// "HH:MM" in local time, or none for no reminder.
    pub time: Option<String>,
    pub done_day: Option<i64>,
    pub title: String,
    pub body: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct Saved {
    #[serde(flatten)]
    plan: ReminderPlan,
    /// The day it last showed, so it shows once a day.
    shown_day: Option<i64>,
}

pub struct ReminderState(Mutex<Saved>);

fn path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join(FILE))
}

fn save(app: &AppHandle, saved: &Saved) {
    let Some(path) = path(app) else { return };
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    match serde_json::to_vec(saved) {
        Ok(bytes) => {
            if let Err(e) = std::fs::write(&path, bytes) {
                log::warn!("Practice reminder not saved: {e}");
            }
        }
        Err(e) => log::warn!("Practice reminder not saved: {e}"),
    }
}

/// Minutes after midnight of an "HH:MM" time.
fn minutes_of(time: &str) -> Option<u32> {
    let (h, m) = time.split_once(':')?;
    let (h, m): (u32, u32) = (h.trim().parse().ok()?, m.trim().parse().ok()?);
    (h < 24 && m < 60).then_some(h * 60 + m)
}

/// Whether the reminder is due now: past its time today by no more than
/// `LATE_MINUTES`, with no practice today and not shown yet today.
fn due(saved: &Saved, now_minutes: u32, today: i64) -> bool {
    let Some(at) = saved.plan.time.as_deref().and_then(minutes_of) else {
        return false;
    };
    now_minutes >= at
        && now_minutes - at <= LATE_MINUTES
        && saved.plan.done_day != Some(today)
        && saved.shown_day != Some(today)
}

/// Loads the saved plan and checks it every half minute.
pub fn start(app: &AppHandle) {
    let saved = path(app)
        .and_then(|p| std::fs::read(p).ok())
        .and_then(|b| serde_json::from_slice::<Saved>(&b).ok())
        .unwrap_or_default();
    app.manage(ReminderState(Mutex::new(saved)));
    let app = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(CHECK_EVERY);
        let now = Local::now();
        let today = activity_day(now.naive_local().and_utc().timestamp_millis());
        let state = app.state::<ReminderState>();
        let Ok(mut saved) = state.0.lock() else {
            return;
        };
        if !due(&saved, now.hour() * 60 + now.minute(), today) {
            continue;
        }
        saved.shown_day = Some(today);
        save(&app, &saved);
        let shown = app
            .notification()
            .builder()
            .title(&saved.plan.title)
            .body(&saved.plan.body)
            .show();
        if let Err(e) = shown {
            log::warn!("Practice reminder didn't show: {e}");
        }
    });
}

/// Sets the daily reminder. Called by the Practice screens whenever the
/// setting changes or practice is done.
#[tauri::command]
#[specta::specta]
pub fn practice_plan_reminder(app: AppHandle, plan: ReminderPlan) {
    let Some(state) = app.try_state::<ReminderState>() else {
        return;
    };
    let Ok(mut saved) = state.0.lock() else {
        return;
    };
    if saved.plan == plan {
        return;
    }
    saved.plan = plan;
    save(&app, &saved);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(time: &str, done_day: Option<i64>, shown_day: Option<i64>) -> Saved {
        Saved {
            plan: ReminderPlan {
                time: Some(time.into()),
                done_day,
                ..Default::default()
            },
            shown_day,
        }
    }

    #[test]
    fn reads_clock_times() {
        assert_eq!(minutes_of("19:30"), Some(1170));
        assert_eq!(minutes_of("07:05"), Some(425));
        assert_eq!(minutes_of("24:00"), None);
        assert_eq!(minutes_of("soon"), None);
    }

    #[test]
    fn shows_once_after_its_time_unless_practised() {
        let today = 20_000;
        assert!(!due(&at("19:00", None, None), 18 * 60 + 59, today));
        assert!(due(&at("19:00", None, None), 19 * 60, today));
        assert!(due(&at("19:00", Some(today - 1), None), 20 * 60, today));
        assert!(!due(&at("19:00", Some(today), None), 20 * 60, today));
        assert!(!due(&at("19:00", None, Some(today)), 20 * 60, today));
    }

    #[test]
    fn a_reminder_long_missed_waits_for_tomorrow() {
        assert!(due(&at("19:00", None, None), 22 * 60, 1));
        assert!(!due(&at("19:00", None, None), 22 * 60 + 1, 1));
    }

    #[test]
    fn no_time_means_no_reminder() {
        let saved = Saved::default();
        assert!(!due(&saved, 12 * 60, 1));
    }
}
