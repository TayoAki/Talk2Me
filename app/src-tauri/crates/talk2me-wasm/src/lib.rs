//! Talk2Me's notes logic for Talk2Me Web: the same transcript building,
//! prompts, checks and sync-file format as the desktop app, so a note written
//! in a phone browser follows the same rules. Values cross the boundary as
//! JSON strings to keep the JavaScript side simple.

use serde::{Deserialize, Serialize};
use talk2me_core::notes::{
    self, NoteExport, NoteKind, NoteTemplate, RewritePreset, Segment, SpanOptions, Speaker,
    SpeechSpan, SAMPLE_RATE,
};
use talk2me_core::prompt::ChatPrompt;
use wasm_bindgen::prelude::*;

/// One transcribed stretch of a recording, as the browser's speech model
/// returns it.
#[derive(Debug, Deserialize)]
pub struct SegmentIn {
    /// "me" (microphone) or "others" (the meeting tab's audio).
    pub speaker: String,
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

#[derive(Serialize)]
struct PromptOut<'a> {
    system: &'a str,
    user: &'a str,
}

fn prompt_json(prompt: &ChatPrompt) -> String {
    serde_json::to_string(&PromptOut {
        system: &prompt.system,
        user: &prompt.user,
    })
    .unwrap_or_default()
}

fn kind(kind: &str) -> NoteKind {
    if kind == "meeting" {
        NoteKind::Meeting
    } else {
        NoteKind::Voice
    }
}

fn segments(json: &str) -> Result<Vec<Segment>, JsError> {
    let input: Vec<SegmentIn> = serde_json::from_str(json)?;
    Ok(input
        .into_iter()
        .map(|s| Segment {
            speaker: if s.speaker == "others" {
                Speaker::Others
            } else {
                Speaker::Me
            },
            start_ms: s.start_ms,
            end_ms: s.end_ms,
            text: s.text,
        })
        .filter(|s| !notes::is_phantom(&s.text, s.end_ms.saturating_sub(s.start_ms)))
        .collect())
}

/// Whisper in the browser costs a full 30-second pass per call, so speech
/// spans are transcribed together in windows up to this long...
const MAX_WINDOW_SECS: usize = 28;
/// ...joined across pauses up to this long. Longer silences are skipped, so
/// the model never sees them and can't invent words for them.
const MAX_PAUSE_SECS: usize = 3;

fn speech_windows_of(spans: &[SpeechSpan]) -> Vec<(usize, usize)> {
    let rate = SAMPLE_RATE as usize;
    let mut windows: Vec<(usize, usize)> = Vec::new();
    for span in spans {
        match windows.last_mut() {
            Some((start, end))
                if span.start.saturating_sub(*end) <= MAX_PAUSE_SECS * rate
                    && span.end - *start <= MAX_WINDOW_SECS * rate =>
            {
                *end = span.end
            }
            _ => windows.push((span.start, span.end)),
        }
    }
    windows
}

/// Where a 16 kHz mono track has speech, as windows for the speech model:
/// sample offsets [start, end, start, end, …].
#[wasm_bindgen(js_name = speechWindows)]
pub fn speech_windows(samples: &[f32]) -> Vec<u32> {
    let spans = notes::speech_spans(samples, SpanOptions::default());
    speech_windows_of(&spans)
        .into_iter()
        .flat_map(|(start, end)| [start as u32, end as u32])
        .collect()
}

/// A voice note's transcript: the speech model's segments joined into
/// paragraphs, with made-up phrases from silence dropped.
#[wasm_bindgen(js_name = voiceTranscript)]
pub fn voice_transcript(segments_json: &str) -> Result<String, JsError> {
    let mut segs = segments(segments_json)?;
    segs.sort_by_key(|s| s.start_ms);
    Ok(notes::join_voice_segments(&segs))
}

/// A meeting's transcript: "[mm:ss] You:" and "Others:" lines in time order,
/// without the microphone's echo of the call.
#[wasm_bindgen(js_name = meetingTranscript)]
pub fn meeting_transcript(segments_json: &str) -> Result<String, JsError> {
    let segs = segments(segments_json)?;
    Ok(notes::format_transcript(&notes::merge_segments(
        notes::drop_echo(segs),
    )))
}

/// The transcript in parts small enough for the model, as a JSON array.
#[wasm_bindgen(js_name = splitForModel)]
pub fn split_for_model(transcript: &str, max_words: usize) -> String {
    serde_json::to_string(&notes::split_for_model(transcript, max_words)).unwrap_or_default()
}

