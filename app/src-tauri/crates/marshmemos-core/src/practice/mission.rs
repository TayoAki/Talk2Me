//! Real-world missions: a lesson that sends you to practise with people.
//!
//! - Daily: a check-in each day for N days.
//! - Count: N conversations, each with a named kind of person ("someone
//!   close", "a colleague", "someone you don't know well").
//! - Ladder: levels climbed in order; a level is passed after three
//!   check-ins rated easy (4 or 5 out of 5), or by choice after 7 days on it.
//!
//! A mission's lesson can be finished once enough of it is done: the daily
//! period is over with 4 of every 7 days done, the conversations are 4 of
//! every 7 done, or every ladder level is passed. A skip with a reflection
//! finishes it too. A daily mission that ends short can run 3 days more, once.

use super::Day;
use serde::{Deserialize, Serialize};

/// Extra days offered once when a daily mission ends short.
pub const EXTRA_DAYS: u32 = 3;
/// Easy check-ins that pass a ladder level.
pub const EASY_TO_PASS: usize = 3;
/// Ease at or above this counts as easy.
pub const EASY: u8 = 4;
/// Days on one ladder level after which it can be passed by choice.
pub const DAYS_TO_PASS_BY_CHOICE: Day = 7;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub enum MissionKind {
    Daily { days: u32 },
    Count { slots: Vec<String> },
    Ladder { levels: Vec<String> },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct Mission {
    pub kind: MissionKind,
    pub started_on: Day,
    /// Days added after it ended short (0 or [`EXTRA_DAYS`]).
    #[serde(default)]
    pub extra_days: u32,
    /// Finished early with a reflection.
    #[serde(default)]
    pub skipped: bool,
    /// Ladder levels passed by choice, by level number from 1.
    #[serde(default)]
    pub passed_by_choice: Vec<u32>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct CheckIn {
    pub day: Day,
    pub did_it: bool,
    /// Which conversation, for a count mission.
    #[serde(default)]
    pub slot: Option<String>,
    /// Which level, for a ladder mission (from 1).
    #[serde(default)]
    pub level: Option<u32>,
    /// How easy it felt, 1 to 5.
    #[serde(default)]
    pub ease: Option<u8>,
    #[serde(default)]
    pub reflection: String,
    /// The listening trap noticed, if the mission asks.
    #[serde(default)]
    pub trap: Option<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct MissionStatus {
    /// Day of the mission today, from 1.
    pub day_number: u32,
    /// Days, conversations or levels done.
    pub done: u32,
    /// Days, conversations or levels in all.
    pub total: u32,
    /// The minimum done for the lesson to be finished (before skipping).
    pub enough: u32,
    /// The lesson can be finished now (One Thing note).
    pub can_finish: bool,
    /// A daily mission ended short and can run [`EXTRA_DAYS`] more.
    pub can_extend: bool,
    /// Today has a check-in.
    pub checked_in_today: bool,
    /// The ladder level being worked on (from 1), past the last when all
    /// are passed.
    pub level: Option<u32>,
    /// The current ladder level can be passed by choice.
    pub can_pass_by_choice: bool,
    /// Count slots still to do.
    pub slots_left: Vec<String>,
    /// The trap picked most often, if any.
    pub top_trap: Option<String>,
}

/// 4 of every 7, rounded up.
fn enough_of(total: u32) -> u32 {
    (total * 4).div_ceil(7)
}

/// Where `mission` stands on `today`, given its check-ins.
pub fn status(mission: &Mission, check_ins: &[CheckIn], today: Day) -> MissionStatus {
    let mut s = MissionStatus {
        day_number: (today - mission.started_on + 1).max(1) as u32,
        checked_in_today: check_ins.iter().any(|c| c.day == today),
        top_trap: top_trap(check_ins),
        ..Default::default()
    };
    match &mission.kind {
        MissionKind::Daily { days } => {
            let mut done: Vec<Day> = check_ins
                .iter()
                .filter(|c| c.did_it)
                .map(|c| c.day)
                .collect();
            done.sort_unstable();
            done.dedup();
            s.done = done.len() as u32;
            s.total = *days;
            s.enough = enough_of(*days);
            let length = (*days + mission.extra_days) as Day;
            let over = today >= mission.started_on + length;
            s.can_finish = over && s.done >= s.enough;
            s.can_extend = over && s.done < s.enough && mission.extra_days == 0;
        }
        MissionKind::Count { slots } => {
            s.slots_left = slots
                .iter()
                .filter(|slot| {
                    !check_ins
                        .iter()
                        .any(|c| c.did_it && c.slot.as_deref() == Some(slot.as_str()))
                })
                .cloned()
                .collect();
            s.total = slots.len() as u32;
            s.done = s.total - s.slots_left.len() as u32;
            s.enough = enough_of(s.total);
            s.can_finish = s.done >= s.enough;
        }
        MissionKind::Ladder { levels } => {
            let mut level = 1u32;
            while level as usize <= levels.len() {
                let easy = check_ins
                    .iter()
                    .filter(|c| c.did_it && c.level == Some(level) && c.ease.unwrap_or(0) >= EASY)
                    .count();
                if easy >= EASY_TO_PASS || mission.passed_by_choice.contains(&level) {
                    level += 1;
                } else {
                    break;
                }
            }
            s.total = levels.len() as u32;
            s.done = level - 1;
            s.enough = s.total;
            s.level = Some(level);
            s.can_finish = s.done >= s.total;
            if !s.can_finish {
                // Days since this level was first tried, or since the
                // mission started for the first level.
                let since = check_ins
                    .iter()
                    .filter(|c| c.level == Some(level))
                    .map(|c| c.day)
                    .min()
                    .unwrap_or(mission.started_on);
                s.can_pass_by_choice = today - since >= DAYS_TO_PASS_BY_CHOICE;
            }
        }
    }
    s.can_finish |= mission.skipped;
    s
}

/// The trap picked most often; a tie goes to the one picked first.
pub fn top_trap(check_ins: &[CheckIn]) -> Option<String> {
    let mut counts: Vec<(&str, usize)> = Vec::new();
    for trap in check_ins.iter().filter_map(|c| c.trap.as_deref()) {
        match counts.iter_mut().find(|(t, _)| *t == trap) {
            Some((_, n)) => *n += 1,
            None => counts.push((trap, 1)),
        }
    }
    let max = counts.iter().map(|(_, n)| *n).max()?;
    counts
        .into_iter()
        .find(|(_, n)| *n == max)
        .map(|(t, _)| t.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn daily(days: u32) -> Mission {
        Mission {
            kind: MissionKind::Daily { days },
            started_on: 100,
            extra_days: 0,
            skipped: false,
            passed_by_choice: vec![],
        }
    }

    fn on(day: Day) -> CheckIn {
        CheckIn {
            day,
            did_it: true,
            ..Default::default()
        }
    }

    #[test]
    fn a_daily_mission_finishes_after_its_days_with_4_of_7_done() {
        let m = daily(7);
        let four: Vec<CheckIn> = [100, 101, 103, 105].map(on).to_vec();
        let during = status(&m, &four, 105);
        assert_eq!((during.day_number, during.done, during.enough), (6, 4, 4));
        assert!(!during.can_finish, "the week isn't over");
        let after = status(&m, &four, 107);
        assert!(after.can_finish && !after.can_extend);
    }

    #[test]
    fn a_short_daily_mission_can_run_3_days_more_once() {
        let m = daily(7);
        let three: Vec<CheckIn> = [100, 101, 103].map(on).to_vec();
        let ended = status(&m, &three, 107);
        assert!(!ended.can_finish && ended.can_extend);
        let extended = Mission {
            extra_days: EXTRA_DAYS,
            ..m.clone()
        };
        let mut more = three.clone();
        more.push(on(108));
        assert!(!status(&extended, &more, 109).can_finish);
        let done = status(&extended, &more, 110);
        assert!(done.can_finish && !done.can_extend);
        // Still short after the extra days: no second extension, only a skip.
        let short = status(&extended, &three, 110);
        assert!(!short.can_finish && !short.can_extend);
        let skipped = Mission {
            skipped: true,
            ..extended
        };
        assert!(status(&skipped, &three, 110).can_finish);
    }

    #[test]
    fn a_count_mission_lists_the_conversations_left() {
        let m = Mission {
            kind: MissionKind::Count {
                slots: vec!["close".into(), "colleague".into(), "stranger".into()],
            },
            ..daily(0)
        };
        let check_ins = [CheckIn {
            day: 101,
            did_it: true,
            slot: Some("colleague".into()),
            ..Default::default()
        }];
        let s = status(&m, &check_ins, 102);
        assert_eq!(s.slots_left, ["close", "stranger"]);
        assert_eq!((s.done, s.enough, s.can_finish), (1, 2, false));
    }

    #[test]
    fn a_ladder_level_passes_after_three_easy_check_ins() {
        let m = Mission {
            kind: MissionKind::Ladder {
                levels: vec!["greet".into(), "compliment".into(), "conversation".into()],
            },
            ..daily(0)
        };
        let at = |day, level, ease| CheckIn {
            day,
            did_it: true,
            level: Some(level),
            ease: Some(ease),
            ..Default::default()
        };
        let check_ins = [
            at(100, 1, 5),
            at(101, 1, 3),
            at(102, 1, 4),
            at(103, 1, 4),
            at(104, 2, 2),
        ];
        let s = status(&m, &check_ins, 104);
        assert_eq!((s.level, s.done, s.can_finish), (Some(2), 1, false));
        assert!(!s.can_pass_by_choice);
        // A week on level 2 lets it be passed by choice.
        assert!(status(&m, &check_ins, 111).can_pass_by_choice);
        let chosen = Mission {
            passed_by_choice: vec![2, 3],
            ..m
        };
        let s = status(&chosen, &check_ins, 111);
        assert_eq!((s.level, s.can_finish), (Some(4), true));
    }

    #[test]
    fn the_top_trap_is_the_one_picked_most_and_first_on_a_tie() {
        let trap = |day, t: &str| CheckIn {
            day,
            did_it: true,
            trap: Some(t.into()),
            ..Default::default()
        };
        assert_eq!(top_trap(&[]), None);
        let picks = [
            trap(1, "advising"),
            trap(2, "judging"),
            trap(3, "judging"),
            trap(4, "advising"),
        ];
        assert_eq!(top_trap(&picks).as_deref(), Some("advising"));
        let more = [picks.to_vec(), vec![trap(5, "judging")]].concat();
        assert_eq!(top_trap(&more).as_deref(), Some("judging"));
    }
}
