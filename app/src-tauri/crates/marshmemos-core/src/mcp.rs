//! A Model Context Protocol server over stdio that lets an AI assistant
//! (Claude, ChatGPT, Cursor) read the user's Marshmemos notes. It is read-only:
//! the assistant can list, search and open notes, nothing else.
//!
//! Each line on stdin is one JSON-RPC 2.0 message; [`handle_line`] returns
//! the line to write back, if any.

use crate::notes::{to_markdown, NoteExport, NoteKind};
use serde_json::{json, Value};

/// Protocol versions this server speaks, newest first.
const PROTOCOL_VERSIONS: &[&str] = &["2025-06-18", "2025-03-26", "2024-11-05"];

const DEFAULT_LIMIT: usize = 20;
const MAX_LIMIT: usize = 100;

/// What the assistant asked to list.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct NoteFilter {
    /// Words that must appear in the title, notes or transcript.
    pub query: Option<String>,
    pub tag: Option<String>,
    pub kind: Option<NoteKind>,
    pub limit: usize,
}

/// Where the notes come from (the app's database, or a test list).
pub trait NoteSource {
    /// Notes matching `filter`, newest first.
    fn list(&self, filter: &NoteFilter) -> Result<Vec<NoteExport>, String>;
    fn get(&self, id: i64) -> Result<Option<NoteExport>, String>;
}

fn response(id: &Value, result: Value) -> String {
    json!({ "jsonrpc": "2.0", "id": id, "result": result }).to_string()
}

fn error(id: &Value, code: i64, message: &str) -> String {
    json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message } }).to_string()
}

fn tool_text(text: String, is_error: bool) -> Value {
    json!({ "content": [{ "type": "text", "text": text }], "isError": is_error })
}

fn tools() -> Value {
    json!([
        {
            "name": "list_notes",
            "title": "List Marshmemos notes",
            "description": "Lists the user's Marshmemos voice notes and meeting notes, newest first. \
    Optionally filters by words in the note, a tag, or the kind of note. Returns each note's id, \
    title, kind, date, length and tags; open one with get_note.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "query": { "type": "string", "description": "Words to search for in titles, notes and transcripts" },
                    "tag": { "type": "string", "description": "Only notes with this tag" },
                    "kind": { "type": "string", "enum": ["meeting", "voice"], "description": "Only meeting notes or only voice notes" },
                    "limit": { "type": "integer", "minimum": 1, "maximum": MAX_LIMIT, "description": "How many notes to return (default 20)" }
                },
                "additionalProperties": false
            },
            "annotations": { "readOnlyHint": true }
        },
        {
            "name": "get_note",
            "title": "Open a Marshmemos note",
            "description": "Returns one note as Markdown: title, date, tags, the written notes \
    (summary, decisions, action items) and the full transcript.",
            "inputSchema": {
                "type": "object",
                "properties": { "id": { "type": "integer", "description": "The note's id from list_notes" } },
                "required": ["id"],
                "additionalProperties": false
            },
            "annotations": { "readOnlyHint": true }
        }
    ])
}

/// `2026-12-01T09:30:00Z` from milliseconds since the Unix epoch.
pub fn iso_utc(ms: i64) -> String {
    let secs = ms.div_euclid(1000);
    let days = secs.div_euclid(86_400);
    let rem = secs.rem_euclid(86_400);
    // Howard Hinnant's days-to-civil algorithm.
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}Z",
        rem / 3600,
        (rem / 60) % 60,
        rem % 60
    )
}

/// Reads a time written by [`iso_utc`] ("2026-12-01T07:55:02Z") back into
/// milliseconds since the Unix epoch.
pub fn parse_iso_utc(text: &str) -> Option<i64> {
    let text = text.trim().trim_matches(['"', '\'']);
    let (date, time) = text.strip_suffix('Z')?.split_once('T')?;
    let mut date_parts = date.splitn(3, '-').map(|p| p.parse::<i64>().ok());
    let (year, month, day) = (
        date_parts.next()??,
        date_parts.next()??,
        date_parts.next()??,
    );
    let mut time_parts = time
        .splitn(3, ':')
        .map(|p| p.split('.').next()?.parse::<i64>().ok());
    let (hour, minute, second) = (
        time_parts.next()??,
        time_parts.next()??,
        time_parts.next()??,
    );
    if !(1..=12).contains(&month)
        || !(1..=31).contains(&day)
        || hour > 23
        || minute > 59
        || second > 60
    {
        return None;
    }
    // Howard Hinnant's days-from-civil algorithm.
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    Some(((days * 86_400) + hour * 3600 + minute * 60 + second) * 1000)
}

fn kind_name(kind: NoteKind) -> &'static str {
    match kind {
        NoteKind::Meeting => "meeting",
        NoteKind::Voice => "voice",
    }
}

