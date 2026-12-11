//! Non-words ("um", "uh") and filler words ("like", "you know") in a timed
//! transcript, for the pauses-and-fillers lesson's two passes. The lists come
//! from the lesson's content; matches are suggestions the user confirms,
//! since a word like "so" is only a filler in some sentences.

use serde::{Deserialize, Serialize};

/// Common English non-words, used when a lesson gives none.
pub const DEFAULT_NON_WORDS: &[&str] = &["um", "uh", "er", "erm", "ah", "hmm", "mm"];

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(
    feature = "specta",
    derive(specta::Type),
    specta(rename = "PracticeWord")
)]
pub struct Word {
    pub text: String,
    pub start_ms: u64,
    pub end_ms: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "snake_case")]
pub enum FillerKind {
    /// Pass 1: sounds that aren't words.
    NonWord,
    /// Pass 2: real words used as filler.
    Filler,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct FillerHit {
    pub kind: FillerKind,
    /// Index of the first word matched.
    pub word: usize,
    /// How many words it spans ("you know" is 2).
    pub words: usize,
    /// The list entry it matched.
    pub matched: String,
    pub start_ms: u64,
    pub end_ms: u64,
}

/// A word reduced for matching: lower case, letters only, and repeated
/// letters run together, so "Umm," and "um" match, as do "Hmmm" and "hmm".
fn reduce(word: &str) -> String {
    let mut out = String::new();
    for c in word
        .chars()
        .flat_map(char::to_lowercase)
        .filter(|c| c.is_alphabetic())
    {
        if !out.ends_with(c) {
            out.push(c);
        }
    }
    out
}

/// Every non-word and filler in `words`, in order. A longer filler wins over
/// a shorter one starting at the same word, and a word is matched once.
pub fn find_fillers(words: &[Word], non_words: &[String], fillers: &[String]) -> Vec<FillerHit> {
    let reduced: Vec<String> = words.iter().map(|w| reduce(&w.text)).collect();
    let mut entries: Vec<(FillerKind, &String, Vec<String>)> = non_words
        .iter()
        .map(|e| (FillerKind::NonWord, e))
        .chain(fillers.iter().map(|e| (FillerKind::Filler, e)))
        .map(|(kind, e)| {
            (
                kind,
                e,
                e.split_whitespace().map(reduce).collect::<Vec<_>>(),
            )
        })
        .filter(|(_, _, parts)| !parts.is_empty() && parts.iter().all(|p| !p.is_empty()))
        .collect();
    // Longest first, so "you know" is tried before "you".
    entries.sort_by_key(|(_, _, parts)| std::cmp::Reverse(parts.len()));
    let mut hits = Vec::new();
    let mut i = 0;
    while i < words.len() {
        let found = entries
            .iter()
            .find(|(_, _, parts)| reduced.get(i..i + parts.len()) == Some(parts.as_slice()));
        match found {
            Some((kind, entry, parts)) => {
                let n = parts.len();
                hits.push(FillerHit {
                    kind: *kind,
                    word: i,
                    words: n,
                    matched: (*entry).clone(),
                    start_ms: words[i].start_ms,
                    end_ms: words[i + n - 1].end_ms,
                });
                i += n;
            }
            None => i += 1,
        }
    }
    hits
}

/// How many of each kind.
pub fn counts(hits: &[FillerHit]) -> (usize, usize) {
    let non_words = hits
        .iter()
        .filter(|h| h.kind == FillerKind::NonWord)
        .count();
    (non_words, hits.len() - non_words)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn words(text: &str) -> Vec<Word> {
        text.split_whitespace()
            .enumerate()
            .map(|(i, w)| Word {
                text: w.into(),
                start_ms: i as u64 * 400,
                end_ms: i as u64 * 400 + 300,
            })
            .collect()
    }

    fn list(items: &[&str]) -> Vec<String> {
        items.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn finds_non_words_in_any_spelling() {
        let w = words("So, umm, I think UH we should... Hmmm. Uhm no");
        let non = list(DEFAULT_NON_WORDS);
        let hits = find_fillers(&w, &non, &[]);
        let matched: Vec<&str> = hits.iter().map(|h| h.matched.as_str()).collect();
        assert_eq!(matched, ["um", "uh", "hmm"]);
        assert_eq!(hits[0].word, 1);
        assert_eq!((hits[0].start_ms, hits[0].end_ms), (400, 700));
    }

    #[test]
    fn longer_fillers_win_and_words_count_once() {
        let w = words("You know, it was like, you know, basically fine. You did it");
        let hits = find_fillers(&w, &[], &list(&["you", "you know", "like", "basically"]));
        let matched: Vec<&str> = hits.iter().map(|h| h.matched.as_str()).collect();
        assert_eq!(
            matched,
            ["you know", "like", "you know", "basically", "you"]
        );
        assert_eq!((hits[0].words, hits[0].end_ms), (2, 700));
        assert_eq!(counts(&hits), (0, 5));
    }

    #[test]
    fn both_passes_together() {
        let w = words("Um so like I mean");
        let hits = find_fillers(&w, &list(&["um"]), &list(&["like", "I mean"]));
        assert_eq!(counts(&hits), (1, 2));
        assert_eq!(hits[0].kind, FillerKind::NonWord);
    }
}
