//! Checks on a language model's cleanup before it's pasted.
//!
//! Small and large models alike sometimes answer a dictated question, wrap the
//! result in "Here's the cleaned text:", drop half the content, or pad it with
//! their own. [`tidy`] strips the harmless wrappers; [`check_cleanup`] rejects
//! the rest, and the caller then pastes the plain transcript instead.

use crate::text::words;
use std::collections::HashSet;

/// Why a cleanup was rejected.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Rejection {
    /// Nothing left after tidying.
    Empty,
    /// The model replied to the speaker instead of cleaning their text.
    Answered,
    /// Much longer than what was said: the model added content.
    TooLong,
    /// Much shorter than what was said: the model dropped content.
    TooShort,
    /// Too few of the speaker's words survived: the model rewrote it.
    Rewritten,
    /// A snippet placeholder went missing or was duplicated.
    LostPlaceholder,
}

impl Rejection {
    pub fn as_str(self) -> &'static str {
        match self {
            Rejection::Empty => "empty",
            Rejection::Answered => "answered",
            Rejection::TooLong => "too_long",
            Rejection::TooShort => "too_short",
            Rejection::Rewritten => "rewritten",
            Rejection::LostPlaceholder => "lost_placeholder",
        }
    }
}

/// Removes wrappers models add around an otherwise good result: a leading
/// `<think>` block, invisible characters, echoed `<transcript>` tags, a code
/// fence around everything, a "Cleaned text:" label, and quotes around the
/// whole reply that the speaker didn't dictate.
pub fn tidy(output: &str, raw: &str) -> String {
    let mut text = output.replace(['\u{200B}', '\u{200C}', '\u{200D}', '\u{FEFF}'], "");
    let mut s = text.trim();

    if let Some(rest) = s.strip_prefix("<think>") {
        if let Some(end) = rest.find("</think>") {
            s = rest[end + "</think>".len()..].trim();
        }
    }
    for (open, close) in [("<transcript>", "</transcript>"), ("<text>", "</text>")] {
        if let Some(inner) = s.strip_prefix(open).and_then(|r| r.strip_suffix(close)) {
            s = inner.trim();
        }
    }
    if s.starts_with("```") && s.ends_with("```") && s.len() >= 6 && !raw.contains("```") {
        let inner = &s[3..s.len() - 3];
        // Drop a language tag on the opening fence ("```text").
        let inner = match inner.find('\n') {
            Some(nl) if !inner[..nl].contains(' ') => &inner[nl + 1..],
            _ => inner,
        };
        s = inner.trim();
    }
    text = s.to_string();

    // "Cleaned text: ..." / "Here is the cleaned transcript:\n..."
    let lower = text.to_lowercase();
    for label in [
        "cleaned text:",
        "cleaned transcript:",
        "formatted text:",
        "corrected text:",
        "here is the cleaned text:",
        "here's the cleaned text:",
        "here is the cleaned transcript:",
        "here's the cleaned transcript:",
        "here is the formatted text:",
        "here's the formatted text:",
    ] {
        if lower.starts_with(label) {
            text = text[label.len()..].trim().to_string();
            break;
        }
    }

    let raw_trim = raw.trim();
    for (open, close) in [('"', '"'), ('“', '”'), ('\'', '\'')] {
        let quoted = text.starts_with(open) && text.ends_with(close) && text.chars().count() >= 2;
        let raw_quoted = raw_trim.starts_with(open) && raw_trim.ends_with(close);
        if quoted && !raw_quoted {
            let inner: String = {
                let mut chars = text.chars();
                chars.next();
                chars.next_back();
                chars.as_str().trim().to_string()
            };
            // Only unwrap one pair, and only if there's no other quote inside.
            if !inner.contains(open) && !inner.contains(close) {
                text = inner;
            }
            break;
        }
    }
    // Markdown hard breaks ("two spaces, newline") mean nothing in a text field.
    if text.contains('\n') {
        text = text
            .lines()
            .map(str::trim_end)
            .collect::<Vec<_>>()
            .join("\n");
    }
    text
}

