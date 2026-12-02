//! Where voice notes and meeting notes are kept: a SQLite database
//! (`notes.db`) and a folder per note holding its audio, both in the app's
//! data directory. Only needs a path, so the MCP server can read it without
//! starting the app.

use anyhow::{anyhow, Result};
use marshmemos_core::mcp::{NoteFilter, NoteSource};
use marshmemos_core::notes::{NoteExport, NoteKind, NoteTemplate, Speaker, WebNote};
use marshmemos_core::organize::Filing;
use rusqlite::{params, Connection, OptionalExtension, Row};
use rusqlite_migration::{Migrations, M};
use serde::{Deserialize, Serialize};
use specta::Type;
use std::path::{Path, PathBuf};

static MIGRATIONS: &[M] = &[
    M::up(
        "CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        title TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        transcript TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'ready',
        error TEXT,
        warnings TEXT NOT NULL DEFAULT '[]',
        folder TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS notes_created ON notes (created_at DESC);",
    ),
    M::up("ALTER TABLE notes ADD COLUMN template TEXT NOT NULL DEFAULT 'standard';"),
    // Filing in the sync folder: where the note's file is (once filed) and
    // the suggestion waiting to be accepted.
    M::up(
        "ALTER TABLE notes ADD COLUMN place TEXT;
         ALTER TABLE notes ADD COLUMN filing TEXT;",
    ),
    // Files dropped in the sync folder's inbox: the suggestion for each, and
    // whether the user chose to leave it there. Known by name, size and
    // change time, so an edited file gets a fresh look.
    M::up(
        "CREATE TABLE IF NOT EXISTS inbox_files (
        name TEXT PRIMARY KEY,
        size INTEGER NOT NULL,
        modified_at INTEGER NOT NULL,
        filing TEXT,
        left_alone INTEGER NOT NULL DEFAULT 0
    );",
    ),
];

const COLUMNS: &str = "id, kind, created_at, duration_ms, title, body, transcript, tags, status, \
     error, warnings, folder, template, place, filing";

/// Where a note is in its life.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum NoteStatus {
    Recording,
    /// Being transcribed and written up.
    Processing,
    Ready,
    Failed,
}

impl NoteStatus {
    fn as_str(self) -> &'static str {
        match self {
            NoteStatus::Recording => "recording",
            NoteStatus::Processing => "processing",
            NoteStatus::Ready => "ready",
            NoteStatus::Failed => "failed",
        }
    }

    fn parse(s: &str) -> Self {
        match s {
            "recording" => NoteStatus::Recording,
            "processing" => NoteStatus::Processing,
            "failed" => NoteStatus::Failed,
            _ => NoteStatus::Ready,
        }
    }
}

fn kind_str(kind: NoteKind) -> &'static str {
    match kind {
        NoteKind::Voice => "voice",
        NoteKind::Meeting => "meeting",
    }
}

fn parse_kind(s: &str) -> NoteKind {
    if s == "meeting" {
        NoteKind::Meeting
    } else {
        NoteKind::Voice
    }
}

/// A file in the sync folder's inbox waiting to be filed.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, Type)]
pub struct InboxFile {
    /// Its name in the inbox, with the extension.
    pub name: String,
    /// Bytes.
    pub size: i64,
    /// When it last changed, in milliseconds since the Unix epoch.
    pub modified_at: i64,
    /// Where it might go.
    pub filing: Filing,
}

/// One audio track of a note.
#[derive(Clone, Debug, Serialize, Deserialize, Type)]
pub struct NoteAudio {
    pub speaker: Speaker,
    /// Absolute path, for the player.
    pub path: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, Type)]
pub struct Note {
    pub id: i64,
    pub kind: NoteKind,
    /// How the note is written up: notes, or board minutes.
    pub template: NoteTemplate,
    /// Milliseconds since the Unix epoch.
    pub created_at: i64,
    pub duration_ms: i64,
    pub title: String,
    /// The written notes, in Markdown.
    pub body: String,
    pub transcript: String,
    pub tags: Vec<String>,
    pub status: NoteStatus,
    pub error: Option<String>,
    /// Numbers in the written notes that never appear in the transcript, so
    /// the user can check them.
    pub unverified_numbers: Vec<String>,
    pub audio: Vec<NoteAudio>,
    /// Where the note's file is in the sync folder once it's been filed, such
    /// as `02 Work/01 Maple Court HOA/2026-12-01 ... minutes.md`.
    pub place: Option<String>,
    /// Where Marshmemos suggests filing it, waiting for the user.
    pub filing: Option<Filing>,
}

