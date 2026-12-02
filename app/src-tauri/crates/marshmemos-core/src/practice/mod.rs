//! Practice: a video diary that coaches how you speak, carry yourself and
//! listen, one lesson at a time. These are the rules both the Mac app and the
//! iPhone app follow, so a lesson opens, a streak counts and a mission ends
//! the same way on each:
//!
//! - [`unlock`]: which lessons are open, in strict order, one new a day.
//! - [`streak`]: the daily streak, with freezes and a 3 a.m. grace.
//! - [`mission`]: real-world missions (daily, count and ladder) and when
//!   their lesson may be finished.
//! - [`pace`]: words per minute and the speaking "gear" of a clip.
//! - [`fillers`]: non-words and filler words in a timed transcript.
//!
//! Days are local calendar days counted from 1970-01-01 ([`Day`]): the app
//! decides what "today" is in the user's time zone and passes it in.

pub mod fillers;
pub mod mission;
pub mod pace;
pub mod streak;
pub mod unlock;

/// A local calendar day, counted from 1970-01-01 (day 0).
pub type Day = i64;

const MS_PER_DAY: i64 = 86_400_000;

/// The local day that `local_ms` (milliseconds since the epoch, already
/// shifted to local time) falls on.
pub fn day_of(local_ms: i64) -> Day {
    local_ms.div_euclid(MS_PER_DAY)
}
