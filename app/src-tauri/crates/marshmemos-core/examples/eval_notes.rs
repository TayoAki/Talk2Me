//! Writes up a transcript file with the real note prompts against a live
//! OpenAI-compatible server (such as Local AI's llama-server) and prints the
//! notes and any numbers the transcript never said.
//!
//! ```text
//! llama-server -m model.gguf --port 8091 --jinja -c 4096 &
//! cargo run -p marshmemos-core --example eval_notes -- http://127.0.0.1:8091 meeting.txt --template board_minutes
//! ```
//!
//! Keep real transcripts out of this repository: they belong with the
//! private test sets.

use marshmemos_core::notes::{self, NoteKind, NoteTemplate};
use marshmemos_core::prompt::ChatPrompt;
use std::io::{Read, Write};
use std::net::TcpStream;
use std::time::{Duration, Instant};

fn post(base: &str, prompt: &ChatPrompt) -> Result<String, String> {
    let rest = base.trim_start_matches("http://");
    let (host, _) = rest.split_once('/').unwrap_or((rest, ""));
    let body = serde_json::json!({
        "model": "local",
        "temperature": 0.0,
        "messages": [
            {"role": "system", "content": prompt.system},
            {"role": "user", "content": prompt.user},
        ],
    })
    .to_string();
    let mut stream = TcpStream::connect(host).map_err(|e| e.to_string())?;
    stream
        .set_read_timeout(Some(Duration::from_secs(600)))
        .map_err(|e| e.to_string())?;
    write!(
        stream,
        "POST /v1/chat/completions HTTP/1.1\r\nHost: {host}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    )
    .map_err(|e| e.to_string())?;
    let mut response = String::new();
    stream
        .read_to_string(&mut response)
        .map_err(|e| e.to_string())?;
    let json = response.split("\r\n\r\n").nth(1).ok_or("no body")?;
    let value: serde_json::Value =
        serde_json::from_str(json).map_err(|e| format!("{e}: {json}"))?;
    value["choices"][0]["message"]["content"]
        .as_str()
        .map(str::to_string)
        .ok_or_else(|| format!("no content: {json}"))
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let flag = |name: &str| {
        args.iter()
            .position(|a| a == name)
            .and_then(|i| args.get(i + 1))
            .cloned()
    };
    let positional: Vec<&String> = args
        .iter()
        .enumerate()
        .filter(|(i, a)| !a.starts_with("--") && (*i == 0 || !args[*i - 1].starts_with("--")))
        .map(|(_, a)| a)
        .collect();
    let (Some(base), Some(file)) = (positional.first(), positional.get(1)) else {
        eprintln!("usage: eval_notes <server> <transcript.txt> [--template standard|board_minutes] [--kind meeting|voice]");
        std::process::exit(2);
    };
    let transcript = std::fs::read_to_string(file).unwrap_or_else(|e| {
        eprintln!("can't read {file}: {e}");
        std::process::exit(2);
    });
    let template = NoteTemplate::parse(&flag("--template").unwrap_or_default());
    let kind = match flag("--kind").as_deref() {
        Some("voice") => NoteKind::Voice,
        _ => NoteKind::Meeting,
    };

    let started = Instant::now();
    let parts = notes::split_for_model(&transcript, 1_400);
    let mut written = Vec::new();
    for (i, part) in parts.iter().enumerate() {
        let prompt = notes::note_prompt(kind, template, part, Some((i, parts.len())));
        match post(base, &prompt) {
            Ok(reply) => written.push(reply),
            Err(e) => {
                eprintln!("error: {e}");
                std::process::exit(1);
            }
        }
    }
    let reply = if written.len() > 1 {
        post(base, &notes::combine_prompt(kind, template, &written)).unwrap_or_else(|e| {
            eprintln!("error: {e}");
            std::process::exit(1);
        })
    } else {
        written.pop().unwrap_or_default()
    };
    let note = notes::parse_note(&reply, &transcript);
    let (body, unverified) = notes::finalize_note(template, &note.title, &note.body, &transcript);
    println!("# {}\n\n{}", note.title, body);
    println!(
        "\n--- {:?} / {:?}, {} part(s), {:.1}s; numbers not in the transcript: {}",
        kind,
        template,
        parts.len(),
        started.elapsed().as_secs_f32(),
        if unverified.is_empty() {
            "none".to_string()
        } else {
            unverified.join(", ")
        }
    );
}
