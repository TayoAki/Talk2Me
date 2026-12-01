//! Marshmemos' processing of a finished dictation: snippets, app-aware styles,
//! AI cleanup with output guards, command mode, and replacement rules.
//!
//! The pure logic lives in `marshmemos-core`; this module feeds it settings, the
//! captured app context and the language model, and decides what to paste.

use crate::licensing;
use crate::local_ai;
use crate::notices::NoticeCode;
use crate::settings::{
    AppSettings, PostProcessApiFormat, APPLE_INTELLIGENCE_PROVIDER_ID, SMART_PROMPT_ID,
};
use log::{debug, info, warn};
use marshmemos_core::context::ActiveContext;
use marshmemos_core::prompt::{self, ChatPrompt, CleanupInput};
use marshmemos_core::{guard, replacements, snippets, style};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::AppHandle;
use tauri_plugin_clipboard_manager::ClipboardExt;

/// What a shortcut does with the speech it records.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DictationMode {
    /// Type what was said, with AI cleanup when `ai` is set.
    Dictate { ai: bool },
    /// Apply the spoken instruction to the selected text, or write what it
    /// asks for when nothing is selected.
    Command,
}

impl DictationMode {
    /// Whether this dictation calls the language model, which decides the
    /// overlay's "polishing" state and what history records.
    pub fn uses_ai(self) -> bool {
        match self {
            DictationMode::Dictate { ai } => ai,
            DictationMode::Command => true,
        }
    }
}

// --- App context, captured when a recording starts -------------------------

/// The context of the latest recording session, keyed by session number.
static SESSION_CONTEXT: Mutex<Option<(u64, Option<ActiveContext>)>> = Mutex::new(None);

/// Starts reading the frontmost app for `session` in the background. Called
/// when the shortcut is pressed, while the target app still has focus.
pub fn begin_context_capture(session: u64) {
    if let Ok(mut slot) = SESSION_CONTEXT.lock() {
        *slot = None;
    }
    std::thread::Builder::new()
        .name("context".into())
        .spawn(move || {
            let started = Instant::now();
            let context = marshmemos_core::context::capture();
            debug!(
                "Captured app context in {:?}: {:?}",
                started.elapsed(),
                context.as_ref().map(|c| (&c.app_name, &c.app_id))
            );
            if let Ok(mut slot) = SESSION_CONTEXT.lock() {
                *slot = Some((session, context));
            }
        })
        .map(|_| ())
        .unwrap_or_else(|e| warn!("Could not start the context capture: {e}"));
}

/// The context captured for `session`, waiting up to `wait` for the capture
/// to finish (a very short dictation can end before it does).
pub fn session_context(session: u64, wait: Duration) -> Option<ActiveContext> {
    let deadline = Instant::now() + wait;
    loop {
        if let Ok(slot) = SESSION_CONTEXT.lock() {
            if let Some((id, context)) = slot.as_ref() {
                if *id == session {
                    return context.clone();
                }
            }
        }
        if Instant::now() >= deadline {
            return None;
        }
        std::thread::sleep(Duration::from_millis(10));
    }
}

// --- Language model ---------------------------------------------------------

/// Field name of the structured output.
const TEXT_FIELD: &str = "text";

/// Whether AI cleanup has what it needs: a provider with a model.
pub fn ai_configured(settings: &AppSettings) -> bool {
    settings
        .active_post_process_provider()
        .is_some_and(|provider| {
            let model = settings
                .post_process_models
                .get(&provider.id)
                .map(|m| m.trim().to_string())
                .unwrap_or_default();
            if model.is_empty() {
                return false;
            }
            // Local AI also needs its model downloaded and the bundled server.
            if provider.id == local_ai::LOCAL_AI_PROVIDER_ID {
                return local_ai::model(&model).is_some_and(local_ai::is_downloaded)
                    && local_ai::server_binary().is_some();
            }
            true
        })
}

/// Deadline for one model request, retries included. The HTTP client only
/// bounds connecting, so an endpoint that accepts the request and never
/// answers would otherwise hold the dictation until a proxy gives up.
const COMPLETE_TIMEOUT: Duration = Duration::from_secs(60);

/// Sends `prompt` to the configured model and returns its reply text.
pub async fn complete(settings: &AppSettings, prompt: &ChatPrompt) -> Result<String, String> {
    complete_with_timeout(settings, prompt, COMPLETE_TIMEOUT).await
}

