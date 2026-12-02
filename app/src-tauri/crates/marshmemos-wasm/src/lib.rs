//! Marshmemos' notes logic for Marshmemos Web: the same transcript building,
//! prompts, checks and sync-file format as the desktop app, so a note written
//! in a phone browser follows the same rules. Values cross the boundary as
//! JSON strings to keep the JavaScript side simple.

use marshmemos_core::notes::{
    self, NoteExport, NoteKind, NoteTemplate, RewritePreset, Segment, SpanOptions, Speaker,
    SpeechSpan, SAMPLE_RATE,
};
use marshmemos_core::prompt::ChatPrompt;
use marshmemos_core::study;
use serde::{Deserialize, Serialize};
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
    /// Set for a note that came from the desktop app: its id there.
    #[serde(default)]
    desktop_id: Option<i64>,
}

fn note_in(json: &str) -> Result<NoteIn, JsError> {
    Ok(serde_json::from_str(json)?)
}

fn export_of(n: NoteIn) -> NoteExport {
    NoteExport {
        id: n.desktop_id.unwrap_or(n.id),
        kind: kind(&n.kind),
        title: n.title,
        created_at: n.created_at,
        duration_secs: n.duration_secs,
        tags: n.tags,
        notes: n.notes,
        transcript: n.transcript,
    }
}

/// The note as Markdown with front matter, in the desktop app's sync format.
/// A note made in the browser is marked `marshmemos_web_id`, since web notes have
/// their own numbering, and the desktop app takes it in as a new note. A note
/// that came from the desktop app keeps its `marshmemos_id`, so saving it back
/// into the folder is an edit to that note.
#[wasm_bindgen(js_name = syncedMarkdown)]
pub fn synced_markdown(note_json: &str) -> Result<String, JsError> {
    let note = note_in(note_json)?;
    let from_desktop = note.desktop_id.is_some();
    let markdown = notes::to_synced_markdown(&export_of(note));
    Ok(if from_desktop {
        markdown
    } else {
        markdown.replacen("\nmarshmemos_id: ", "\nmarshmemos_web_id: ", 1)
    })
}

/// The file's name: "2026-12-01 Weekly sync (w12).md" for a web note, the
/// desktop app's own name for one of its notes, so saving replaces that file.
#[wasm_bindgen(js_name = syncFileName)]
pub fn sync_file_name(note_json: &str) -> Result<String, JsError> {
    let note = note_in(note_json)?;
    let from_desktop = note.desktop_id.is_some();
    let note = export_of(note);
    let name = notes::sync_file_name(&note);
    Ok(if from_desktop {
        name
    } else {
        name.replacen(
            &format!(" ({}).md", note.id),
            &format!(" (w{}).md", note.id),
            1,
        )
    })
}

#[derive(Serialize)]
struct NoteFileOut {
    desktop_id: Option<i64>,
    web_id: Option<i64>,
    kind: &'static str,
    created_at: i64,
    duration_secs: u64,
    title: String,
    tags: Vec<String>,
    body: String,
    transcript: String,
}

/// Reads a note file from the sync folder, written by either app, as JSON;
/// "null" for any other file.
#[wasm_bindgen(js_name = readNoteFile)]
pub fn read_note_file(text: &str) -> String {
    let file = notes::read_note_file(text).filter(|f| f.id.is_some() || f.web_id.is_some());
    let out = file.and_then(|f| {
        Some(NoteFileOut {
            desktop_id: f.id,
            web_id: f.web_id,
            kind: match f.kind? {
                NoteKind::Meeting => "meeting",
                NoteKind::Voice => "voice",
            },
            created_at: f.created?,
            duration_secs: f.duration_minutes.unwrap_or(0) * 60,
            title: f.title,
            tags: f.tags,
            body: f.body,
            transcript: f.transcript,
        })
    });
    serde_json::to_string(&out).unwrap_or_else(|_| "null".into())
}

#[derive(Deserialize)]
struct SourceIn {
    #[serde(default)]
    title: String,
    #[serde(default)]
    notes: String,
    #[serde(default)]
    transcript: String,
}

fn source_in(json: &str) -> Result<SourceIn, JsError> {
    Ok(serde_json::from_str(json)?)
}

fn as_source(s: &SourceIn) -> study::Source<'_> {
    study::Source {
        title: &s.title,
        notes: &s.notes,
        transcript: &s.transcript,
    }
}

