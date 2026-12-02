//! Which lessons are open. Lessons unlock in book order only, at most one new
//! lesson a day; a finished lesson stays open for re-runs, which unlock
//! nothing. A lesson with a mission is finished only once its One Thing note
//! is saved after the mission, so it holds the next lesson until then.

use super::Day;
use serde::{Deserialize, Serialize};

/// Where the user is with one lesson.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct Progress {
    /// The lesson's number in book order, from 1.
    pub lesson: u32,
    /// The day it first opened.
    pub opened_on: Option<Day>,
    /// The day it was finished (its One Thing note saved).
    pub done_on: Option<Day>,
}

/// What a lesson shows on the path.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum LessonState {
    /// Finished; open for re-runs.
    Done { on: Day },
    /// Open since that day.
    Open { since: Day },
    /// Opens now: the lesson before it is finished and no lesson has opened
    /// today. The app records today as its `opened_on`.
    OpensNow,
    /// The lesson before it is finished, but a lesson already opened today.
    OpensTomorrow,
    /// Waits for that lesson to be finished.
    Locked { after: u32 },
}

impl LessonState {
    /// Whether the lesson can be started (or re-run) today.
    pub fn is_available(&self) -> bool {
        matches!(
            self,
            LessonState::Done { .. } | LessonState::Open { .. } | LessonState::OpensNow
        )
    }
}

/// The state of lessons 1 to `count` on `today`.
pub fn lesson_states(count: u32, progress: &[Progress], today: Day) -> Vec<LessonState> {
    let of = |lesson: u32| progress.iter().find(|p| p.lesson == lesson);
    let opened_today = progress.iter().any(|p| p.opened_on == Some(today));
    (1..=count)
        .map(|lesson| {
            let mine = of(lesson);
            if let Some(on) = mine.and_then(|p| p.done_on) {
                return LessonState::Done { on };
            }
            if let Some(since) = mine.and_then(|p| p.opened_on) {
                return LessonState::Open { since };
            }
            let previous_done = lesson == 1 || of(lesson - 1).is_some_and(|p| p.done_on.is_some());
            if !previous_done {
                LessonState::Locked { after: lesson - 1 }
            } else if opened_today {
                LessonState::OpensTomorrow
            } else {
                LessonState::OpensNow
            }
        })
        .collect()
}

/// The lesson to do next: the first one that is open or opens now, if any.
pub fn next_lesson(states: &[LessonState]) -> Option<u32> {
    states
        .iter()
        .position(|s| matches!(s, LessonState::Open { .. } | LessonState::OpensNow))
        .map(|i| i as u32 + 1)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn done(lesson: u32, opened: Day, done: Day) -> Progress {
        Progress {
            lesson,
            opened_on: Some(opened),
            done_on: Some(done),
        }
    }

    #[test]
    fn the_first_lesson_opens_and_the_rest_wait_in_order() {
        let states = lesson_states(3, &[], 100);
        assert_eq!(
            states,
            [
                LessonState::OpensNow,
                LessonState::Locked { after: 1 },
                LessonState::Locked { after: 2 }
            ]
        );
        assert_eq!(next_lesson(&states), Some(1));
    }

    #[test]
    fn one_new_lesson_a_day() {
        // Lesson 1 opened and finished today: lesson 2 waits for tomorrow.
        let progress = [done(1, 100, 100)];
        let today = lesson_states(3, &progress, 100);
        assert_eq!(today[1], LessonState::OpensTomorrow);
        assert_eq!(next_lesson(&today), None);
        let tomorrow = lesson_states(3, &progress, 101);
        assert_eq!(tomorrow[1], LessonState::OpensNow);
        assert_eq!(tomorrow[2], LessonState::Locked { after: 2 });
    }

    #[test]
    fn an_open_lesson_stays_open_and_holds_the_next() {
        // Lesson 2 opened on day 101 and isn't finished (say, its mission
        // runs for a week): lesson 3 stays locked however many days pass.
        let progress = [
            done(1, 100, 100),
            Progress {
                lesson: 2,
                opened_on: Some(101),
                done_on: None,
            },
        ];
        let states = lesson_states(3, &progress, 108);
        assert_eq!(states[1], LessonState::Open { since: 101 });
        assert_eq!(states[2], LessonState::Locked { after: 2 });
        assert_eq!(next_lesson(&states), Some(2));
    }

    #[test]
    fn re_running_a_finished_lesson_unlocks_nothing() {
        let progress = [done(1, 100, 100), done(2, 101, 101)];
        let states = lesson_states(3, &progress, 102);
        assert!(states[0].is_available() && states[1].is_available());
        assert_eq!(states[2], LessonState::OpensNow);
        assert!(!LessonState::Locked { after: 2 }.is_available());
    }

    #[test]
    fn the_last_lesson_finished_means_nothing_is_next() {
        let progress = [done(1, 100, 100), done(2, 101, 102)];
        assert_eq!(next_lesson(&lesson_states(2, &progress, 103)), None);
    }
}