/// Words that a cleanup is supposed to remove, so their loss proves nothing.
const FILLERS: &[&str] = &[
    "um",
    "umm",
    "uh",
    "uhh",
    "er",
    "erm",
    "ah",
    "hmm",
    "mm",
    "like",
    "you",
    "know",
    "basically",
    "actually",
    "literally",
    "so",
    "well",
    "okay",
    "ok",
    "right",
    "just",
    "really",
    "scratch",
    "that",
    "wait",
    "mean",
    "sorry",
];

/// Number words, which a cleanup turns into digits.
const NUMBER_WORDS: &[&str] = &[
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
    "twenty",
    "thirty",
    "forty",
    "fifty",
    "sixty",
    "seventy",
    "eighty",
    "ninety",
    "hundred",
    "thousand",
    "million",
    "billion",
    "percent",
    "dollars",
    "dollar",
    "euros",
    "pounds",
    "point",
    "first",
    "second",
    "third",
    "half",
    "quarter",
    "oh",
];

/// Spoken punctuation, which a cleanup turns into symbols.
const SPOKEN_PUNCTUATION: &[&str] = &[
    "comma",
    "period",
    "full",
    "stop",
    "question",
    "mark",
    "exclamation",
    "colon",
    "semicolon",
    "dash",
    "hyphen",
    "quote",
    "unquote",
    "open",
    "close",
    "paren",
    "parenthesis",
    "new",
    "line",
    "paragraph",
    "bullet",
    "point",
    "dot",
    "slash",
    "at",
    "hashtag",
    "ampersand",
];

/// Openings that mean the model is talking to the speaker.
const ANSWER_OPENINGS: &[&str] = &[
    "sure",
    "certainly",
    "of course",
    "absolutely",
    "here is",
    "here's",
    "here are",
    "i'm sorry",
    "i am sorry",
    "i can't",
    "i cannot",
    "i'm unable",
    "as an ai",
    "the transcript",
    "this transcript",
    "the text",
    "the cleaned",
    "it seems",
    "it looks like",
    "great question",
    "i'd be happy",
    "i would be happy",
];

fn starts_with_phrase(text: &str, phrase: &str) -> bool {
    let lower = text.trim_start().to_lowercase().replace('’', "'");
    lower.starts_with(phrase)
        && lower[phrase.len()..]
            .chars()
            .next()
            .is_none_or(|c| !c.is_alphanumeric())
}

/// Accepts `output` as a cleanup of `raw`, or says why not.
///
/// `placeholders` are snippet tokens that must each appear exactly once.
pub fn check_cleanup(raw: &str, output: &str, placeholders: &[String]) -> Result<(), Rejection> {
    if output.trim().is_empty() {
        return Err(Rejection::Empty);
    }

    for token in placeholders {
        if output.matches(token.as_str()).count() != 1 {
            return Err(Rejection::LostPlaceholder);
        }
    }

    for phrase in ANSWER_OPENINGS {
        if starts_with_phrase(output, phrase) && !starts_with_phrase(raw, phrase) {
            return Err(Rejection::Answered);
        }
    }

    let raw_words = words(raw);
    let out_words = words(output);
    if answered_a_question(&raw_words, &out_words, output) {
        return Err(Rejection::Answered);
    }
    let raw_count = raw_words.len();
    let out_count = out_words.len();

    // Lists and greetings add a few symbols but few words; allow generous slack.
    if raw_count >= 4 && out_count > raw_count * 2 + 12 {
        return Err(Rejection::TooLong);
    }
    if raw_count >= 8 && (out_count as f64) < raw_count as f64 * 0.35 {
        return Err(Rejection::TooShort);
    }

    let ignore: HashSet<&str> = FILLERS
        .iter()
        .chain(NUMBER_WORDS)
        .chain(SPOKEN_PUNCTUATION)
        .copied()
        .collect();
    let content: Vec<&str> = raw_words
        .iter()
        .map(|w| w.norm.as_str())
        .filter(|w| !ignore.contains(w) && (w.chars().count() >= 3 || is_cjk_word(w)))
        .collect();
    if content.len() >= 6 {
        let kept: HashSet<&str> = out_words.iter().map(|w| w.norm.as_str()).collect();
        let found = content
            .iter()
            .filter(|w| kept.contains(*w) || kept.iter().any(|k| similar(k, w)))
            .count();
        if (found as f64) / (content.len() as f64) < 0.5 {
            return Err(Rejection::Rewritten);
        }
    }
    Ok(())
}

