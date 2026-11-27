//! What kind of app the user is dictating into, and how text should look there.
//!
//! [`classify`] maps an [`ActiveContext`] to an [`AppCategory`]: the user's own
//! rules first, then a built-in table of well-known apps and web apps (web
//! apps are recognized from the browser's window title). Each category has a
//! default [`StylePreset`] the user can change.

use crate::context::ActiveContext;
use serde::{Deserialize, Serialize};

/// Kind of app, which decides formatting.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "snake_case")]
pub enum AppCategory {
    Email,
    WorkChat,
    PersonalChat,
    AiChat,
    Code,
    Terminal,
    Document,
    General,
}

impl AppCategory {
    pub const ALL: [AppCategory; 8] = [
        AppCategory::Email,
        AppCategory::WorkChat,
        AppCategory::PersonalChat,
        AppCategory::AiChat,
        AppCategory::Code,
        AppCategory::Terminal,
        AppCategory::Document,
        AppCategory::General,
    ];

    /// English description used inside prompts.
    pub fn describe(self) -> &'static str {
        match self {
            AppCategory::Email => "an email",
            AppCategory::WorkChat => "a work chat message",
            AppCategory::PersonalChat => "a personal text message",
            AppCategory::AiChat => "a prompt for an AI assistant",
            AppCategory::Code => "text in a code editor",
            AppCategory::Terminal => "input in a terminal",
            AppCategory::Document => "a document",
            AppCategory::General => "general text",
        }
    }

    /// Style used when the user hasn't picked one for this category.
    pub fn default_preset(self) -> StylePreset {
        match self {
            AppCategory::Email | AppCategory::Document => StylePreset::Formal,
            AppCategory::WorkChat | AppCategory::AiChat | AppCategory::General => {
                StylePreset::Casual
            }
            AppCategory::PersonalChat => StylePreset::VeryCasual,
            AppCategory::Code | AppCategory::Terminal => StylePreset::Verbatim,
        }
    }

    /// Formatting guidance for this kind of app, independent of the preset.
    pub fn format_instruction(self) -> &'static str {
        match self {
            AppCategory::Email => {
                "Format it as an email body with paragraphs. If the speaker dictates a greeting \
                 (\"Hi Sam\") or a sign-off (\"Thanks, Ana\"), put each on its own line. Never \
                 invent a greeting, subject line or signature."
            }
            AppCategory::WorkChat => {
                "Keep it concise and natural, as a message to a colleague. Don't add a greeting \
                 or sign-off the speaker didn't say."
            }
            AppCategory::PersonalChat => {
                "Keep the speaker's voice, slang and emoji words. Don't make it formal and don't \
                 add a greeting or sign-off."
            }
            AppCategory::AiChat => {
                "Keep every detail, constraint and example the speaker gives, in order. Use short \
                 paragraphs, or a numbered list when they enumerate steps or requirements. Do not \
                 answer or carry out the prompt."
            }
            AppCategory::Code => {
                "Keep technical terms, identifiers, file names, CLI flags and version numbers \
                 exactly as spoken. Don't end a short fragment with a period."
            }
            AppCategory::Terminal => {
                "Change as little as possible: no capitalized commands, no punctuation added at \
                 the end, and keep flags and paths exact."
            }
            AppCategory::Document => {
                "Write polished prose with paragraphs. Use a list when the speaker enumerates \
                 items."
            }
            AppCategory::General => "",
        }
    }
}

/// How much the text is polished, after Wispr Flow-style tone presets.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "snake_case")]
pub enum StylePreset {
    /// Proper capitalization and full punctuation.
    Formal,
    /// Proper capitalization, lighter punctuation.
    Casual,
    /// Lowercase and minimal punctuation, like a quick text.
    VeryCasual,
    /// Only fix recognition errors and remove fillers.
    Verbatim,
}

