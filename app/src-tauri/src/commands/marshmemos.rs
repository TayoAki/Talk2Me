//! Commands for Marshmemos' settings: app-aware formatting, snippets and
//! replacement rules.

use crate::settings::{get_settings, write_settings, AppRule, CategoryStyle, Replacement, Snippet};
use marshmemos_core::context::ActiveContext;
use marshmemos_core::style::{self, AppCategory, ClassificationSource};
use serde::{Deserialize, Serialize};
use specta::Type;
use std::time::Duration;
use tauri::AppHandle;

/// Most rules, snippets or replacements kept, so a runaway import can't
/// bloat every prompt and settings write.
const MAX_ENTRIES: usize = 500;

#[tauri::command]
#[specta::specta]
pub fn change_smart_formatting_setting(app: AppHandle, enabled: bool) -> Result<(), String> {
    let mut settings = get_settings(&app);
    settings.smart_formatting_enabled = enabled;
    write_settings(&app, settings);
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub fn change_share_window_titles_setting(app: AppHandle, enabled: bool) -> Result<(), String> {
    let mut settings = get_settings(&app);
    settings.share_window_titles = enabled;
    write_settings(&app, settings);
    Ok(())
}

/// Saves one category's preset and instruction.
#[tauri::command]
#[specta::specta]
pub fn set_category_style(app: AppHandle, style: CategoryStyle) -> Result<(), String> {
    let mut settings = get_settings(&app);
    let instruction = style.custom_instruction.trim().chars().take(1000).collect();
    let style = CategoryStyle {
        custom_instruction: instruction,
        ..style
    };
    match settings
        .category_styles
        .iter_mut()
        .find(|s| s.category == style.category)
    {
        Some(existing) => *existing = style,
        None => settings.category_styles.push(style),
    }
    write_settings(&app, settings);
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub fn set_app_rules(app: AppHandle, rules: Vec<AppRule>) -> Result<(), String> {
    let mut settings = get_settings(&app);
    settings.app_rules = rules
        .into_iter()
        .filter(|r| !r.pattern.trim().is_empty())
        .take(MAX_ENTRIES)
        .collect();
    write_settings(&app, settings);
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub fn set_snippets(app: AppHandle, snippets: Vec<Snippet>) -> Result<(), String> {
    let mut settings = get_settings(&app);
    settings.snippets = snippets
        .into_iter()
        .filter(|s| !s.trigger.trim().is_empty())
        .take(MAX_ENTRIES)
        .collect();
    write_settings(&app, settings);
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub fn set_text_replacements(app: AppHandle, rules: Vec<Replacement>) -> Result<(), String> {
    let mut settings = get_settings(&app);
    settings.text_replacements = rules
        .into_iter()
        .filter(|r| !r.from.trim().is_empty())
        .take(MAX_ENTRIES)
        .collect();
    write_settings(&app, settings);
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct DetectedApp {
    pub context: ActiveContext,
    pub category: AppCategory,
    pub source: ClassificationSource,
}

/// Waits `delay_ms` (so the user can switch to another app), then reports the
/// frontmost app and the category Marshmemos gives it.
#[tauri::command]
#[specta::specta]
pub async fn detect_active_app(
    app: AppHandle,
    delay_ms: u32,
) -> Result<Option<DetectedApp>, String> {
    tokio::time::sleep(Duration::from_millis(u64::from(delay_ms.min(10_000)))).await;
    let context = tauri::async_runtime::spawn_blocking(marshmemos_core::context::capture)
        .await
        .map_err(|e| e.to_string())?;
    let settings = get_settings(&app);
    Ok(context.map(|context| {
        let classification = style::classify(Some(&context), &settings.app_rules);
        DetectedApp {
            context,
            category: classification.category,
            source: classification.source,
        }
    }))
}