/// [`complete`] with a longer deadline, for work nobody is waiting on at the
/// cursor, such as writing up a meeting on a laptop's CPU.
pub async fn complete_with_timeout(
    settings: &AppSettings,
    prompt: &ChatPrompt,
    timeout: Duration,
) -> Result<String, String> {
    match tokio::time::timeout(timeout, complete_inner(settings, prompt)).await {
        Ok(result) => result,
        Err(_) => Err(format!("the model didn't answer within {timeout:?}")),
    }
}

async fn complete_inner(settings: &AppSettings, prompt: &ChatPrompt) -> Result<String, String> {
    let mut provider = settings
        .active_post_process_provider()
        .cloned()
        .ok_or("no AI provider is selected")?;
    let model = settings
        .post_process_models
        .get(&provider.id)
        .cloned()
        .unwrap_or_default();
    if model.trim().is_empty() {
        return Err(format!("provider '{}' has no model selected", provider.id));
    }
    let api_key = settings
        .post_process_api_keys
        .get(&provider.id)
        .cloned()
        .unwrap_or_default();
    let disable_reasoning = matches!(provider.id.as_str(), "custom" | "openrouter");

    if provider.id == local_ai::LOCAL_AI_PROVIDER_ID {
        provider.base_url = local_ai::ensure_running(&model).await?;
        let reply = crate::llm_client::send_chat_completion_with_schema(
            &provider,
            String::new(),
            &model,
            prompt.user.clone(),
            Some(prompt.system.clone()),
            None,
            false,
        )
        .await;
        local_ai::touch();
        return reply?.ok_or_else(|| "Local AI returned no content".to_string());
    }

    if provider.id == APPLE_INTELLIGENCE_PROVIDER_ID {
        #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
        {
            if !crate::apple_intelligence::check_apple_intelligence_availability() {
                return Err("Apple Intelligence is not available on this Mac".into());
            }
            let token_limit = model.trim().parse::<i32>().unwrap_or(0);
            return crate::apple_intelligence::process_text_with_system_prompt(
                &prompt.system,
                &prompt.user,
                token_limit,
            );
        }
        #[cfg(not(all(target_os = "macos", target_arch = "aarch64")))]
        return Err("Apple Intelligence is only available on Apple silicon Macs".into());
    }

    if provider.api_format == PostProcessApiFormat::Anthropic {
        let combined = format!("{}\n\n{}", prompt.system, prompt.user);
        return crate::llm_client::send_chat_completion(
            &provider,
            api_key,
            &model,
            combined,
            disable_reasoning,
        )
        .await?
        .ok_or_else(|| "the model returned no content".to_string());
    }

    if provider.supports_structured_output {
        let schema = serde_json::json!({
            "type": "object",
            "properties": {
                (TEXT_FIELD): { "type": "string", "description": "The resulting text" }
            },
            "required": [TEXT_FIELD],
            "additionalProperties": false
        });
        match crate::llm_client::send_chat_completion_with_schema(
            &provider,
            api_key.clone(),
            &model,
            prompt.user.clone(),
            Some(prompt.system.clone()),
            Some(schema),
            disable_reasoning,
        )
        .await
        {
            Ok(Some(content)) => {
                let json_part = guard::tidy(&content, "");
                return Ok(serde_json::from_str::<serde_json::Value>(&json_part)
                    .ok()
                    .and_then(|v| v.get(TEXT_FIELD)?.as_str().map(str::to_string))
                    .unwrap_or(content));
            }
            Ok(None) => return Err("the model returned no content".into()),
            Err(e) => warn!("Structured output failed ({e}); retrying as plain text"),
        }
    }

    crate::llm_client::send_chat_completion_with_schema(
        &provider,
        api_key,
        &model,
        prompt.user.clone(),
        Some(prompt.system.clone()),
        None,
        disable_reasoning,
    )
    .await?
    .ok_or_else(|| "the model returned no content".to_string())
}

// --- Processing -------------------------------------------------------------

/// Everything known about one dictation besides its transcript.
#[derive(Debug, Clone, Default)]
pub struct DictationInputs {
    pub context: Option<ActiveContext>,
    /// The selected text, for command mode.
    pub selection: Option<String>,
}