fn call_tool(source: &dyn NoteSource, name: &str, args: &Value) -> Value {
    match name {
        "list_notes" => {
            let text = |key: &str| {
                args.get(key)
                    .and_then(Value::as_str)
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string)
            };
            let kind = match text("kind").as_deref() {
                Some("meeting") => Some(NoteKind::Meeting),
                Some("voice") => Some(NoteKind::Voice),
                Some(other) => {
                    return tool_text(
                        format!("Unknown kind \"{other}\"; use meeting or voice."),
                        true,
                    )
                }
                None => None,
            };
            let limit = args
                .get("limit")
                .and_then(Value::as_u64)
                .map(|n| (n as usize).clamp(1, MAX_LIMIT))
                .unwrap_or(DEFAULT_LIMIT);
            let filter = NoteFilter {
                query: text("query"),
                tag: text("tag").map(|t| t.trim_start_matches('#').to_lowercase()),
                kind,
                limit,
            };
            match source.list(&filter) {
                Ok(notes) if notes.is_empty() => tool_text("No notes match.".into(), false),
                Ok(notes) => {
                    let rows: Vec<Value> = notes
                        .iter()
                        .map(|n| {
                            json!({
                                "id": n.id,
                                "title": n.title,
                                "kind": kind_name(n.kind),
                                "created_at": iso_utc(n.created_at),
                                "duration_minutes": n.duration_secs.div_ceil(60),
                                "tags": n.tags,
                            })
                        })
                        .collect();
                    tool_text(
                        serde_json::to_string_pretty(&rows).unwrap_or_default(),
                        false,
                    )
                }
                Err(e) => tool_text(format!("Couldn't read the notes: {e}"), true),
            }
        }
        "get_note" => {
            let Some(id) = args.get("id").and_then(|v| {
                v.as_i64()
                    .or_else(|| v.as_str().and_then(|s| s.trim().parse().ok()))
            }) else {
                return tool_text("get_note needs a numeric \"id\".".into(), true);
            };
            match source.get(id) {
                Ok(Some(note)) => tool_text(to_markdown(&note, &iso_utc(note.created_at)), false),
                Ok(None) => tool_text(format!("There is no note {id}."), true),
                Err(e) => tool_text(format!("Couldn't read the note: {e}"), true),
            }
        }
        other => tool_text(format!("Unknown tool \"{other}\"."), true),
    }
}

