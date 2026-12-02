//! The daily streak. Any one qualifying action counts for a day (a lesson
//! step, a practice clip, a mission check-in or a Spark). Activity before
//! 3 a.m. counts for the day before. A 7-day run earns a freeze (two at most),
//! and a missed day uses one up automatically; with none left, the streak
//! starts again.

use super::{day_of, Day};
use serde::{Deserialize, Serialize};

/// Activity up to this hour counts for the day before.
pub const GRACE_HOURS: i64 = 3;
/// Days in a row that earn one freeze.
pub const DAYS_PER_FREEZE: u32 = 7;
/// Freezes held at most.
pub const MAX_FREEZES: u32 = 2;
/// Local hour after which a day with nothing logged is at risk.
pub const AT_RISK_HOUR: u32 = 20;

/// The day an action at `local_ms` counts for, with the 3 a.m. grace.
pub fn activity_day(local_ms: i64) -> Day {
    day_of(local_ms - GRACE_HOURS * 3_600_000)
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct Streak {
    /// Days in the current streak (active days; frozen days hold it).
    pub current: u32,
    /// The longest streak so far.
    pub longest: u32,
    /// Freezes held now.
    pub freezes: u32,
    /// Missed days a freeze covered, in the current streak.
    pub frozen_days: Vec<Day>,
    /// Whether today already counts.
    pub today_done: bool,
}

/// The streak on `today`, from the days with qualifying activity.
pub fn streak(active_days: &[Day], today: Day) -> Streak {
    let mut days: Vec<Day> = active_days
        .iter()
        .copied()
        .filter(|d| *d <= today)
        .collect();
    days.sort_unstable();
    days.dedup();
    let Some(&first) = days.first() else {
        return Streak::default();
    };
    let mut s = Streak::default();
    let mut toward_freeze = 0;
    let mut next = 0;
    for day in first..=today {
        let active = days.get(next) == Some(&day);
        if active {
            next += 1;
            s.current += 1;
            s.longest = s.longest.max(s.current);
            toward_freeze += 1;
            if toward_freeze == DAYS_PER_FREEZE {
                s.freezes = (s.freezes + 1).min(MAX_FREEZES);
                toward_freeze = 0;
            }
        } else if day == today {
            // Today isn't over: nothing is missed yet.
        } else if s.current > 0 && s.freezes > 0 {
            s.freezes -= 1;
            s.frozen_days.push(day);
        } else {
            s.current = 0;
            s.frozen_days.clear();
            toward_freeze = 0;
        }
    }
    s.today_done = days.last() == Some(&today);
    s
}

/// Whether to send the evening nudge: nothing logged yet and it's late.
pub fn at_risk(streak: &Streak, local_hour: u32) -> bool {
    !streak.today_done && local_hour >= AT_RISK_HOUR
}

/// Active days in the week (Monday to Sunday) that holds `today`, for the
/// optional weekly goal of 3, 5 or 7 days.
pub fn active_this_week(active_days: &[Day], today: Day) -> u32 {
    // 1970-01-01 was a Thursday, so Monday is day 4 of that week.
    let monday = today - (today + 3).rem_euclid(7);
    let mut days: Vec<Day> = active_days
        .iter()
        .copied()
        .filter(|d| (monday..=today).contains(d))
        .collect();
    days.sort_unstable();
    days.dedup();
    days.len() as u32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_days_in_a_row_and_waits_for_today() {
        let s = streak(&[10, 11, 12], 13);
        assert_eq!((s.current, s.today_done), (3, false));
        let s = streak(&[10, 11, 12, 13, 13], 13);
        assert_eq!((s.current, s.longest, s.today_done), (4, 4, true));
    }

    #[test]
    fn a_missed_day_with_no_freeze_starts_again() {
        let s = streak(&[10, 11, 13, 14], 14);
        assert_eq!((s.current, s.longest), (2, 2));
        assert!(s.frozen_days.is_empty());
    }

    #[test]
    fn seven_days_earn_a_freeze_that_covers_a_missed_day() {
        let mut days: Vec<Day> = (1..=7).collect();
        days.extend([9, 10]);
        let s = streak(&days, 10);
        assert_eq!(s.current, 9);
        assert_eq!(s.frozen_days, [8]);
        assert_eq!(s.freezes, 0);
    }

    #[test]
    fn at_most_two_freezes_and_three_missed_days_break_it() {
        let days: Vec<Day> = (1..=21).collect();
        assert_eq!(streak(&days, 21).freezes, 2);
        let mut gap = days.clone();
        gap.push(25);
        let s = streak(&gap, 25);
        assert_eq!(s.current, 1);
        assert_eq!(s.longest, 21);
    }

    #[test]
    fn activity_before_3am_counts_for_the_day_before() {
        let day_10 = 10 * 86_400_000;
        assert_eq!(activity_day(day_10 + 2 * 3_600_000 + 59 * 60_000), 9);
        assert_eq!(activity_day(day_10 + 3 * 3_600_000), 10);
        assert_eq!(activity_day(day_10 + 23 * 3_600_000), 10);
    }

    #[test]
    fn evening_nudge_only_when_nothing_is_logged() {
        let none = streak(&[9], 10);
        assert!(at_risk(&none, 20) && !at_risk(&none, 19));
        assert!(!at_risk(&streak(&[9, 10], 10), 21));
    }

    #[test]
    fn weekly_goal_counts_from_monday() {
        // Day 0 (1970-01-01) was a Thursday, so day 4 was a Monday.
        assert_eq!(active_this_week(&[3, 4, 5, 5, 8], 8), 3);
        assert_eq!(active_this_week(&[3, 4, 5, 8], 11), 0);
    }
}