/// The result of processing a dictation.
#[derive(Debug, Clone, Default)]
pub struct SmartOutput {
    /// What to paste. Empty means paste nothing.
    pub text: String,
    /// The model's text, when it was used.
    pub ai_text: Option<String>,
    /// The prompt behind `ai_text`, for history.
    pub prompt_name: Option<String>,
    /// A notice to show after pasting (the paste still happens).
    pub notice: Option<NoticeCode>,
}

fn snippet_variables(app: &AppHandle, library: &[snippets::Snippet]) -> snippets::Variables {
    let uses_clipboard = library
        .iter()
        .any(|s| s.enabled && s.expansion.contains("{clipboard}"));
    let now = chrono::Local::now();
    snippets::Variables {
        date: now.format("%Y-%m-%d").to_string(),
        time: now.format("%H:%M").to_string(),
        weekday: now.format("%A").to_string(),
        // Only read the clipboard when a snippet uses it: on Wayland a read
        // starts a helper process.
        clipboard: if uses_clipboard {
            app.clipboard().read_text().unwrap_or_default()
        } else {
            String::new()
        },
    }
}

/// Processes a finished dictation into the text to paste.
pub async fn process(
    app: &AppHandle,
    settings: &AppSettings,
    transcript: &str,
    mode: DictationMode,
    inputs: &DictationInputs,
) -> SmartOutput {
    if transcript.trim().is_empty() {
        return SmartOutput::default();
    }
    match mode {
        DictationMode::Command => run_command(app, settings, transcript, inputs).await,
        DictationMode::Dictate { ai } => run_dictation(app, settings, transcript, ai, inputs).await,
    }
}

async fn run_dictation(
    app: &AppHandle,
    settings: &AppSettings,
    transcript: &str,
    wants_ai: bool,
    inputs: &DictationInputs,
) -> SmartOutput {
    let pro = licensing::pro_available(app);

    // A dictation that is only a snippet trigger becomes the snippet.
    if pro {
        if let Some(snippet) = snippets::whole_match(transcript, &settings.snippets) {
            info!("Dictation matched snippet '{}'", snippet.id);
            let text = snippets::expand_variables(
                &snippet.expansion,
                &snippet_variables(app, &settings.snippets),
            );
            return SmartOutput {
                text,
                ..Default::default()
            };
        }
    }

    let resolved_style = (pro && settings.smart_formatting_enabled).then(|| {
        let classification = style::classify(inputs.context.as_ref(), &settings.app_rules);
        debug!(
            "Formatting for {:?} ({:?})",
            classification.category, classification.source
        );
        style::resolve(classification.category, &settings.category_styles)
    });

    let protected = if pro {
        snippets::protect(transcript, &settings.snippets)
    } else {
        snippets::Protected {
            text: transcript.to_string(),
            tokens: Vec::new(),
        }
    };
    let placeholders = protected.placeholder_tokens();
    let vars = snippet_variables(app, &settings.snippets);
    let restore_plain = |text: &str| {
        snippets::restore(text, &protected, &settings.snippets, &vars)
            .unwrap_or_else(|| text.to_string())
    };

    let mut output = SmartOutput::default();
    let mut cleaned: Option<String> = None;

    if wants_ai && pro {
        if !ai_configured(settings) {
            debug!("AI cleanup is on but no provider/model is set up");
            output.notice = Some(NoticeCode::PostProcessFailed);
        } else {
            match ai_cleanup(
                settings,
                &protected,
                resolved_style.as_ref(),
                inputs,
                &placeholders,
            )
            .await
            {
                Ok((text, prompt_name)) => {
                    match snippets::restore(&text, &protected, &settings.snippets, &vars) {
                        Some(restored) => {
                            let restored = match &resolved_style {
                                Some(style) => style_text(style, &restored, true),
                                None => restored,
                            };
                            output.ai_text = Some(restored.clone());
                            output.prompt_name = Some(prompt_name);
                            cleaned = Some(restored);
                        }
                        None => {
                            warn!("AI cleanup lost a snippet placeholder; using the transcript");
                            output.notice = Some(NoticeCode::PostProcessFailed);
                        }
                    }
                }
                Err(reason) => {
                    warn!("AI cleanup not used: {reason}");
                    output.notice = Some(NoticeCode::PostProcessFailed);
                }
            }
        }
    }

    let text = match cleaned {
        Some(text) => text,
        None => {
            let plain = restore_plain(&protected.text);
            match &resolved_style {
                Some(style) => style_text(style, &plain, false),
                None => plain,
            }
        }
    };
    output.text = replacements::apply(&text, &settings.text_replacements);
    output
}