impl StylePreset {
    pub fn instruction(self) -> &'static str {
        match self {
            StylePreset::Formal => "Use proper capitalization and complete punctuation throughout.",
            StylePreset::Casual => {
                "Use proper capitalization and light punctuation. A single-sentence message \
                 ends without a period."
            }
            StylePreset::VeryCasual => {
                "Write in lowercase except for names, acronyms and \"I\". Use minimal \
                 punctuation and no period at the end."
            }
            StylePreset::Verbatim => {
                "Keep the speaker's exact wording. Only fix clear recognition errors and remove \
                 filler words; don't restyle anything."
            }
        }
    }

    /// Fixes the first letter of a model's output for presets that use
    /// sentence case: small models often leave it lowercase. A first word with
    /// capitals inside ("iPhone", "eBay") is left alone.
    pub fn finalize(self, text: &str) -> String {
        if !matches!(self, StylePreset::Formal | StylePreset::Casual) {
            return text.to_string();
        }
        let first_word: String = text.chars().take_while(|c| c.is_alphanumeric()).collect();
        let all_lower = !first_word.is_empty() && first_word.chars().all(|c| !c.is_uppercase());
        let starts_letter = first_word.chars().next().is_some_and(char::is_alphabetic);
        if !all_lower || !starts_letter {
            return text.to_string();
        }
        let mut chars = text.chars();
        let first = chars.next().map(|c| c.to_uppercase().collect::<String>());
        first.unwrap_or_default() + chars.as_str()
    }

    /// Applies the preset's capitalization and final-punctuation rules without
    /// a language model, so styles still take effect when AI cleanup is off
    /// or fails. Only touches the start and end of the text.
    pub fn apply_light(self, text: &str) -> String {
        let trimmed = text.trim();
        if trimmed.is_empty() {
            return String::new();
        }
        match self {
            StylePreset::Formal | StylePreset::Verbatim => trimmed.to_string(),
            StylePreset::Casual => drop_final_period_if_single_sentence(trimmed),
            StylePreset::VeryCasual => {
                let without_period = drop_final_period_if_single_sentence(trimmed);
                lowercase_first_word(&without_period)
            }
        }
    }
}

fn drop_final_period_if_single_sentence(text: &str) -> String {
    let body = text.strip_suffix('.').unwrap_or(text);
    let single_line = !body.contains('\n');
    let sentence_breaks = body
        .char_indices()
        .filter(|&(i, c)| {
            matches!(c, '.' | '!' | '?')
                && body[i + c.len_utf8()..].starts_with(char::is_whitespace)
                && !(c == '.' && ends_with_abbreviation(&body[..i]))
        })
        .count();
    if text.ends_with('.')
        && !text.ends_with("..")
        && !ends_with_abbreviation(body)
        && single_line
        && sentence_breaks == 0
    {
        body.to_string()
    } else {
        text.to_string()
    }
}

/// Whether the text before a period ends in an abbreviation ("e.g", "Dr",
/// "etc") rather than a sentence.
fn ends_with_abbreviation(before_period: &str) -> bool {
    let word: String = before_period
        .chars()
        .rev()
        .take_while(|c| c.is_alphabetic() || *c == '.')
        .collect::<String>()
        .chars()
        .rev()
        .collect();
    let last = word.rsplit('.').next().unwrap_or("").to_lowercase();
    // Single letters cover "e.g", "i.e", "U.S" and initials.
    last.chars().count() == 1
        || matches!(
            last.as_str(),
            "mr" | "mrs"
                | "ms"
                | "dr"
                | "st"
                | "vs"
                | "etc"
                | "inc"
                | "ltd"
                | "jr"
                | "sr"
                | "approx"
                | "no"
                | "fig"
                | "dept"
        )
}

/// Lowercases the first word unless it looks like a name or acronym
/// ("I", "NASA", "iPhone", "McDonald").
fn lowercase_first_word(text: &str) -> String {
    let first_word: String = text.chars().take_while(|c| c.is_alphabetic()).collect();
    if first_word.is_empty() || first_word == "I" || first_word.starts_with("I'") {
        return text.to_string();
    }
    let uppercase_count = first_word.chars().filter(|c| c.is_uppercase()).count();
    let starts_upper = first_word.chars().next().is_some_and(char::is_uppercase);
    if !starts_upper || uppercase_count > 1 {
        return text.to_string();
    }
    let mut chars = text.chars();
    let first = chars.next().map(|c| c.to_lowercase().collect::<String>());
    first.unwrap_or_default() + chars.as_str()
}

