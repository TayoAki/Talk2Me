//! Snippets: spoken trigger phrases that expand to saved text.
//!
//! A dictation that is only a trigger ("my calendar link", optionally with
//! "insert" in front) is replaced by the expansion and skips the language
//! model. A trigger inside a longer dictation is swapped for a placeholder
//! token before the model sees it ([`protect`]) and the expansion goes back in
//! afterwards ([`restore`]), so the model can't reword a saved address or link.

use crate::text::{normalize_phrase, words};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct Snippet {
    pub id: String,
    /// What the user says, such as "my calendar link".
    pub trigger: String,
    /// What gets typed. May contain variables: {date}, {time}, {weekday},
    /// {clipboard}.
    pub expansion: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
}

fn default_true() -> bool {
    true
}

/// Values for expansion variables, supplied by the app.
#[derive(Debug, Clone, Default)]
pub struct Variables {
    pub date: String,
    pub time: String,
    pub weekday: String,
    pub clipboard: String,
}

/// Fills in `{date}`, `{time}`, `{weekday}` and `{clipboard}`. Unknown braces
/// are left alone.
pub fn expand_variables(expansion: &str, vars: &Variables) -> String {
    expansion
        .replace("{date}", &vars.date)
        .replace("{time}", &vars.time)
        .replace("{weekday}", &vars.weekday)
        .replace("{clipboard}", &vars.clipboard)
}

/// Words a user may say before a trigger to make clear it's a snippet.
const LEAD_INS: &[&str] = &["insert", "paste", "type", "snippet", "add"];

fn trigger_words(trigger: &str) -> Vec<String> {
    words(trigger).into_iter().map(|w| w.norm).collect()
}

/// The snippet whose trigger is the whole dictation, if any.
pub fn whole_match<'a>(transcript: &str, snippets: &'a [Snippet]) -> Option<&'a Snippet> {
    let said = normalize_phrase(transcript);
    if said.is_empty() {
        return None;
    }
    let without_lead_in = LEAD_INS
        .iter()
        .find_map(|lead| said.strip_prefix(&format!("{lead} ")))
        .unwrap_or(&said);
    snippets.iter().filter(|s| s.enabled).find(|s| {
        let trigger = normalize_phrase(&s.trigger);
        !trigger.is_empty() && (trigger == said || trigger == without_lead_in)
    })
}

/// A transcript with inline triggers swapped for placeholder tokens.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Protected {
    pub text: String,
    /// `(token, snippet index)` for each replaced trigger, in order.
    pub tokens: Vec<(String, usize)>,
}

impl Protected {
    pub fn placeholder_tokens(&self) -> Vec<String> {
        self.tokens.iter().map(|(t, _)| t.clone()).collect()
    }
}

/// Placeholder for the n-th inline snippet. The brackets are rare in speech
/// and models copy them reliably.
fn token(n: usize) -> String {
    format!("⟦S{n}⟧")
}

/// Swaps each inline occurrence of a trigger for a placeholder.
///
/// Inline triggers need at least two words: a one-word trigger would fire on
/// ordinary speech, so one-word triggers only work as the whole dictation.
pub fn protect(transcript: &str, snippets: &[Snippet]) -> Protected {
    let ws = words(transcript);
    let norms: Vec<&str> = ws.iter().map(|w| w.norm.as_str()).collect();
    let mut candidates: Vec<(usize, Vec<String>)> = snippets
        .iter()
        .enumerate()
        .filter(|(_, s)| s.enabled)
        .map(|(i, s)| (i, trigger_words(&s.trigger)))
        .filter(|(_, t)| t.len() >= 2)
        .collect();
    // Longest trigger first, so "my work email" wins over "my work".
    candidates.sort_by_key(|(_, t)| std::cmp::Reverse(t.len()));

    let mut spans: Vec<(usize, usize, usize)> = Vec::new(); // (start word, end word, snippet)
    let mut i = 0;
    while i < norms.len() {
        let hit = candidates.iter().find(|(_, t)| {
            i + t.len() <= norms.len() && norms[i..i + t.len()].iter().zip(t).all(|(a, b)| a == b)
        });
        match hit {
            Some((snippet, t)) => {
                spans.push((i, i + t.len() - 1, *snippet));
                i += t.len();
            }
            None => i += 1,
        }
    }

    let mut text = String::with_capacity(transcript.len());
    let mut tokens = Vec::new();
    let mut cursor = 0;
    for (n, (first, last, snippet)) in spans.into_iter().enumerate() {
        let tok = token(n + 1);
        text.push_str(&transcript[cursor..ws[first].start]);
        text.push_str(&tok);
        cursor = ws[last].end;
        tokens.push((tok, snippet));
    }
    text.push_str(&transcript[cursor..]);
    Protected { text, tokens }
}