/// The deterministic part of a style: sentence case after AI cleanup (or the
/// light preset rules without it), and greeting/sign-off lines in emails.
fn style_text(style: &style::ResolvedStyle, text: &str, from_ai: bool) -> String {
    let text = if from_ai {
        style.preset.finalize(text)
    } else {
        style.preset.apply_light(text)
    };
    if style.category == style::AppCategory::Email && style.preset != style::StylePreset::Verbatim {
        style::format_email_layout(&text)
    } else {
        text
    }
}

/// Runs AI cleanup on `text` and checks the result. Returns the cleaned text
/// and the prompt's name, or why it wasn't usable.
async fn ai_cleanup(
    settings: &AppSettings,
    protected: &snippets::Protected,
    resolved_style: Option<&style::ResolvedStyle>,
    inputs: &DictationInputs,
    placeholders: &[String],
) -> Result<(String, String), String> {
    let text = protected.text.as_str();
    let selected = settings
        .post_process_selected_prompt_id
        .as_deref()
        .unwrap_or(SMART_PROMPT_ID);
    let selected_prompt = settings
        .post_process_prompts
        .iter()
        .find(|p| p.id == selected)
        .cloned();
    let is_smart = selected == SMART_PROMPT_ID || selected_prompt.is_none();
    let prompt_name = selected_prompt
        .as_ref()
        .map(|p| p.name.clone())
        .unwrap_or_else(|| "Smart cleanup".to_string());

    let context = inputs.context.as_ref().map(|c| {
        if settings.share_window_titles {
            c.clone()
        } else {
            c.without_title()
        }
    });

    let chat = if is_smart {
        let rules = selected_prompt.as_ref().map(|p| p.prompt.as_str());
        prompt::cleanup_prompt(&CleanupInput {
            transcript: text,
            rules,
            style: resolved_style,
            context: context.as_ref(),
            vocabulary: &settings.custom_words,
            placeholders,
        })
    } else {
        // A user prompt runs as written: the transcript goes where ${output}
        // is, or after the prompt when there's no placeholder.
        let template = selected_prompt.map(|p| p.prompt).unwrap_or_default();
        let user = if template.contains("${output}") {
            template.replace("${output}", text)
        } else {
            format!("{template}\n\n{text}")
        };
        ChatPrompt {
            system: String::new(),
            user,
        }
    };

    let started = Instant::now();
    let reply = complete(settings, &chat).await?;
    debug!("Model replied in {:?}", started.elapsed());
    let tidied = snippets::normalize_placeholders(&guard::tidy(&reply, text), protected);
    if is_smart {
        guard::check_cleanup(text, &tidied, placeholders)
            .map_err(|r| format!("the cleanup was rejected ({})", r.as_str()))?;
    } else if tidied.trim().is_empty() {
        return Err("the model returned nothing".into());
    }
    Ok((tidied, prompt_name))
}