impl Note {
    pub fn export(&self) -> NoteExport {
        NoteExport {
            id: self.id,
            kind: self.kind,
            title: self.title.clone(),
            created_at: self.created_at,
            duration_secs: (self.duration_ms.max(0) as u64).div_ceil(1000),
            tags: self.tags.clone(),
            notes: self.body.clone(),
            transcript: self.transcript.clone(),
        }
    }
}

/// What to list.
#[derive(Clone, Debug, Default, Serialize, Deserialize, Type)]
pub struct NoteQuery {
    pub search: Option<String>,
    pub tag: Option<String>,
    pub kind: Option<NoteKind>,
    pub limit: Option<u32>,
}

/// Tags as the app keeps them: cleaned up, without repeats.
fn clean_tags(tags: &[String]) -> Vec<String> {
    tags.iter()
        .filter_map(|t| marshmemos_core::notes::normalize_tag(t))
        .fold(Vec::new(), |mut acc, t| {
            if !acc.contains(&t) {
                acc.push(t);
            }
            acc
        })
}

pub struct NotesStore {
    db_path: PathBuf,
    /// Holds a folder per note.
    root: PathBuf,
}

/// The app's data directory when the app isn't running (for `--mcp`): the
/// portable folder, or where Tauri keeps it for `com.marshmemos.desktop`.
pub fn default_data_dir() -> Option<PathBuf> {
    if let Some(dir) = crate::portable::data_dir() {
        return Some(dir.clone());
    }
    const ID: &str = "com.marshmemos.desktop";
    let env = |key: &str| {
        std::env::var_os(key)
            .filter(|v| !v.is_empty())
            .map(PathBuf::from)
    };
    #[cfg(target_os = "macos")]
    return env("HOME").map(|h| h.join("Library/Application Support").join(ID));
    #[cfg(target_os = "windows")]
    return env("APPDATA").map(|d| d.join(ID));
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    return env("XDG_DATA_HOME")
        .or_else(|| env("HOME").map(|h| h.join(".local/share")))
        .map(|d| d.join(ID));
}

fn json_list(text: &str) -> Vec<String> {
    serde_json::from_str(text).unwrap_or_default()
}

impl NotesStore {
    /// Opens (creating if needed) the store in `data_dir`.
    pub fn open(data_dir: &Path) -> Result<Self> {
        let root = data_dir.join("notes");
        std::fs::create_dir_all(&root)?;
        let store = Self {
            db_path: data_dir.join("notes.db"),
            root,
        };
        let mut conn = Connection::open(&store.db_path)?;
        Migrations::new(MIGRATIONS.to_vec())
            .to_latest(&mut conn)
            .map_err(|e| anyhow!("couldn't set up the notes database: {e}"))?;
        Ok(store)
    }

    fn conn(&self) -> Result<Connection> {
        let conn = Connection::open(&self.db_path)?;
        conn.busy_timeout(std::time::Duration::from_secs(5))?;
        Ok(conn)
    }

    pub fn folder(&self, folder: &str) -> PathBuf {
        self.root.join(folder)
    }

    fn row_to_note(&self, row: &Row) -> rusqlite::Result<Note> {
        let folder: String = row.get(11)?;
        let dir = self.folder(&folder);
        let audio = [(Speaker::Me, "me.wav"), (Speaker::Others, "others.wav")]
            .into_iter()
            .map(|(speaker, file)| (speaker, dir.join(file)))
            .filter(|(_, path)| path.exists())
            .map(|(speaker, path)| NoteAudio {
                speaker,
                path: path.display().to_string(),
            })
            .collect();
        Ok(Note {
            id: row.get(0)?,
            kind: parse_kind(&row.get::<_, String>(1)?),
            template: NoteTemplate::parse(&row.get::<_, String>(12)?),
            created_at: row.get(2)?,
            duration_ms: row.get(3)?,
            title: row.get(4)?,
            body: row.get(5)?,
            transcript: row.get(6)?,
            tags: json_list(&row.get::<_, String>(7)?),
            status: NoteStatus::parse(&row.get::<_, String>(8)?),
            error: row.get(9)?,
            unverified_numbers: json_list(&row.get::<_, String>(10)?),
            audio,
            place: row.get(13)?,
            filing: row
                .get::<_, Option<String>>(14)?
                .and_then(|f| serde_json::from_str(&f).ok()),
        })
    }