/// Rewrites placeholder look-alikes a model may produce ("[S1]", "{{S1}}",
/// "<S1>") back into the exact tokens in `protected`.
pub fn normalize_placeholders(text: &str, protected: &Protected) -> String {
    let mut out = text.to_string();
    for (n, (tok, _)) in protected.tokens.iter().enumerate() {
        let id = format!("S{}", n + 1);
        for (open, close) in [
            ("[[", "]]"),
            ("{{", "}}"),
            ("[", "]"),
            ("{", "}"),
            ("<", ">"),
            ("(", ")"),
            ("«", "»"),
            ("【", "】"),
        ] {
            let variant = format!("{open}{id}{close}");
            if !out.contains(tok.as_str()) && out.contains(&variant) {
                out = out.replacen(&variant, tok, 1);
            }
        }
    }
    out
}

/// Puts the (variable-expanded) snippets back in place of their tokens.
/// Returns `None` if a token is missing, so the caller can fall back.
pub fn restore(
    text: &str,
    protected: &Protected,
    snippets: &[Snippet],
    vars: &Variables,
) -> Option<String> {
    let mut out = text.to_string();
    for (tok, index) in &protected.tokens {
        if !out.contains(tok.as_str()) {
            return None;
        }
        let expansion = expand_variables(&snippets.get(*index)?.expansion, vars);
        out = out.replacen(tok.as_str(), &expansion, 1);
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snippet(id: &str, trigger: &str, expansion: &str) -> Snippet {
        Snippet {
            id: id.into(),
            trigger: trigger.into(),
            expansion: expansion.into(),
            enabled: true,
        }
    }

    fn library() -> Vec<Snippet> {
        vec![
            snippet("cal", "my calendar link", "https://cal.example.com/sam"),
            snippet("addr", "my address", "1 Main St, Springfield"),
            snippet("sig", "signature", "Best,\nSam"),
            snippet("work", "my work email", "sam@acme.example"),
        ]
    }

    #[test]
    fn whole_dictation_triggers() {
        let lib = library();
        assert_eq!(
            whole_match("My calendar link.", &lib).map(|s| s.id.as_str()),
            Some("cal")
        );
        assert_eq!(
            whole_match("insert my address", &lib).map(|s| s.id.as_str()),
            Some("addr")
        );
        assert_eq!(
            whole_match("Signature", &lib).map(|s| s.id.as_str()),
            Some("sig")
        );
        assert!(whole_match("my calendar link is broken", &lib).is_none());
        assert!(whole_match("", &lib).is_none());
    }

    #[test]
    fn disabled_snippets_do_nothing() {
        let mut lib = library();
        lib[0].enabled = false;
        assert!(whole_match("my calendar link", &lib).is_none());
        assert!(protect("book via my calendar link", &lib).tokens.is_empty());
    }

    #[test]
    fn inline_triggers_round_trip() {
        let lib = library();
        let protected = protect(
            "um you can book time with my calendar link or email my work email",
            &lib,
        );
        assert_eq!(
            protected.text,
            "um you can book time with ⟦S1⟧ or email ⟦S2⟧"
        );
        let cleaned = "You can book time with ⟦S1⟧ or email ⟦S2⟧.";
        let restored = restore(cleaned, &protected, &lib, &Variables::default()).unwrap();
        assert_eq!(
            restored,
            "You can book time with https://cal.example.com/sam or email sam@acme.example."
        );
    }

    #[test]
    fn one_word_triggers_are_not_inline() {
        let lib = library();
        assert!(protect("my signature is messy", &lib).tokens.is_empty());
    }

    #[test]
    fn rewritten_placeholders_are_recognized() {
        let lib = library();
        let protected = protect("book via my calendar link or my address", &lib);
        let model_output = "Book via [S1] or {{S2}}.";
        let fixed = normalize_placeholders(model_output, &protected);
        assert_eq!(fixed, "Book via ⟦S1⟧ or ⟦S2⟧.");
        // Ordinary brackets that aren't placeholders are untouched.
        assert_eq!(
            normalize_placeholders("See [S9] and (note)", &protected),
            "See [S9] and (note)"
        );
    }

    #[test]
    fn missing_tokens_fail_restore() {
        let lib = library();
        let protected = protect("send my address", &lib);
        assert!(restore("Send it.", &protected, &lib, &Variables::default()).is_none());
    }

    #[test]
    fn variables_expand() {
        let vars = Variables {
            date: "2026-11-27".into(),
            time: "09:30".into(),
            weekday: "Friday".into(),
            clipboard: "copied".into(),
        };
        assert_eq!(
            expand_variables("{weekday} {date} {time} {clipboard} {other}", &vars),
            "Friday 2026-11-27 09:30 copied {other}"
        );
    }
}