async fn run_command(
    app: &AppHandle,
    settings: &AppSettings,
    instruction: &str,
    inputs: &DictationInputs,
) -> SmartOutput {
    if !licensing::pro_available(app) {
        return SmartOutput::default();
    }
    if !ai_configured(settings) {
        return SmartOutput {
            notice: Some(NoticeCode::CommandNeedsAi),
            ..Default::default()
        };
    }
    let context = inputs.context.as_ref().map(|c| {
        if settings.share_window_titles {
            c.clone()
        } else {
            c.without_title()
        }
    });
    let category = settings
        .smart_formatting_enabled
        .then(|| style::classify(context.as_ref(), &settings.app_rules).category);
    let chat = prompt::command_prompt(
        instruction,
        inputs.selection.as_deref(),
        context.as_ref(),
        category,
    );
    match complete(settings, &chat).await {
        Ok(reply) => {
            let text = guard::tidy(&reply, inputs.selection.as_deref().unwrap_or_default());
            if text.trim().is_empty() {
                return SmartOutput {
                    notice: Some(NoticeCode::CommandFailed),
                    ..Default::default()
                };
            }
            SmartOutput {
                text: replacements::apply(&text, &settings.text_replacements),
                ai_text: Some(text),
                prompt_name: Some("Command mode".to_string()),
                notice: None,
            }
        }
        Err(e) => {
            warn!("Command mode failed: {e}");
            SmartOutput {
                notice: Some(NoticeCode::CommandFailed),
                ..Default::default()
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::get_default_settings;

    #[test]
    fn ai_is_configured_only_with_a_model() {
        let mut settings = get_default_settings();
        assert!(!ai_configured(&settings));
        let provider = settings.post_process_provider_id.clone();
        settings
            .post_process_models
            .insert(provider, "gpt-test".to_string());
        assert!(ai_configured(&settings));
    }

    #[test]
    fn emails_get_greeting_and_sign_off_lines() {
        let email = style::resolve(style::AppCategory::Email, &[]);
        assert_eq!(
            style_text(&email, "hi sam, see you soon. best, ana", false),
            "hi sam, see you soon. best, ana",
            "lowercase names aren't treated as a layout"
        );
        assert_eq!(
            style_text(&email, "Hi Sam, see you soon. Best, Ana.", true),
            "Hi Sam,\n\nSee you soon.\n\nBest,\nAna"
        );
        let chat = style::resolve(style::AppCategory::WorkChat, &[]);
        assert_eq!(
            style_text(&chat, "Hi Sam, see you soon. Best, Ana.", true),
            "Hi Sam, see you soon. Best, Ana."
        );
    }

    #[test]
    fn command_mode_always_uses_ai() {
        assert!(DictationMode::Command.uses_ai());
        assert!(!DictationMode::Dictate { ai: false }.uses_ai());
        assert!(DictationMode::Dictate { ai: true }.uses_ai());
    }

    /// Answers one HTTP request with `body` and returns the server's URL.
    fn serve_once(body: &'static str) -> String {
        use std::io::{Read, Write};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut request = [0; 16384];
            let _ = stream.read(&mut request);
            let response = format!(
                "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            stream.write_all(response.as_bytes()).unwrap();
        });
        format!("http://{address}")
    }

    fn settings_for(base_url: &str, structured: bool) -> AppSettings {
        let mut settings = get_default_settings();
        settings.post_process_provider_id = "custom".to_string();
        let provider = settings.post_process_provider_mut("custom").unwrap();
        provider.base_url = base_url.to_string();
        provider.supports_structured_output = structured;
        settings
            .post_process_models
            .insert("custom".to_string(), "model".to_string());
        settings
    }

    fn prompt() -> ChatPrompt {
        ChatPrompt {
            system: "rules".into(),
            user: "<transcript>\nhi\n</transcript>".into(),
        }
    }

    #[test]
    fn complete_returns_the_reply() {
        let url = serve_once(r#"{"choices":[{"message":{"content":"Hi."}}]}"#);
        let reply = tauri::async_runtime::block_on(complete(&settings_for(&url, false), &prompt()));
        assert_eq!(reply.unwrap(), "Hi.");
    }

    #[test]
    fn complete_reads_structured_output() {
        let url = serve_once(r#"{"choices":[{"message":{"content":"{\"text\":\"Hi there.\"}"}}]}"#);
        let reply = tauri::async_runtime::block_on(complete(&settings_for(&url, true), &prompt()));
        assert_eq!(reply.unwrap(), "Hi there.");
    }

    #[test]
    fn complete_reports_an_empty_reply() {
        let url = serve_once(r#"{"choices":[]}"#);
        let reply = tauri::async_runtime::block_on(complete(&settings_for(&url, false), &prompt()));
        assert!(reply.is_err());
    }

    #[test]
    fn session_context_waits_only_for_its_session() {
        if let Ok(mut slot) = SESSION_CONTEXT.lock() {
            *slot = Some((7, Some(ActiveContext::new("Slack", "slack", ""))));
        }
        assert_eq!(
            session_context(7, Duration::ZERO).map(|c| c.app_name),
            Some("Slack".to_string())
        );
        assert!(session_context(8, Duration::from_millis(20)).is_none());
    }

    #[test]
    fn default_settings_select_the_smart_prompt() {
        let settings = get_default_settings();
        assert_eq!(
            settings.post_process_selected_prompt_id.as_deref(),
            Some(SMART_PROMPT_ID)
        );
        assert!(settings
            .post_process_prompts
            .iter()
            .any(|p| p.id == SMART_PROMPT_ID));
    }
}