/// The prompt for study cards from a note ({title, notes, transcript}).
#[wasm_bindgen(js_name = studyCardsPrompt)]
pub fn study_cards_prompt(source_json: &str) -> Result<String, JsError> {
    Ok(prompt_json(&study::study_cards_prompt(&as_source(
        &source_in(source_json)?,
    ))))
}

/// The study cards in the model's reply, as JSON [{question, answer}].
#[wasm_bindgen(js_name = parseStudyCards)]
pub fn parse_study_cards(reply: &str, source_json: &str) -> Result<String, JsError> {
    let source = source_in(source_json)?;
    Ok(serde_json::to_string(&study::parse_study_cards(
        reply,
        &as_source(&source),
    ))?)
}

/// The prompt for a multiple-choice quiz on a note.
#[wasm_bindgen(js_name = quizPrompt)]
pub fn quiz_prompt(source_json: &str) -> Result<String, JsError> {
    Ok(prompt_json(&study::quiz_prompt(&as_source(&source_in(
        source_json,
    )?))))
}

/// The quiz in the model's reply, as JSON [{question, choices, answer, why}].
#[wasm_bindgen(js_name = parseQuiz)]
pub fn parse_quiz(reply: &str, source_json: &str) -> Result<String, JsError> {
    let source = source_in(source_json)?;
    Ok(serde_json::to_string(&study::parse_quiz(
        reply,
        &as_source(&source),
    ))?)
}

/// The prompt answering `question` about a note, after the earlier
/// questions and answers (JSON [[question, answer], …]).
#[wasm_bindgen(js_name = askPrompt)]
pub fn ask_prompt(
    source_json: &str,
    history_json: &str,
    question: &str,
) -> Result<String, JsError> {
    let source = source_in(source_json)?;
    let history: Vec<(String, String)> = serde_json::from_str(history_json)?;
    Ok(prompt_json(&study::ask_prompt(
        &as_source(&source),
        &history,
        question,
    )))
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
    fn study_prompts_and_parsers_round_trip_json() {
        let source = r#"{"title":"Roof","notes":"","transcript":"Call the roofer on Tuesday."}"#;
        let prompt: serde_json::Value =
            serde_json::from_str(&study_cards_prompt(source).unwrap()).unwrap();
        assert!(prompt["user"].as_str().unwrap().contains("roofer"));
        let cards: serde_json::Value = serde_json::from_str(
            &parse_study_cards("Q: When to call?\nA: Tuesday.", source).unwrap(),
        )
        .unwrap();
        assert_eq!(cards[0]["answer"], "Tuesday.");
        let quiz: serde_json::Value = serde_json::from_str(
            &parse_quiz(
                "Q: When?\nA) Monday\nB) Tuesday\nAnswer: B\nWhy: It says Tuesday.",
                source,
            )
            .unwrap(),
        )
        .unwrap();
        assert_eq!(quiz[0]["answer"], 1);
        let ask: serde_json::Value = serde_json::from_str(
            &ask_prompt(source, r#"[["Who?","The roofer."]]"#, "When?").unwrap(),
        )
        .unwrap();
        assert!(ask["user"].as_str().unwrap().ends_with("Question: When?"));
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
        assert!(md.contains("marshmemos_web_id: 7"));
        // The desktop app takes web notes in as new notes, not as edits.
        assert!(notes::parse_synced_markdown(&md).is_none());
        assert!(notes::parse_web_markdown(&md).is_some());
        assert_eq!(sync_file_name(note).unwrap(), "2026-11-30 Idea (w7).md");
        assert!(!notes::is_sync_file_of(&sync_file_name(note).unwrap(), 7));
        assert_eq!(normalize_tag("#Board Meetings"), "board-meetings");

        // Read back, the file says which app it's from.
        let read: serde_json::Value = serde_json::from_str(&read_note_file(&md)).unwrap();
        assert_eq!(read["web_id"], 7);
        assert_eq!(read["desktop_id"], serde_json::Value::Null);
        assert_eq!(read["kind"], "voice");
        assert_eq!(read["created_at"], 1_796_083_199_000i64);
        assert_eq!(read["body"], "Body");
        assert_eq!(read["transcript"], "said");
        assert_eq!(read_note_file("# Not a note"), "null");

        // A desktop note opened in the browser is saved back as the desktop's
        // own file, so the desktop app reads it as an edit to note 12.
        let desktop = r###"{"id":3,"desktop_id":12,"kind":"meeting","title":"Board","created_at":1796083199000,
                          "duration_secs":600,"notes":"## Motions\n- Approved","transcript":"[00:00] You: approved"}"###;
        let md = synced_markdown(desktop).unwrap();
        let edit = notes::parse_synced_markdown(&md).unwrap();
        assert_eq!((edit.id, edit.title.as_str()), (12, "Board"));
        assert_eq!(edit.body, "## Motions\n- Approved");
        assert_eq!(sync_file_name(desktop).unwrap(), "2026-11-30 Board (12).md");
        let read: serde_json::Value = serde_json::from_str(&read_note_file(&md)).unwrap();
        assert_eq!(read["desktop_id"], 12);
        assert_eq!(read["transcript"], "[00:00] You: approved");
    }
}