/// `{system, user}` for writing up one part of a transcript.
#[wasm_bindgen(js_name = notePrompt)]
pub fn note_prompt(
    note_kind: &str,
    template: &str,
    part: &str,
    index: usize,
    total: usize,
) -> String {
    prompt_json(&notes::note_prompt(
        kind(note_kind),
        NoteTemplate::parse(template),
        part,
        Some((index, total)),
    ))
}

/// `{system, user}` for merging the parts' notes.
#[wasm_bindgen(js_name = combinePrompt)]
pub fn combine_prompt(
    note_kind: &str,
    template: &str,
    parts_json: &str,
) -> Result<String, JsError> {
    let parts: Vec<String> = serde_json::from_str(parts_json)?;
    Ok(prompt_json(&notes::combine_prompt(
        kind(note_kind),
        NoteTemplate::parse(template),
        &parts,
    )))
}

#[derive(Serialize)]
struct WrittenNote {
    title: String,
    body: String,
    unverified_numbers: Vec<String>,
}

/// Reads the model's reply and runs the same checks as the desktop app:
/// roles instead of labels in board minutes, and every number (and vote
/// count) the transcript doesn't back. Returns `{title, body,
/// unverified_numbers}`.
#[wasm_bindgen(js_name = finishNote)]
pub fn finish_note(reply: &str, template: &str, transcript: &str) -> String {
    let parsed = notes::parse_note(reply, transcript);
    let (body, unverified) = notes::finalize_note(
        NoteTemplate::parse(template),
        &parsed.title,
        &parsed.body,
        transcript,
    );
    serde_json::to_string(&WrittenNote {
        title: parsed.title,
        body,
        unverified_numbers: unverified,
    })
    .unwrap_or_default()
}

/// A title from the first words, for a note written without AI.
#[wasm_bindgen(js_name = fallbackTitle)]
pub fn fallback_title(transcript: &str) -> String {
    notes::fallback_title(transcript)
}

/// `{system, user}` for a rewrite: a preset name ("email", "shorter"...) or
/// the user's own instruction.
#[wasm_bindgen(js_name = rewritePrompt)]
pub fn rewrite_prompt(preset_or_instruction: &str, text: &str) -> String {
    let preset = serde_json::from_value::<RewritePreset>(serde_json::Value::String(
        preset_or_instruction.to_string(),
    ))
    .ok();
    let instruction = preset
        .map(|p| p.instruction().to_string())
        .unwrap_or_else(|| preset_or_instruction.to_string());
    prompt_json(&notes::rewrite_prompt(&instruction, text))
}

#[derive(Deserialize)]
struct NoteIn {
    id: i64,
    kind: String,
    title: String,
    created_at: i64,
    duration_secs: u64,
    #[serde(default)]
    tags: Vec<String>,
    #[serde(default)]
    notes: String,
    #[serde(default)]
    transcript: String,
}

fn export(json: &str) -> Result<NoteExport, JsError> {
    let n: NoteIn = serde_json::from_str(json)?;
    Ok(NoteExport {
        id: n.id,
        kind: kind(&n.kind),
        title: n.title,
        created_at: n.created_at,
        duration_secs: n.duration_secs,
        tags: n.tags,
        notes: n.notes,
        transcript: n.transcript,
    })
}

/// The note as Markdown with front matter, like the desktop app's sync files
/// but marked `talk2me_web_id`: web notes have their own numbering, so the
/// desktop app must never read one as an edit to its own note.
#[wasm_bindgen(js_name = syncedMarkdown)]
pub fn synced_markdown(note_json: &str) -> Result<String, JsError> {
    Ok(notes::to_synced_markdown(&export(note_json)?).replacen(
        "\ntalk2me_id: ",
        "\ntalk2me_web_id: ",
        1,
    ))
}

/// The file's name, such as "2026-12-01 Weekly sync (w12).md".
#[wasm_bindgen(js_name = syncFileName)]
pub fn sync_file_name(note_json: &str) -> Result<String, JsError> {
    let note = export(note_json)?;
    let name = notes::sync_file_name(&note);
    Ok(name.replacen(
        &format!(" ({}).md", note.id),
        &format!(" (w{}).md", note.id),
        1,
    ))
}

