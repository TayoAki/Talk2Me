//! Find-and-replace rules applied to every dictation as the last step, for
//! fixes the user always wants ("gonna" → "going to", a name the model keeps
//! misspelling, "dot com" → ".com").

use crate::text::words;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct Replacement {
    pub from: String,
    pub to: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
}

fn default_true() -> bool {
    true
}

/// Applies each enabled rule in order. Matching is case-insensitive and on
/// whole words, ignoring punctuation between the words of a multi-word rule.
/// When the matched text starts with a capital and the replacement starts
/// lowercase, the replacement's first letter is capitalized to keep sentence
/// case.
pub fn apply(text: &str, rules: &[Replacement]) -> String {
    let mut out = text.to_string();
    for rule in rules.iter().filter(|r| r.enabled) {
        let pattern: Vec<String> = words(&rule.from).into_iter().map(|w| w.norm).collect();
        if pattern.is_empty() {
            continue;
        }
        out = apply_one(&out, &pattern, &rule.to);
    }
    out
}

fn apply_one(text: &str, pattern: &[String], to: &str) -> String {
    let ws = words(text);
    let mut result = String::with_capacity(text.len());
    let mut cursor = 0;
    let mut i = 0;
    while i + pattern.len() <= ws.len() {
        let matches = ws[i..i + pattern.len()]
            .iter()
            .zip(pattern)
            .all(|(w, p)| &w.norm == p);
        if !matches {
            i += 1;
            continue;
        }
        let start = ws[i].start;
        let end = ws[i + pattern.len() - 1].end;
        result.push_str(&text[cursor..start]);
        let original_capitalized = text[start..].chars().next().is_some_and(char::is_uppercase);
        let replacement_lower = to.chars().next().is_some_and(char::is_lowercase);
        if original_capitalized && replacement_lower {
            let mut chars = to.chars();
            if let Some(first) = chars.next() {
                result.extend(first.to_uppercase());
                result.push_str(chars.as_str());
            }
        } else {
            result.push_str(to);
        }
        cursor = end;
        i += pattern.len();
    }
    result.push_str(&text[cursor..]);
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rule(from: &str, to: &str) -> Replacement {
        Replacement {
            from: from.into(),
            to: to.into(),
            enabled: true,
        }
    }

    #[test]
    fn replaces_whole_words_case_insensitively() {
        let rules = vec![rule("gonna", "going to"), rule("acme corp", "ACME Corp.")];
        assert_eq!(
            apply(
                "Gonna call Acme Corp, we're gonna win. Gonnabe stays.",
                &rules
            ),
            "Going to call ACME Corp., we're going to win. Gonnabe stays."
        );
    }

    #[test]
    fn multi_word_rules_ignore_punctuation_between_words() {
        let rules = vec![rule("dot com", ".com")];
        assert_eq!(
            apply("Visit example dot, com today", &rules),
            "Visit example .com today"
        );
    }

    #[test]
    fn disabled_and_empty_rules_are_skipped() {
        let rules = vec![
            Replacement {
                from: "hello".into(),
                to: "bye".into(),
                enabled: false,
            },
            rule("  ", "x"),
        ];
        assert_eq!(apply("hello there", &rules), "hello there");
    }
}