// --- Practice ---------------------------------------------------------------
// The Practice course's rules, so the iPhone app opens lessons, counts the
// streak and ends missions exactly as the Mac app does.

use marshmemos_core::practice::{fillers, mission, pace, streak, unlock};

/// Each lesson's state (JSON list of `LessonState`), given the lesson
/// count, progress (JSON list of `Progress`) and today's local day.
#[wasm_bindgen(js_name = practiceLessonStates)]
pub fn practice_lesson_states(
    count: u32,
    progress_json: &str,
    today: f64,
) -> Result<String, JsError> {
    let progress: Vec<unlock::Progress> = serde_json::from_str(progress_json)?;
    Ok(serde_json::to_string(&unlock::lesson_states(
        count,
        &progress,
        today as i64,
    ))?)
}

/// The streak (JSON `Streak`) from the active days (JSON list of days).
#[wasm_bindgen(js_name = practiceStreak)]
pub fn practice_streak(days_json: &str, today: f64) -> Result<String, JsError> {
    let days: Vec<i64> = serde_json::from_str(days_json)?;
    Ok(serde_json::to_string(&streak::streak(&days, today as i64))?)
}

/// The day an action at `local_ms` counts for, with the 3 a.m. grace.
#[wasm_bindgen(js_name = practiceActivityDay)]
pub fn practice_activity_day(local_ms: f64) -> f64 {
    streak::activity_day(local_ms as i64) as f64
}

/// A mission's status (JSON `MissionStatus`).
#[wasm_bindgen(js_name = practiceMissionStatus)]
pub fn practice_mission_status(
    mission_json: &str,
    check_ins_json: &str,
    today: f64,
) -> Result<String, JsError> {
    let m: mission::Mission = serde_json::from_str(mission_json)?;
    let check_ins: Vec<mission::CheckIn> = serde_json::from_str(check_ins_json)?;
    Ok(serde_json::to_string(&mission::status(
        &m,
        &check_ins,
        today as i64,
    ))?)
}

/// Pace of a read (JSON `Pace`): the passage's word count, where speech was
/// found (JSON list of [start_ms, end_ms]) and the lesson's gear table.
#[wasm_bindgen(js_name = practicePace)]
pub fn practice_pace(words: u32, speech_json: &str, table_json: &str) -> Result<String, JsError> {
    let speech: Vec<(u64, u64)> = serde_json::from_str(speech_json)?;
    let table: Vec<pace::Gear> = serde_json::from_str(table_json)?;
    Ok(serde_json::to_string(&pace::pace(
        words as usize,
        &speech,
        &table,
    ))?)
}

/// Non-words and fillers in a timed transcript (JSON list of `FillerHit`).
/// An empty non-word list uses the common English ones.
#[wasm_bindgen(js_name = practiceFillers)]
pub fn practice_fillers(
    words_json: &str,
    non_words_json: &str,
    fillers_json: &str,
) -> Result<String, JsError> {
    let words: Vec<fillers::Word> = serde_json::from_str(words_json)?;
    let mut non_words: Vec<String> = serde_json::from_str(non_words_json)?;
    if non_words.is_empty() {
        non_words = fillers::DEFAULT_NON_WORDS
            .iter()
            .map(|s| s.to_string())
            .collect();
    }
    let filler_words: Vec<String> = serde_json::from_str(fillers_json)?;
    Ok(serde_json::to_string(&fillers::find_fillers(
        &words,
        &non_words,
        &filler_words,
    ))?)
}