/// Greetings that open an email ("Hi Sam,").
const GREETINGS: &[&str] = &[
    "hi",
    "hello",
    "hey",
    "dear",
    "good morning",
    "good afternoon",
];
/// Sign-offs that close one ("Best, Ana").
const SIGN_OFFS: &[&str] = &[
    "best regards",
    "kind regards",
    "warm regards",
    "many thanks",
    "thanks again",
    "thank you",
    "regards",
    "best",
    "thanks",
    "cheers",
    "sincerely",
    "talk soon",
];

/// Whether `word` looks like a name: capitalized letters, apostrophes or hyphens.
fn is_name_word(word: &str) -> bool {
    let mut chars = word.chars();
    chars.next().is_some_and(char::is_uppercase)
        && chars.all(|c| c.is_alphabetic() || c == '\'' || c == '-')
}

/// Puts a dictated greeting and sign-off on their own lines, as an email
/// client would show them: "Hi Sam, thanks for... Best, Ana" becomes
/// "Hi Sam,\n\nThanks for...\n\nBest,\nAna". Text that already has line
/// breaks is left alone.
pub fn format_email_layout(text: &str) -> String {
    let text = text.trim();
    if text.contains('\n') || text.is_empty() {
        return text.to_string();
    }
    let mut body = text.to_string();
    let mut head = String::new();
    let mut tail = String::new();

    // Greeting: "<greeting> <Name...>," then the rest.
    let lower = body.to_lowercase();
    if let Some(greeting) = GREETINGS
        .iter()
        .find(|g| lower.starts_with(*g) && lower[g.len()..].starts_with([' ', ',']))
    {
        if let Some(comma) = body.find(',') {
            let name_part = body[greeting.len()..comma].trim();
            let names_ok = name_part.split_whitespace().count() <= 3
                && name_part.split_whitespace().all(is_name_word);
            if names_ok && comma + 1 < body.len() {
                head = body[..=comma].trim().to_string();
                let rest = body[comma + 1..].trim_start();
                let mut chars = rest.chars();
                body = match chars.next() {
                    Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
                    None => String::new(),
                };
            }
        }
    }

    // Sign-off: "... . <sign-off>, <Name>[.]" at the end.
    let trimmed = body.trim_end_matches('.').to_string();
    if let Some(comma) = trimmed.rfind(',') {
        let name = trimmed[comma + 1..].trim();
        let before = &trimmed[..comma];
        let names_ok = !name.is_empty()
            && name.split_whitespace().count() <= 3
            && name.split_whitespace().all(is_name_word);
        if names_ok {
            let before_lower = before.to_lowercase();
            if let Some(sign_off) = SIGN_OFFS.iter().find(|s| {
                before_lower.ends_with(*s)
                    && before[..before.len() - s.len()]
                        .trim_end()
                        .ends_with(['.', '!', '?'])
            }) {
                let start = before.len() - sign_off.len();
                tail = format!("{},\n{}", before[start..].trim(), name);
                body = before[..start].trim_end().to_string();
            }
        }
    }

    [head, body, tail]
        .into_iter()
        .filter(|part| !part.is_empty())
        .collect::<Vec<_>>()
        .join("\n\n")
}

/// A user rule mapping apps to a category. `pattern` is matched,
/// case-insensitively, against the app name, app id and window title.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct AppRule {
    pub pattern: String,
    pub category: AppCategory,
}

