//! Small text utilities shared by the guard, snippet and replacement code.

/// A word in a string, with its byte range in the original text.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Word {
    pub start: usize,
    pub end: usize,
    /// Lowercased word.
    pub norm: String,
}

/// True for characters written without spaces between words (CJK and kana),
/// which are treated as one word each.
pub(crate) fn is_unspaced_script(c: char) -> bool {
    matches!(c as u32,
        0x3040..=0x30FF   // Hiragana, Katakana
        | 0x3400..=0x4DBF // CJK Extension A
        | 0x4E00..=0x9FFF // CJK Unified Ideographs
        | 0xF900..=0xFAFF // CJK Compatibility Ideographs
        | 0xAC00..=0xD7AF // Hangul syllables
    )
}

fn is_word_char(c: char) -> bool {
    c.is_alphanumeric() || c == '\'' || c == '’'
}

/// Splits text into words. Letters, digits and apostrophes form words; CJK
/// characters are single-character words; everything else separates words.
pub(crate) fn words(text: &str) -> Vec<Word> {
    let mut out = Vec::new();
    let mut start: Option<usize> = None;
    for (i, c) in text.char_indices() {
        if is_unspaced_script(c) {
            if let Some(s) = start.take() {
                push_word(&mut out, text, s, i);
            }
            push_word(&mut out, text, i, i + c.len_utf8());
        } else if is_word_char(c) {
            if start.is_none() {
                start = Some(i);
            }
        } else if let Some(s) = start.take() {
            push_word(&mut out, text, s, i);
        }
    }
    if let Some(s) = start {
        push_word(&mut out, text, s, text.len());
    }
    out
}

fn push_word(out: &mut Vec<Word>, text: &str, start: usize, end: usize) {
    let raw = &text[start..end];
    let trimmed = raw.trim_matches(|c| c == '\'' || c == '’');
    if trimmed.is_empty() {
        return;
    }
    let offset = raw.find(trimmed).unwrap_or(0);
    let start = start + offset;
    let end = start + trimmed.len();
    out.push(Word {
        start,
        end,
        norm: trimmed.to_lowercase().replace('’', "'"),
    });
}

/// Lowercased words joined by single spaces, for phrase comparison.
pub(crate) fn normalize_phrase(text: &str) -> String {
    words(text)
        .into_iter()
        .map(|w| w.norm)
        .collect::<Vec<_>>()
        .join(" ")
}

/// Removes control characters and collapses whitespace, then cuts the text to
/// at most `max_chars` characters (adding an ellipsis when cut).
pub(crate) fn clean_line(text: &str, max_chars: usize) -> String {
    let mut collapsed = String::with_capacity(text.len());
    let mut last_space = true;
    for c in text.chars() {
        if c.is_control() || c.is_whitespace() {
            if !last_space {
                collapsed.push(' ');
                last_space = true;
            }
        } else {
            collapsed.push(c);
            last_space = false;
        }
    }
    let collapsed = collapsed.trim();
    if collapsed.chars().count() <= max_chars {
        return collapsed.to_string();
    }
    let mut cut: String = collapsed
        .chars()
        .take(max_chars.saturating_sub(1))
        .collect();
    cut = cut.trim_end().to_string();
    cut.push('…');
    cut
}

#[cfg(test)]
mod tests {
    use super::*;

    fn norms(text: &str) -> Vec<String> {
        words(text).into_iter().map(|w| w.norm).collect()
    }

    #[test]
    fn splits_on_punctuation_and_keeps_apostrophes() {
        assert_eq!(
            norms("Hi, it's me—Sam! (again)"),
            vec!["hi", "it's", "me", "sam", "again"]
        );
        assert_eq!(norms("don’t"), vec!["don't"]);
    }

    #[test]
    fn treats_cjk_characters_as_words() {
        assert_eq!(norms("我爱 Rust"), vec!["我", "爱", "rust"]);
    }

    #[test]
    fn word_offsets_point_into_the_original() {
        let text = "  'quoted' word";
        let ws = words(text);
        assert_eq!(&text[ws[0].start..ws[0].end], "quoted");
        assert_eq!(&text[ws[1].start..ws[1].end], "word");
    }

    #[test]
    fn normalizes_phrases() {
        assert_eq!(
            normalize_phrase("  My   E-mail, please. "),
            "my e mail please"
        );
    }

    #[test]
    fn cleans_and_truncates_lines() {
        assert_eq!(clean_line("a\n\tb\u{0007}  c", 10), "a b c");
        assert_eq!(clean_line("abcdefghijkl", 5), "abcd…");
    }
}