/// Words that open a question in English.
const QUESTION_OPENERS: &[&str] = &[
    "what",
    "what's",
    "whats",
    "how",
    "how's",
    "why",
    "when",
    "where",
    "where's",
    "who",
    "who's",
    "whom",
    "whose",
    "which",
    "can",
    "could",
    "would",
    "should",
    "shall",
    "will",
    "is",
    "are",
    "am",
    "was",
    "were",
    "do",
    "does",
    "did",
    "have",
    "has",
    "may",
    "might",
    "isn't",
    "aren't",
    "don't",
    "doesn't",
    "didn't",
    "can't",
    "won't",
    "wouldn't",
    "shouldn't",
    "couldn't",
];

/// A dictation that opens like a question ("what's the best way to...")
/// must still read as one. An output that starts differently and has no
/// question mark is the model answering it.
fn answered_a_question(raw: &[crate::text::Word], out: &[crate::text::Word], output: &str) -> bool {
    let first_content = |ws: &[crate::text::Word]| {
        ws.iter()
            .map(|w| w.norm.as_str())
            .find(|w| !FILLERS.contains(w))
            .map(str::to_string)
    };
    let Some(raw_first) = first_content(raw) else {
        return false;
    };
    if !QUESTION_OPENERS.contains(&raw_first.as_str()) {
        return false;
    }
    let out_first = first_content(out).unwrap_or_default();
    let same_opening = out_first == raw_first
        || (raw_first.starts_with(&out_first) && !out_first.is_empty())
        || (out_first.starts_with(&raw_first));
    !same_opening && !output.contains('?')
}

fn is_cjk_word(w: &str) -> bool {
    w.chars()
        .next()
        .is_some_and(crate::text::is_unspaced_script)
}

