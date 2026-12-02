//! Speaking pace from a clip, with no AI: the clip is trimmed to where the
//! speech starts and ends, the passage's known word count gives words per
//! minute, and a gear table (from the lesson's content) turns that into a
//! gear.

use serde::{Deserialize, Serialize};

/// One row of a lesson's gear table: the gear, and the fastest pace in it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct Gear {
    pub gear: u8,
    /// Words per minute up to which this gear applies.
    pub up_to_wpm: f32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct Pace {
    /// From the first speech to the last, in milliseconds.
    pub speaking_ms: u64,
    pub words_per_minute: f32,
    /// None when the lesson has no gear table, or the pace is past its last row.
    pub gear: Option<u8>,
}

/// The time from the first speech to the last, given where speech was
/// found as `[start, end]` milliseconds. Silence before and after is dropped.
pub fn speaking_ms(speech: &[(u64, u64)]) -> u64 {
    let start = speech.iter().map(|w| w.0).min();
    let end = speech.iter().map(|w| w.1).max();
    match (start, end) {
        (Some(s), Some(e)) if e > s => e - s,
        _ => 0,
    }
}

/// Words per minute for `words` said over `speaking_ms`.
pub fn words_per_minute(words: usize, speaking_ms: u64) -> f32 {
    if speaking_ms == 0 {
        return 0.0;
    }
    words as f32 * 60_000.0 / speaking_ms as f32
}

/// The gear for a pace: the first row whose limit it doesn't pass.
pub fn gear_for(wpm: f32, table: &[Gear]) -> Option<u8> {
    let mut rows: Vec<&Gear> = table.iter().collect();
    rows.sort_by(|a, b| a.up_to_wpm.total_cmp(&b.up_to_wpm));
    rows.into_iter()
        .find(|g| wpm <= g.up_to_wpm)
        .map(|g| g.gear)
}

/// Pace for a read of a passage with `words` words, given the speech found.
pub fn pace(words: usize, speech: &[(u64, u64)], table: &[Gear]) -> Pace {
    let speaking_ms = speaking_ms(speech);
    let words_per_minute = words_per_minute(words, speaking_ms);
    Pace {
        speaking_ms,
        words_per_minute,
        gear: (speaking_ms > 0)
            .then(|| gear_for(words_per_minute, table))
            .flatten(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Example numbers only: each lesson's real table comes with its content.
    fn table() -> Vec<Gear> {
        [(3, 180.0), (1, 110.0), (2, 150.0)]
            .map(|(gear, up_to_wpm)| Gear { gear, up_to_wpm })
            .to_vec()
    }

    #[test]
    fn trims_silence_before_and_after() {
        assert_eq!(speaking_ms(&[(1_500, 20_000), (21_000, 61_500)]), 60_000);
        assert_eq!(speaking_ms(&[]), 0);
    }

    #[test]
    fn words_per_minute_and_gear() {
        let p = pace(150, &[(1_000, 61_000)], &table());
        assert_eq!(p.words_per_minute, 150.0);
        assert_eq!(p.gear, Some(2));
        assert_eq!(gear_for(100.0, &table()), Some(1));
        assert_eq!(gear_for(181.0, &table()), None);
    }

    #[test]
    fn no_speech_means_no_gear() {
        let p = pace(150, &[], &table());
        assert_eq!((p.words_per_minute, p.gear), (0.0, None));
    }
}