/// Where a classification came from, shown in the UI so users can see why an
/// app got a style.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "snake_case")]
pub enum ClassificationSource {
    UserRule,
    BuiltIn,
    Fallback,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Classification {
    pub category: AppCategory,
    pub source: ClassificationSource,
}

/// Web apps recognized in browser window titles. Checked before native apps
/// because a browser is only a frame around them.
const WEB_APPS: &[(&str, AppCategory)] = &[
    ("gmail", AppCategory::Email),
    ("outlook", AppCategory::Email),
    ("proton mail", AppCategory::Email),
    ("fastmail", AppCategory::Email),
    ("yahoo mail", AppCategory::Email),
    ("superhuman", AppCategory::Email),
    ("hey.com", AppCategory::Email),
    ("slack", AppCategory::WorkChat),
    ("microsoft teams", AppCategory::WorkChat),
    ("google chat", AppCategory::WorkChat),
    ("discord", AppCategory::PersonalChat),
    ("whatsapp", AppCategory::PersonalChat),
    ("messenger", AppCategory::PersonalChat),
    ("telegram", AppCategory::PersonalChat),
    ("instagram", AppCategory::PersonalChat),
    ("chatgpt", AppCategory::AiChat),
    ("claude", AppCategory::AiChat),
    ("gemini", AppCategory::AiChat),
    ("perplexity", AppCategory::AiChat),
    ("copilot", AppCategory::AiChat),
    ("deepseek", AppCategory::AiChat),
    ("mistral", AppCategory::AiChat),
    ("grok", AppCategory::AiChat),
    ("github", AppCategory::Code),
    ("gitlab", AppCategory::Code),
    ("stack overflow", AppCategory::Code),
    ("replit", AppCategory::Code),
    ("codesandbox", AppCategory::Code),
    ("google docs", AppCategory::Document),
    ("notion", AppCategory::Document),
    ("confluence", AppCategory::Document),
    ("dropbox paper", AppCategory::Document),
    ("coda", AppCategory::Document),
    ("word", AppCategory::Document),
    ("linear", AppCategory::WorkChat),
    ("jira", AppCategory::WorkChat),
    ("asana", AppCategory::WorkChat),
];

/// Native apps, matched against the app id and name.
const NATIVE_APPS: &[(&str, AppCategory)] = &[
    // Email
    ("com.apple.mail", AppCategory::Email),
    ("outlook", AppCategory::Email),
    ("olk", AppCategory::Email),
    ("thunderbird", AppCategory::Email),
    ("spark", AppCategory::Email),
    ("airmail", AppCategory::Email),
    ("mimestream", AppCategory::Email),
    ("superhuman", AppCategory::Email),
    ("evolution", AppCategory::Email),
    ("geary", AppCategory::Email),
    // Work chat
    ("slack", AppCategory::WorkChat),
    ("teams", AppCategory::WorkChat),
    ("mattermost", AppCategory::WorkChat),
    ("zoom", AppCategory::WorkChat),
    ("webex", AppCategory::WorkChat),
    ("linear", AppCategory::WorkChat),
    ("element", AppCategory::WorkChat),
    // Personal chat
    ("com.apple.mobilesms", AppCategory::PersonalChat),
    ("messages", AppCategory::PersonalChat),
    ("whatsapp", AppCategory::PersonalChat),
    ("telegram", AppCategory::PersonalChat),
    ("signal", AppCategory::PersonalChat),
    ("discord", AppCategory::PersonalChat),
    ("messenger", AppCategory::PersonalChat),
    ("wechat", AppCategory::PersonalChat),
    ("line", AppCategory::PersonalChat),
    ("viber", AppCategory::PersonalChat),
    // AI assistants
    ("chatgpt", AppCategory::AiChat),
    ("com.openai", AppCategory::AiChat),
    ("claude", AppCategory::AiChat),
    ("com.anthropic", AppCategory::AiChat),
    ("perplexity", AppCategory::AiChat),
    ("gemini", AppCategory::AiChat),
    // Terminals (before editors: "code" appears in some terminal ids)
    ("terminal", AppCategory::Terminal),
    ("iterm2", AppCategory::Terminal),
    ("iterm", AppCategory::Terminal),
    ("warp", AppCategory::Terminal),
    ("alacritty", AppCategory::Terminal),
    ("kitty", AppCategory::Terminal),
    ("wezterm", AppCategory::Terminal),
    ("ghostty", AppCategory::Terminal),
    ("konsole", AppCategory::Terminal),
    ("foot", AppCategory::Terminal),
    ("tilix", AppCategory::Terminal),
    ("hyper", AppCategory::Terminal),
    ("tabby", AppCategory::Terminal),
    ("powershell", AppCategory::Terminal),
    ("cmd.exe", AppCategory::Terminal),
    ("conhost", AppCategory::Terminal),
    ("windowsterminal", AppCategory::Terminal),
    // Code editors and IDEs
    ("com.microsoft.vscode", AppCategory::Code),
    ("visual studio code", AppCategory::Code),
    ("code.exe", AppCategory::Code),
    ("vscodium", AppCategory::Code),
    ("cursor", AppCategory::Code),
    ("windsurf", AppCategory::Code),
    ("zed", AppCategory::Code),
    ("xcode", AppCategory::Code),
    ("jetbrains", AppCategory::Code),
    ("intellij", AppCategory::Code),
    ("pycharm", AppCategory::Code),
    ("webstorm", AppCategory::Code),
    ("goland", AppCategory::Code),
    ("rustrover", AppCategory::Code),
    ("clion", AppCategory::Code),
    ("rider", AppCategory::Code),
    ("android studio", AppCategory::Code),
    ("sublime", AppCategory::Code),
    ("nova", AppCategory::Code),
    ("neovide", AppCategory::Code),
    ("emacs", AppCategory::Code),
    ("devenv", AppCategory::Code),
    // Linux VS Code reports its window class as just "Code".
    ("code", AppCategory::Code),
    // Documents and notes
    ("com.microsoft.word", AppCategory::Document),
    ("winword", AppCategory::Document),
    ("pages", AppCategory::Document),
    ("notion", AppCategory::Document),
    ("obsidian", AppCategory::Document),
    ("bear", AppCategory::Document),
    ("com.apple.notes", AppCategory::Document),
    ("onenote", AppCategory::Document),
    ("evernote", AppCategory::Document),
    ("craft", AppCategory::Document),
    ("typora", AppCategory::Document),
    ("ulysses", AppCategory::Document),
    ("libreoffice", AppCategory::Document),
    ("soffice", AppCategory::Document),
    ("logseq", AppCategory::Document),
    ("scrivener", AppCategory::Document),
];

const BROWSERS: &[&str] = &[
    "chrome",
    "chromium",
    "safari",
    "firefox",
    "msedge",
    "edge",
    "brave",
    "arc",
    "opera",
    "vivaldi",
    "orion",
    "zen",
    "librewolf",
    "dia",
];

fn contains_word(haystack: &str, needle: &str) -> bool {
    // Match at word boundaries so "line" doesn't match "outline" and "code"
    // doesn't match "vscode-like" ids by accident.
    let mut start = 0;
    while let Some(pos) = haystack[start..].find(needle) {
        let begin = start + pos;
        let end = begin + needle.len();
        let before_ok = begin == 0
            || !haystack[..begin]
                .chars()
                .next_back()
                .is_some_and(char::is_alphanumeric);
        let after_ok = end == haystack.len()
            || !haystack[end..]
                .chars()
                .next()
                .is_some_and(char::is_alphanumeric);
        if before_ok && after_ok {
            return true;
        }
        start = begin + needle.len().max(1);
        if start >= haystack.len() {
            break;
        }
    }
    false
}

fn is_browser(app: &str) -> bool {
    BROWSERS.iter().any(|b| contains_word(app, b))
}

/// The category for `context`: the first matching user rule, then the
/// built-in tables, else [`AppCategory::General`].
pub fn classify(context: Option<&ActiveContext>, rules: &[AppRule]) -> Classification {
    let Some(ctx) = context else {
        return Classification {
            category: AppCategory::General,
            source: ClassificationSource::Fallback,
        };
    };
    let app = format!("{} {}", ctx.app_name, ctx.app_id).to_lowercase();
    let title = ctx.window_title.to_lowercase();

    for rule in rules {
        let pattern = rule.pattern.trim().to_lowercase();
        if !pattern.is_empty() && (app.contains(&pattern) || title.contains(&pattern)) {
            return Classification {
                category: rule.category,
                source: ClassificationSource::UserRule,
            };
        }
    }

    if is_browser(&app) {
        for (needle, category) in WEB_APPS {
            if contains_word(&title, needle) {
                return Classification {
                    category: *category,
                    source: ClassificationSource::BuiltIn,
                };
            }
        }
        return Classification {
            category: AppCategory::General,
            source: ClassificationSource::Fallback,
        };
    }

    for (needle, category) in NATIVE_APPS {
        if contains_word(&app, needle) {
            return Classification {
                category: *category,
                source: ClassificationSource::BuiltIn,
            };
        }
    }

    // Terminal editors (vim, nano) inside a terminal show up in its title.
    Classification {
        category: AppCategory::General,
        source: ClassificationSource::Fallback,
    }
}

/// The resolved style for one dictation.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResolvedStyle {
    pub category: AppCategory,
    pub preset: StylePreset,
    /// The user's extra instruction for this category, if any.
    pub custom_instruction: Option<String>,
}