    /// A new, empty note and its folder.
    pub fn create(
        &self,
        kind: NoteKind,
        template: NoteTemplate,
        status: NoteStatus,
    ) -> Result<(Note, PathBuf)> {
        let now = chrono::Utc::now().timestamp_millis();
        let folder = format!("{}-{}", now, kind_str(kind));
        let dir = self.folder(&folder);
        std::fs::create_dir_all(&dir)?;
        let conn = self.conn()?;
        conn.execute(
            "INSERT INTO notes (kind, created_at, status, folder, template) \
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                kind_str(kind),
                now,
                status.as_str(),
                folder,
                template.as_str()
            ],
        )?;
        let id = conn.last_insert_rowid();
        let note = self.get(id)?.ok_or_else(|| anyhow!("note {id} vanished"))?;
        Ok((note, dir))
    }

    pub fn get(&self, id: i64) -> Result<Option<Note>> {
        let conn = self.conn()?;
        Ok(conn
            .query_row(
                &format!("SELECT {COLUMNS} FROM notes WHERE id = ?1"),
                params![id],
                |row| self.row_to_note(row),
            )
            .optional()?)
    }

    /// The folder name a note's audio lives in.
    pub fn folder_of(&self, id: i64) -> Result<Option<PathBuf>> {
        let conn = self.conn()?;
        let folder: Option<String> = conn
            .query_row("SELECT folder FROM notes WHERE id = ?1", params![id], |r| {
                r.get(0)
            })
            .optional()?;
        Ok(folder.map(|f| self.folder(&f)))
    }

    /// Notes matching `query`, newest first.
    pub fn list(&self, query: &NoteQuery) -> Result<Vec<Note>> {
        let mut sql = format!("SELECT {COLUMNS} FROM notes WHERE 1 = 1");
        let mut values: Vec<String> = Vec::new();
        if let Some(search) = query
            .search
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            for word in search.split_whitespace().take(8) {
                values.push(format!("%{}%", word.replace(['%', '_'], "")));
                let n = values.len();
                sql.push_str(&format!(
                    " AND (title LIKE ?{n} OR body LIKE ?{n} OR transcript LIKE ?{n} OR tags LIKE ?{n})"
                ));
            }
        }
        if let Some(tag) = query
            .tag
            .as_deref()
            .and_then(marshmemos_core::notes::normalize_tag)
        {
            values.push(format!("%\"{tag}\"%"));
            sql.push_str(&format!(" AND tags LIKE ?{}", values.len()));
        }
        if let Some(kind) = query.kind {
            values.push(kind_str(kind).to_string());
            sql.push_str(&format!(" AND kind = ?{}", values.len()));
        }
        let limit = query.limit.unwrap_or(200).clamp(1, 1000);
        sql.push_str(&format!(" ORDER BY created_at DESC LIMIT {limit}"));
        let conn = self.conn()?;
        let mut stmt = conn.prepare(&sql)?;
        let rows = stmt.query_map(rusqlite::params_from_iter(values.iter()), |row| {
            self.row_to_note(row)
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    /// Every tag in use, most used first.
    pub fn tags(&self) -> Result<Vec<String>> {
        let conn = self.conn()?;
        let mut stmt = conn.prepare("SELECT tags FROM notes")?;
        let mut counts: std::collections::HashMap<String, usize> = Default::default();
        for tags in stmt.query_map([], |r| r.get::<_, String>(0))? {
            for tag in json_list(&tags?) {
                *counts.entry(tag).or_default() += 1;
            }
        }
        let mut tags: Vec<(String, usize)> = counts.into_iter().collect();
        tags.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
        Ok(tags.into_iter().map(|(t, _)| t).collect())
    }

    pub fn set_status(&self, id: i64, status: NoteStatus, error: Option<&str>) -> Result<()> {
        self.conn()?.execute(
            "UPDATE notes SET status = ?2, error = ?3 WHERE id = ?1",
            params![id, status.as_str(), error],
        )?;
        Ok(())
    }

    pub fn set_template(&self, id: i64, template: NoteTemplate) -> Result<()> {
        self.conn()?.execute(
            "UPDATE notes SET template = ?2 WHERE id = ?1",
            params![id, template.as_str()],
        )?;
        Ok(())
    }

    pub fn set_duration(&self, id: i64, duration_ms: i64) -> Result<()> {
        self.conn()?.execute(
            "UPDATE notes SET duration_ms = ?2 WHERE id = ?1",
            params![id, duration_ms],
        )?;
        Ok(())
    }

    pub fn set_transcript(&self, id: i64, transcript: &str) -> Result<()> {
        self.conn()?.execute(
            "UPDATE notes SET transcript = ?2 WHERE id = ?1",
            params![id, transcript],
        )?;
        Ok(())
    }

    /// Where the note's file is in the sync folder, once filed.
    pub fn set_place(&self, id: i64, place: Option<&str>) -> Result<()> {
        self.conn()?.execute(
            "UPDATE notes SET place = ?2 WHERE id = ?1",
            params![id, place],
        )?;
        Ok(())
    }

    /// Inbox files with a suggestion waiting, newest first.
    pub fn inbox_files(&self) -> Result<Vec<InboxFile>> {
        let conn = self.conn()?;
        let mut stmt = conn.prepare(
            "SELECT name, size, modified_at, filing FROM inbox_files \
             WHERE left_alone = 0 AND filing IS NOT NULL ORDER BY modified_at DESC, name",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, i64>(1)?,
                row.get::<_, i64>(2)?,
                row.get::<_, String>(3)?,
            ))
        })?;
        let mut files = Vec::new();
        for row in rows {
            let (name, size, modified_at, filing) = row?;
            if let Ok(filing) = serde_json::from_str(&filing) {
                files.push(InboxFile {
                    name,
                    size,
                    modified_at,
                    filing,
                });
            }
        }
        Ok(files)
    }

    /// Every inbox file looked at so far, suggested or left alone, by name,
    /// with the size and change time it had then.
    pub fn inbox_seen(&self) -> Result<std::collections::HashMap<String, (i64, i64)>> {
        let conn = self.conn()?;
        let mut stmt = conn.prepare("SELECT name, size, modified_at FROM inbox_files")?;
        let rows = stmt.query_map([], |row| Ok((row.get(0)?, (row.get(1)?, row.get(2)?))))?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    /// Keeps the suggestion for an inbox file (and looks at it afresh).
    pub fn put_inbox_file(&self, file: &InboxFile) -> Result<()> {
        self.conn()?.execute(
            "INSERT INTO inbox_files (name, size, modified_at, filing, left_alone) \
             VALUES (?1, ?2, ?3, ?4, 0) \
             ON CONFLICT(name) DO UPDATE SET size = ?2, modified_at = ?3, filing = ?4, \
             left_alone = 0",
            params![
                file.name,
                file.size,
                file.modified_at,
                serde_json::to_string(&file.filing)?
            ],
        )?;
        Ok(())
    }

    /// The user wants the file left in the inbox; it isn't suggested again
    /// unless it changes.
    pub fn leave_inbox_file(&self, name: &str) -> Result<()> {
        self.conn()?.execute(
            "UPDATE inbox_files SET left_alone = 1, filing = NULL WHERE name = ?1",
            params![name],
        )?;
        Ok(())
    }

    /// Forgets an inbox file, once it's filed or gone.
    pub fn forget_inbox_file(&self, name: &str) -> Result<()> {
        self.conn()?
            .execute("DELETE FROM inbox_files WHERE name = ?1", params![name])?;
        Ok(())
    }

    /// The filing suggestion waiting for the user, or none.
    pub fn set_filing(&self, id: i64, filing: Option<&Filing>) -> Result<()> {
        let json = filing.map(serde_json::to_string).transpose()?;
        self.conn()?.execute(
            "UPDATE notes SET filing = ?2 WHERE id = ?1",
            params![id, json],
        )?;
        Ok(())
    }

    /// Saves what processing produced and marks the note ready.
    pub fn finish(&self, id: i64, title: &str, body: &str, unverified: &[String]) -> Result<()> {
        self.conn()?.execute(
            "UPDATE notes SET title = ?2, body = ?3, warnings = ?4, status = 'ready', error = NULL \
             WHERE id = ?1",
            params![id, title, body, serde_json::to_string(unverified)?],
        )?;
        Ok(())
    }

    /// A finished note made in Marshmemos Web, kept with the time it was made.
    pub fn insert_web_note(&self, note: &WebNote) -> Result<Note> {
        let folder = format!("{}-{}-web", note.created_at, kind_str(note.kind));
        std::fs::create_dir_all(self.folder(&folder))?;
        let conn = self.conn()?;
        conn.execute(
            "INSERT INTO notes (kind, created_at, duration_ms, title, body, transcript, tags, \
             status, folder, template) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'ready', ?8, 'standard')",
            params![
                kind_str(note.kind),
                note.created_at,
                note.duration_secs.saturating_mul(1000) as i64,
                note.title.trim(),
                note.body,
                note.transcript,
                serde_json::to_string(&clean_tags(&note.tags))?,
                folder
            ],
        )?;
        let id = conn.last_insert_rowid();
        self.get(id)?.ok_or_else(|| anyhow!("note {id} vanished"))
    }

    /// The note made in the same second with the same transcript: a web note
    /// that was already brought in, saved into the folder again.
    pub fn find_same(&self, created_at: i64, transcript: &str) -> Result<Option<i64>> {
        Ok(self
            .conn()?
            .query_row(
                "SELECT id FROM notes WHERE created_at / 1000 = ?1 AND transcript = ?2 LIMIT 1",
                params![created_at.div_euclid(1000), transcript],
                |row| row.get(0),
            )
            .optional()?)
    }

    /// The user's edits.
    pub fn update(&self, id: i64, title: &str, body: &str, tags: &[String]) -> Result<()> {
        let tags = clean_tags(tags);
        let changed = self.conn()?.execute(
            "UPDATE notes SET title = ?2, body = ?3, tags = ?4 WHERE id = ?1",
            params![id, title.trim(), body, serde_json::to_string(&tags)?],
        )?;
        if changed == 0 {
            return Err(anyhow!("there is no note {id}"));
        }
        Ok(())
    }

    /// Deletes the note and its audio.
    pub fn delete(&self, id: i64) -> Result<()> {
        if let Some(dir) = self.folder_of(id)? {
            if dir.starts_with(&self.root) && dir != self.root {
                if let Err(e) = std::fs::remove_dir_all(&dir) {
                    if e.kind() != std::io::ErrorKind::NotFound {
                        return Err(e.into());
                    }
                }
            }
        }
        self.conn()?
            .execute("DELETE FROM notes WHERE id = ?1", params![id])?;
        Ok(())
    }

    /// Notes left mid-way by a crash or quit: a recording becomes a note to
    /// process (its audio is on disk), so nothing recorded is lost.
    pub fn interrupted(&self) -> Result<Vec<i64>> {
        let conn = self.conn()?;
        let mut stmt =
            conn.prepare("SELECT id FROM notes WHERE status IN ('recording', 'processing')")?;
        let ids = stmt
            .query_map([], |r| r.get::<_, i64>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(ids)
    }
}

impl NoteSource for NotesStore {
    fn list(&self, filter: &NoteFilter) -> Result<Vec<NoteExport>, String> {
        let query = NoteQuery {
            search: filter.query.clone(),
            tag: filter.tag.clone(),
            kind: filter.kind,
            limit: Some(filter.limit as u32),
        };
        NotesStore::list(self, &query)
            .map(|notes| {
                notes
                    .iter()
                    .filter(|n| n.status == NoteStatus::Ready)
                    .map(Note::export)
                    .collect()
            })
            .map_err(|e| e.to_string())
    }

    fn get(&self, id: i64) -> Result<Option<NoteExport>, String> {
        NotesStore::get(self, id)
            .map(|n| n.map(|n| n.export()))
            .map_err(|e| e.to_string())
    }
}

/// `marshmemos --mcp`: serves notes to an AI assistant over stdio until stdin
/// closes. Returns the process exit code.
pub fn run_mcp_server() -> i32 {
    use std::io::{BufRead, Write};
    let Some(dir) = default_data_dir() else {
        eprintln!("marshmemos --mcp: can't find the app's data directory");
        return 2;
    };
    let store = match NotesStore::open(&dir) {
        Ok(store) => store,
        Err(e) => {
            eprintln!("marshmemos --mcp: {e}");
            return 2;
        }
    };
    let version = env!("CARGO_PKG_VERSION");
    let stdin = std::io::stdin();
    let mut stdout = std::io::stdout().lock();
    for line in stdin.lock().lines() {
        let Ok(line) = line else { break };
        if let Some(reply) = marshmemos_core::mcp::handle_line(&store, &line, version) {
            if writeln!(stdout, "{reply}")
                .and_then(|()| stdout.flush())
                .is_err()
            {
                break;
            }
        }
    }
    0
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_store() -> (NotesStore, PathBuf) {
        let dir = std::env::temp_dir().join(format!(
            "t2m-notes-{}-{}",
            std::process::id(),
            chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default()
        ));
        (NotesStore::open(&dir).unwrap(), dir)
    }

    #[test]
    fn creates_searches_updates_and_deletes() {
        let (store, dir) = temp_store();
        let (meeting, folder) = store
            .create(
                NoteKind::Meeting,
                NoteTemplate::Standard,
                NoteStatus::Recording,
            )
            .unwrap();
        assert!(folder.is_dir());
        assert_eq!(meeting.status, NoteStatus::Recording);
        std::fs::write(folder.join("others.wav"), b"x").unwrap();

        store
            .set_transcript(meeting.id, "[00:00] Others: the budget is approved")
            .unwrap();
        store
            .finish(
                meeting.id,
                "Budget review",
                "## Decisions\n- Approved.",
                &["5000".into()],
            )
            .unwrap();
        store
            .update(
                meeting.id,
                " Budget review ",
                "## Decisions\n- Approved.",
                &["#Finance".into(), "finance".into(), "Q4 plans".into()],
            )
            .unwrap();
        let (_voice, _) = store
            .create(NoteKind::Voice, NoteTemplate::Standard, NoteStatus::Ready)
            .unwrap();

        let found = store
            .list(&NoteQuery {
                search: Some("budget approved".into()),
                ..Default::default()
            })
            .unwrap();
        assert_eq!(found.len(), 1);
        let note = &found[0];
        assert_eq!(
            note.tags,
            vec!["finance".to_string(), "q4-plans".to_string()]
        );
        assert_eq!(note.unverified_numbers, vec!["5000".to_string()]);
        assert_eq!(note.audio.len(), 1);
        assert_eq!(note.audio[0].speaker, Speaker::Others);

        let by_tag = store
            .list(&NoteQuery {
                tag: Some("finance".into()),
                ..Default::default()
            })
            .unwrap();
        assert_eq!(by_tag.len(), 1);
        let meetings = store
            .list(&NoteQuery {
                kind: Some(NoteKind::Meeting),
                ..Default::default()
            })
            .unwrap();
        assert_eq!(meetings.len(), 1);
        assert_eq!(store.list(&NoteQuery::default()).unwrap().len(), 2);
        assert_eq!(store.tags().unwrap(), vec!["finance", "q4-plans"]);

        // The MCP view only shows finished notes.
        let mcp = NoteSource::list(
            &store,
            &NoteFilter {
                limit: 10,
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(mcp.len(), 2);

        store.delete(meeting.id).unwrap();
        assert!(!folder.exists());
        assert!(store.get(meeting.id).unwrap().is_none());
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn finds_interrupted_notes() {
        let (store, dir) = temp_store();
        let (a, _) = store
            .create(
                NoteKind::Meeting,
                NoteTemplate::Standard,
                NoteStatus::Recording,
            )
            .unwrap();
        let (b, _) = store
            .create(NoteKind::Voice, NoteTemplate::Standard, NoteStatus::Ready)
            .unwrap();
        store
            .set_status(b.id, NoteStatus::Processing, None)
            .unwrap();
        let (_c, _) = store
            .create(NoteKind::Voice, NoteTemplate::Standard, NoteStatus::Ready)
            .unwrap();
        assert_eq!(store.interrupted().unwrap(), vec![a.id, b.id]);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn keeps_inbox_suggestions_until_filed_or_left() {
        let (store, dir) = temp_store();
        let file = |name: &str, modified_at| InboxFile {
            name: name.to_string(),
            size: 10,
            modified_at,
            filing: Filing {
                folders: vec!["03 Reference".into()],
                name: format!("2026 {name}"),
            },
        };
        store.put_inbox_file(&file("old.pdf", 1)).unwrap();
        store.put_inbox_file(&file("new.docx", 2)).unwrap();
        let names = |store: &NotesStore| -> Vec<String> {
            store
                .inbox_files()
                .unwrap()
                .into_iter()
                .map(|f| f.name)
                .collect()
        };
        assert_eq!(names(&store), ["new.docx", "old.pdf"]);

        store.leave_inbox_file("old.pdf").unwrap();
        assert_eq!(names(&store), ["new.docx"]);
        // Left alone, but still known, so it isn't suggested again.
        assert_eq!(store.inbox_seen().unwrap().get("old.pdf"), Some(&(10, 1)));

        // Changed, it's suggested again.
        store.put_inbox_file(&file("old.pdf", 3)).unwrap();
        assert_eq!(names(&store), ["old.pdf", "new.docx"]);

        store.forget_inbox_file("new.docx").unwrap();
        assert_eq!(names(&store), ["old.pdf"]);
        assert!(!store.inbox_seen().unwrap().contains_key("new.docx"));
        let _ = std::fs::remove_dir_all(dir);
    }
}