/// Handles one JSON-RPC line and returns the reply, or `None` for a
/// notification (which gets no reply).
pub fn handle_line(source: &dyn NoteSource, line: &str, version: &str) -> Option<String> {
    let line = line.trim();
    if line.is_empty() {
        return None;
    }
    let Ok(message) = serde_json::from_str::<Value>(line) else {
        return Some(error(&Value::Null, -32700, "Parse error"));
    };
    let id = message.get("id").cloned();
    let method = message.get("method").and_then(Value::as_str);
    let (Some(id), Some(method)) = (id, method) else {
        // Notifications and replies to requests we never sent.
        return None;
    };
    let params = message.get("params").cloned().unwrap_or(Value::Null);
    Some(match method {
        "initialize" => {
            let requested = params
                .get("protocolVersion")
                .and_then(Value::as_str)
                .unwrap_or_default();
            let protocol = PROTOCOL_VERSIONS
                .iter()
                .find(|v| **v == requested)
                .copied()
                .unwrap_or(PROTOCOL_VERSIONS[0]);
            response(
                &id,
                json!({
                    "protocolVersion": protocol,
                    "capabilities": { "tools": { "listChanged": false } },
                    "serverInfo": { "name": "marshmemos-notes", "title": "Marshmemos notes", "version": version },
                    "instructions": "Read-only access to the user's Marshmemos voice notes and \
                meeting notes. Use list_notes to find notes (by words, tag or kind) and get_note to read one. \
                Meeting transcripts label the user as \"You\" and everyone else as \"Others\"."
                }),
            )
        }
        "ping" => response(&id, json!({})),
        "tools/list" => response(&id, json!({ "tools": tools() })),
        "tools/call" => {
            let Some(name) = params.get("name").and_then(Value::as_str) else {
                return Some(error(&id, -32602, "tools/call needs a tool name"));
            };
            let args = params
                .get("arguments")
                .cloned()
                .unwrap_or_else(|| json!({}));
            response(&id, call_tool(source, name, &args))
        }
        _ => error(&id, -32601, "Method not found"),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_back_utc_times() {
        for ms in [
            0,
            951_782_400_000,
            1_796_109_302_000,
            -86_400_000,
            4_107_542_399_000,
        ] {
            assert_eq!(parse_iso_utc(&iso_utc(ms)), Some(ms), "{}", iso_utc(ms));
        }
        assert_eq!(
            parse_iso_utc("2026-12-01T07:55:02.123Z"),
            Some(1_796_111_702_000)
        );
        assert_eq!(parse_iso_utc("2026-12-01 07:55:02"), None);
        assert_eq!(parse_iso_utc("2026-13-01T07:55:02Z"), None);
    }

    struct Fixed(Vec<NoteExport>);

    impl NoteSource for Fixed {
        fn list(&self, filter: &NoteFilter) -> Result<Vec<NoteExport>, String> {
            Ok(self
                .0
                .iter()
                .filter(|n| filter.kind.is_none_or(|k| k == n.kind))
                .filter(|n| filter.tag.as_ref().is_none_or(|t| n.tags.contains(t)))
                .filter(|n| {
                    filter
                        .query
                        .as_ref()
                        .is_none_or(|q| n.notes.to_lowercase().contains(&q.to_lowercase()))
                })
                .take(filter.limit)
                .cloned()
                .collect())
        }
        fn get(&self, id: i64) -> Result<Option<NoteExport>, String> {
            Ok(self.0.iter().find(|n| n.id == id).cloned())
        }
    }

    fn source() -> Fixed {
        Fixed(vec![NoteExport {
            id: 7,
            kind: NoteKind::Meeting,
            title: "Budget review".into(),
            created_at: 1_764_581_400_000,
            duration_secs: 1_800,
            tags: vec!["finance".into()],
            notes: "## Decisions\n- Budget approved.".into(),
            transcript: "[00:00] Others: approved".into(),
        }])
    }

    fn call(line: &str) -> Value {
        serde_json::from_str(&handle_line(&source(), line, "1.0").unwrap()).unwrap()
    }

    #[test]
    fn initializes_with_the_clients_version() {
        let r = call(
            r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{}}}"#,
        );
        assert_eq!(r["result"]["protocolVersion"], "2025-03-26");
        assert_eq!(r["result"]["serverInfo"]["name"], "marshmemos-notes");
        let r = call(
            r#"{"jsonrpc":"2.0","id":2,"method":"initialize","params":{"protocolVersion":"1999-01-01"}}"#,
        );
        assert_eq!(r["result"]["protocolVersion"], PROTOCOL_VERSIONS[0]);
    }

    #[test]
    fn notifications_get_no_reply_and_bad_json_gets_an_error() {
        assert!(handle_line(
            &source(),
            r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#,
            "1"
        )
        .is_none());
        assert!(handle_line(&source(), "  ", "1").is_none());
        let r = call("{not json");
        assert_eq!(r["error"]["code"], -32700);
        let r = call(r#"{"jsonrpc":"2.0","id":"x","method":"resources/list"}"#);
        assert_eq!(r["error"]["code"], -32601);
        assert_eq!(r["id"], "x");
    }

    #[test]
    fn lists_and_reads_notes() {
        let r = call(r#"{"jsonrpc":"2.0","id":3,"method":"tools/list"}"#);
        let names: Vec<&str> = r["result"]["tools"]
            .as_array()
            .unwrap()
            .iter()
            .map(|t| t["name"].as_str().unwrap())
            .collect();
        assert_eq!(names, ["list_notes", "get_note"]);

        let r = call(
            r##"{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"list_notes","arguments":{"tag":"#Finance","kind":"meeting"}}}"##,
        );
        let text = r["result"]["content"][0]["text"].as_str().unwrap();
        assert!(text.contains("\"id\": 7"), "{text}");
        assert!(text.contains("2025-12-01T09:30:00Z"), "{text}");
        assert_eq!(r["result"]["isError"], false);

        let r = call(
            r#"{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"list_notes","arguments":{"query":"nothing like this"}}}"#,
        );
        assert_eq!(r["result"]["content"][0]["text"], "No notes match.");

        let r = call(
            r#"{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"get_note","arguments":{"id":7}}}"#,
        );
        let text = r["result"]["content"][0]["text"].as_str().unwrap();
        assert!(text.starts_with("# Budget review"));
        assert!(text.contains("Budget approved."));

        let r = call(
            r#"{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"get_note","arguments":{"id":99}}}"#,
        );
        assert_eq!(r["result"]["isError"], true);
        let r = call(
            r#"{"jsonrpc":"2.0","id":8,"method":"tools/call","params":{"name":"delete_note","arguments":{}}}"#,
        );
        assert_eq!(r["result"]["isError"], true);
    }

    #[test]
    fn converts_dates() {
        assert_eq!(iso_utc(0), "1970-01-01T00:00:00Z");
        assert_eq!(iso_utc(951_782_400_000), "2000-02-29T00:00:00Z");
        assert_eq!(iso_utc(1_796_083_199_000), "2026-11-30T23:59:59Z");
    }
}