/// Per-category settings chosen by the user.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct CategoryStyle {
    pub category: AppCategory,
    pub preset: StylePreset,
    #[serde(default)]
    pub custom_instruction: String,
}

/// Default per-category settings, one entry per category.
pub fn default_category_styles() -> Vec<CategoryStyle> {
    AppCategory::ALL
        .iter()
        .map(|&category| CategoryStyle {
            category,
            preset: category.default_preset(),
            custom_instruction: String::new(),
        })
        .collect()
}

pub fn resolve(category: AppCategory, styles: &[CategoryStyle]) -> ResolvedStyle {
    let entry = styles.iter().find(|s| s.category == category);
    ResolvedStyle {
        category,
        preset: entry.map_or(category.default_preset(), |s| s.preset),
        custom_instruction: entry
            .map(|s| s.custom_instruction.trim().to_string())
            .filter(|s| !s.is_empty()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ctx(name: &str, id: &str, title: &str) -> ActiveContext {
        ActiveContext::new(name, id, title)
    }

    fn category(name: &str, id: &str, title: &str) -> AppCategory {
        classify(Some(&ctx(name, id, title)), &[]).category
    }

    #[test]
    fn recognizes_native_apps_on_each_platform() {
        assert_eq!(
            category("Slack", "com.tinyspeck.slackmacgap", "Acme"),
            AppCategory::WorkChat
        );
        assert_eq!(
            category("Mail", "com.apple.mail", "Inbox"),
            AppCategory::Email
        );
        assert_eq!(
            category("Outlook", "olk.exe", "Inbox - Outlook"),
            AppCategory::Email
        );
        assert_eq!(
            category("Messages", "com.apple.MobileSMS", ""),
            AppCategory::PersonalChat
        );
        assert_eq!(
            category("Cursor", "com.todesktop.230313mzl4w4u92", "main.rs"),
            AppCategory::Code
        );
        assert_eq!(
            category("Visual Studio Code", "code.exe", "lib.rs"),
            AppCategory::Code
        );
        assert_eq!(
            category("Code", "code", "lib.rs - Visual Studio Code"),
            AppCategory::Code
        );
        assert_eq!(
            category("iTerm2", "com.googlecode.iterm2", "zsh"),
            AppCategory::Terminal
        );
        assert_eq!(
            category("Windows Terminal", "windowsterminal.exe", "PowerShell"),
            AppCategory::Terminal
        );
        assert_eq!(category("kitty", "kitty", "~"), AppCategory::Terminal);
        assert_eq!(
            category("Obsidian", "md.obsidian", "Notes"),
            AppCategory::Document
        );
        assert_eq!(
            category("ChatGPT", "com.openai.chat", "ChatGPT"),
            AppCategory::AiChat
        );
    }

    #[test]
    fn recognizes_web_apps_from_browser_titles() {
        assert_eq!(
            category(
                "Google Chrome",
                "com.google.Chrome",
                "Inbox (3) - sam@example.com - Gmail"
            ),
            AppCategory::Email
        );
        assert_eq!(
            category(
                "Firefox",
                "firefox",
                "general | Acme - Slack — Mozilla Firefox"
            ),
            AppCategory::WorkChat
        );
        assert_eq!(
            category("Arc", "company.thebrowser.Browser", "Claude"),
            AppCategory::AiChat
        );
        assert_eq!(
            category(
                "Microsoft Edge",
                "msedge.exe",
                "Q3 plan - Google Docs - Microsoft Edge"
            ),
            AppCategory::Document
        );
        assert_eq!(
            category("Safari", "com.apple.Safari", "News"),
            AppCategory::General
        );
    }

    #[test]
    fn matches_whole_words_only() {
        // "line" (the LINE app) must not match "Outline".
        assert_eq!(
            category("Outline", "outline", "Notes"),
            AppCategory::General
        );
        assert!(contains_word("hello line app", "line"));
        assert!(!contains_word("airline", "line"));
    }

    #[test]
    fn user_rules_win() {
        let rules = vec![AppRule {
            pattern: "slack".into(),
            category: AppCategory::PersonalChat,
        }];
        let result = classify(Some(&ctx("Slack", "slack", "")), &rules);
        assert_eq!(result.category, AppCategory::PersonalChat);
        assert_eq!(result.source, ClassificationSource::UserRule);
    }

    #[test]
    fn no_context_is_general() {
        assert_eq!(classify(None, &[]).category, AppCategory::General);
    }

    #[test]
    fn resolves_user_presets_and_defaults() {
        let styles = vec![CategoryStyle {
            category: AppCategory::Email,
            preset: StylePreset::Casual,
            custom_instruction: "  Sign off with Best.  ".into(),
        }];
        let email = resolve(AppCategory::Email, &styles);
        assert_eq!(email.preset, StylePreset::Casual);
        assert_eq!(
            email.custom_instruction.as_deref(),
            Some("Sign off with Best.")
        );
        assert_eq!(
            resolve(AppCategory::Terminal, &styles).preset,
            StylePreset::Verbatim
        );
        assert_eq!(default_category_styles().len(), AppCategory::ALL.len());
    }

    #[test]
    fn email_layout_separates_greeting_and_sign_off() {
        assert_eq!(
            format_email_layout(
                "Hi Sam, thanks for sending the contract over. I'll review it tonight. Best, Ana."
            ),
            "Hi Sam,\n\nThanks for sending the contract over. I'll review it tonight.\n\nBest,\nAna"
        );
        assert_eq!(
            format_email_layout("Dear Dr Lee, the results are in. Kind regards, Mary Jane Smith"),
            "Dear Dr Lee,\n\nThe results are in.\n\nKind regards,\nMary Jane Smith"
        );
        // A bare "Hi," still opens the email; lowercase words after it don't.
        assert_eq!(
            format_email_layout("Hi, I wanted to check in."),
            "Hi,\n\nI wanted to check in."
        );
        assert_eq!(
            format_email_layout("Hey there, quick question."),
            "Hey there, quick question."
        );
        // A sentence that ends with "thanks, everyone" isn't a sign-off without a name.
        assert_eq!(
            format_email_layout("Great work. Thanks, everyone."),
            "Great work. Thanks, everyone."
        );
        // Already laid out: unchanged.
        let laid_out = "Hi Sam,\n\nSee you.\n\nBest,\nAna";
        assert_eq!(format_email_layout(laid_out), laid_out);
    }

    #[test]
    fn finalize_fixes_sentence_case_only_where_wanted() {
        assert_eq!(
            StylePreset::Formal.finalize("the list is ready."),
            "The list is ready."
        );
        assert_eq!(StylePreset::Casual.finalize("sounds good"), "Sounds good");
        assert_eq!(
            StylePreset::Formal.finalize("iPhone sales rose."),
            "iPhone sales rose."
        );
        assert_eq!(StylePreset::Formal.finalize("3 items left"), "3 items left");
        assert_eq!(
            StylePreset::VeryCasual.finalize("sounds good"),
            "sounds good"
        );
        assert_eq!(StylePreset::Verbatim.finalize("git status"), "git status");
    }

    #[test]
    fn light_styles_touch_only_the_edges() {
        assert_eq!(
            StylePreset::Casual.apply_light("See you at 5."),
            "See you at 5"
        );
        assert_eq!(
            StylePreset::Casual.apply_light("Done. See you at 5."),
            "Done. See you at 5."
        );
        assert_eq!(StylePreset::Casual.apply_light("Wait..."), "Wait...");
        assert_eq!(
            StylePreset::Casual.apply_light("Use e.g. this."),
            "Use e.g. this"
        );
        assert_eq!(
            StylePreset::Casual.apply_light("Ask Dr. Lee."),
            "Ask Dr. Lee"
        );
        assert_eq!(
            StylePreset::Casual.apply_light("Bring pens, paper, etc."),
            "Bring pens, paper, etc."
        );
        assert_eq!(
            StylePreset::VeryCasual.apply_light("Sounds good."),
            "sounds good"
        );
        assert_eq!(
            StylePreset::VeryCasual.apply_light("I think so."),
            "I think so"
        );
        assert_eq!(
            StylePreset::VeryCasual.apply_light("NASA called."),
            "NASA called"
        );
        assert_eq!(StylePreset::Formal.apply_light("  Hello.  "), "Hello.");
        assert_eq!(StylePreset::Verbatim.apply_light(""), "");
    }
}