/// Same word with a different ending or a corrected spelling: a shared prefix
/// of at least five characters ("organise"/"organize", "meeting"/"meetings").
fn similar(a: &str, b: &str) -> bool {
    let common = a.chars().zip(b.chars()).take_while(|(x, y)| x == y).count();
    common >= 5 || (common >= 4 && a.chars().count().min(b.chars().count()) <= 5)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tidy_strips_wrappers() {
        assert_eq!(tidy("<think>hmm</think>\nHello.", "hello"), "Hello.");
        assert_eq!(
            tidy("```\nHello there.\n```", "hello there"),
            "Hello there."
        );
        assert_eq!(tidy("```text\nHello.\n```", "hello"), "Hello.");
        assert_eq!(tidy("Cleaned text: Hello.", "hello"), "Hello.");
        assert_eq!(tidy("Here's the cleaned text:\nHello.", "hello"), "Hello.");
        assert_eq!(tidy("\"Hello.\"", "hello"), "Hello.");
        assert_eq!(tidy("<transcript>Hi.</transcript>", "hi"), "Hi.");
        assert_eq!(tidy("\u{200B}Hi.\u{FEFF}", "hi"), "Hi.");
        assert_eq!(
            tidy("Hi Sam,  \nThanks.  \nBest,  \nAna", "hi"),
            "Hi Sam,\nThanks.\nBest,\nAna"
        );
    }

    #[test]
    fn tidy_keeps_dictated_quotes_and_fences() {
        assert_eq!(
            tidy("\"Hi,\" she said.", "quote hi she said"),
            "\"Hi,\" she said."
        );
        assert_eq!(tidy("\"Ship it\"", "\"ship it\""), "\"Ship it\"");
        assert_eq!(tidy("```rust```", "```rust```"), "```rust```");
    }

    #[test]
    fn accepts_a_normal_cleanup() {
        let raw = "um so I think we should uh move the meeting to tuesday at three thirty";
        let out = "I think we should move the meeting to Tuesday at 3:30.";
        assert_eq!(check_cleanup(raw, out, &[]), Ok(()));
    }

    #[test]
    fn accepts_self_corrections_and_lists() {
        let raw = "let's meet on tuesday no wait wednesday at the office near the station";
        let out = "Let's meet on Wednesday at the office near the station.";
        assert_eq!(check_cleanup(raw, out, &[]), Ok(()));

        let raw = "groceries milk eggs bread and coffee beans";
        let out = "Groceries:\n- Milk\n- Eggs\n- Bread\n- Coffee beans";
        assert_eq!(check_cleanup(raw, out, &[]), Ok(()));
    }

    #[test]
    fn rejects_answers() {
        let raw = "what is the capital of france";
        assert_eq!(
            check_cleanup(raw, "Sure! The capital of France is Paris.", &[]),
            Err(Rejection::Answered)
        );
        assert_eq!(
            check_cleanup(raw, "I'm sorry, but I can't help with that.", &[]),
            Err(Rejection::Answered)
        );
        // Dictating "sure ..." yourself is fine.
        assert_eq!(
            check_cleanup("sure that works", "Sure, that works.", &[]),
            Ok(())
        );
    }

    #[test]
    fn rejects_padding_truncation_and_rewrites() {
        let raw = "please send me the report by friday";
        let padded =
            "Please send me the report by Friday. I would also appreciate it if you could \
                      include the appendix, the summary tables, and a short note explaining the \
                      methodology you used for the forecast.";
        assert_eq!(check_cleanup(raw, padded, &[]), Err(Rejection::TooLong));

        let raw = "we need to finalize the budget review the hiring plan and book the venue for the offsite";
        assert_eq!(check_cleanup(raw, "Budget.", &[]), Err(Rejection::TooShort));
        assert_eq!(
            check_cleanup(
                raw,
                "Several organizational tasks remain outstanding for our upcoming gathering.",
                &[]
            ),
            Err(Rejection::Rewritten)
        );
        assert_eq!(check_cleanup(raw, "  ", &[]), Err(Rejection::Empty));
    }

    #[test]
    fn rejects_an_answer_to_a_dictated_question() {
        let raw = "what's the best way to reverse a linked list in rust";
        assert_eq!(
            check_cleanup(
                raw,
                "The best way to reverse a linked list in Rust is to use a recursive approach.",
                &[]
            ),
            Err(Rejection::Answered)
        );
        assert_eq!(
            check_cleanup(
                raw,
                "What's the best way to reverse a linked list in Rust?",
                &[]
            ),
            Ok(())
        );
        // Fillers before the question word don't hide it.
        assert_eq!(
            check_cleanup(
                "um so how do I reset my password",
                "To reset your password, open Settings.",
                &[]
            ),
            Err(Rejection::Answered)
        );
        // Statements that happen to start with "is" style words aren't questions
        // unless they open the dictation; and a reworded question with "?" is fine.
        assert_eq!(
            check_cleanup("can you call me", "Could you call me?", &[]),
            Ok(())
        );
        assert_eq!(
            check_cleanup(
                "i was thinking we could go",
                "I was thinking we could go.",
                &[]
            ),
            Ok(())
        );
    }

    #[test]
    fn checks_placeholders() {
        let tokens = vec!["⟦S1⟧".to_string()];
        assert_eq!(check_cleanup("here ⟦S1⟧", "Here: ⟦S1⟧", &tokens), Ok(()));
        assert_eq!(
            check_cleanup("here ⟦S1⟧", "Here.", &tokens),
            Err(Rejection::LostPlaceholder)
        );
        assert_eq!(
            check_cleanup("here ⟦S1⟧", "⟦S1⟧ ⟦S1⟧", &tokens),
            Err(Rejection::LostPlaceholder)
        );
    }

    #[test]
    fn spoken_numbers_and_punctuation_do_not_count_as_lost() {
        let raw =
            "the invoice total is twenty five thousand dollars comma due on march first period";
        let out = "The invoice total is $25,000, due on March 1.";
        assert_eq!(check_cleanup(raw, out, &[]), Ok(()));
    }

    #[test]
    fn works_for_chinese() {
        let raw = "嗯我们明天下午三点开会讨论预算";
        let out = "我们明天下午3点开会讨论预算。";
        assert_eq!(check_cleanup(raw, out, &[]), Ok(()));
    }
}