/// Cleans a tag the way the desktop app does, or "" for none.
#[wasm_bindgen(js_name = normalizeTag)]
pub fn normalize_tag(tag: &str) -> String {
    notes::normalize_tag(tag).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_speech_windows_and_skips_silence() {
        let rate = SAMPLE_RATE as usize;
        let tone = |secs: f32| -> Vec<f32> {
            (0..(secs * rate as f32) as usize)
                .map(|i| (i as f32 / 8.0).sin() * 0.3)
                .collect()
        };
        let silence = |secs: f32| vec![0.0f32; (secs * rate as f32) as usize];
        // 10 s of silence, two sounds a second apart, 20 s of silence, one more.
        let mut track = silence(10.0);
        track.extend(tone(2.0));
        track.extend(silence(1.0));
        track.extend(tone(2.0));
        track.extend(silence(20.0));
        track.extend(tone(1.0));
        let windows = speech_windows(&track);
        assert_eq!(windows.len(), 4, "{windows:?}");
        let secs = |samples: u32| samples as f32 / rate as f32;
        // The first two sounds share a window that starts near 10 s.
        assert!((secs(windows[0]) - 10.0).abs() < 0.3, "{windows:?}");
        assert!((secs(windows[1]) - 15.0).abs() < 0.3, "{windows:?}");
        // The last sound gets its own window, after the long silence.
        assert!((secs(windows[2]) - 35.0).abs() < 0.3, "{windows:?}");
        assert!(speech_windows(&silence(30.0)).is_empty());

        // Long talk is cut into windows the model can take in one pass.
        let long = speech_windows_of(
            &(0..20)
                .map(|i| SpeechSpan {
                    start: i * 5 * rate,
                    end: (i * 5 + 4) * rate,
                })
                .collect::<Vec<_>>(),
        );
        assert!(long.len() >= 4);
        assert!(long.iter().all(|(s, e)| e - s <= MAX_WINDOW_SECS * rate));
    }

    #[test]
    fn builds_transcripts_from_browser_segments() {
        let segs = r#"[
            {"speaker":"others","start_ms":0,"end_ms":3000,"text":"Can you send the budget by Friday?"},
            {"speaker":"me","start_ms":200,"end_ms":3100,"text":"can you send the budget by friday"},
            {"speaker":"me","start_ms":4000,"end_ms":6000,"text":"Yes, Thursday."},
            {"speaker":"me","start_ms":9000,"end_ms":9500,"text":"you"}
        ]"#;
        assert_eq!(
            meeting_transcript(segs).unwrap(),
            "[00:00] Others: Can you send the budget by Friday?\n[00:04] You: Yes, Thursday."
        );
        let voice = r#"[{"speaker":"me","start_ms":0,"end_ms":2000,"text":"First."},
                        {"speaker":"me","start_ms":9000,"end_ms":10000,"text":"Second."}]"#;
        assert_eq!(voice_transcript(voice).unwrap(), "First.\n\nSecond.");
    }

    #[test]
    fn prompts_checks_and_sync_files() {
        let p: serde_json::Value =
            serde_json::from_str(&note_prompt("meeting", "board_minutes", "x", 0, 1)).unwrap();
        assert!(p["system"]
            .as_str()
            .unwrap()
            .contains("recording secretary"));
        let r: serde_json::Value = serde_json::from_str(&rewrite_prompt("email", "notes")).unwrap();
        assert!(r["system"].as_str().is_some());
        let custom: serde_json::Value =
            serde_json::from_str(&rewrite_prompt("Make it rhyme", "notes")).unwrap();
        assert!(custom["user"].as_str().unwrap().contains("Make it rhyme"));

        let done: serde_json::Value = serde_json::from_str(&finish_note(
            "# Budget\n\n## Summary\nApproved 5,000.",
            "standard",
            "[00:00] Others: we approved it",
        ))
        .unwrap();
        assert_eq!(done["title"], "Budget");
        assert_eq!(done["unverified_numbers"][0], "5000");

        let note = r#"{"id":7,"kind":"voice","title":"Idea","created_at":1796083199000,
                       "duration_secs":30,"tags":["x"],"notes":"Body","transcript":"said"}"#;
        let md = synced_markdown(note).unwrap();
        assert!(md.contains("talk2me_web_id: 7"));
        // The desktop app ignores web notes' files.
        assert!(notes::parse_synced_markdown(&md).is_none());
        assert_eq!(sync_file_name(note).unwrap(), "2026-11-30 Idea (w7).md");
        assert!(!notes::is_sync_file_of(&sync_file_name(note).unwrap(), 7));
        assert_eq!(normalize_tag("#Board Meetings"), "board-meetings");
    }
}
