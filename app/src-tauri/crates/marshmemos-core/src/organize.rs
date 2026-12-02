//! Filing notes and files the way a tidy drive is kept: a few numbered areas
//! at the top (`01 Personal`, `02 Work`, ... `99 Archive`), a numbered folder
//! per project inside them, at most five levels deep, and names that start
//! with a date (as precise as the thing needs) and end with a keyword saying
//! what it is, so a project's name plus that keyword finds it.
//!
//! Things are filed where they'll be used, not by type: a project's meeting
//! notes go in that project's folder, not in a "meetings" folder. The model
//! suggests the area, project and name; this module holds it to the system,
//! numbering new folders after the ones already there and reusing existing
//! ones, so the person only has to accept.

use crate::prompt::ChatPrompt;
use serde::{Deserialize, Serialize};

/// The top level, most-used first. 99 is always the archive.
pub const AREAS: [&str; 6] = [
    "01 Personal",
    "02 Work",
    "03 Reference",
    "04 Quick share",
    "05 Backups",
    "99 Archive",
];

/// Words a name ends with to say what the file is.
pub const KEYWORDS: [&str; 10] = [
    "meeting notes",
    "minutes",
    "notes",
    "doc",
    "briefing",
    "slides",
    "form",
    "sheet",
    "invoice",
    "receipt",
];

/// Folders below the top, at most: area, project and one more level, leaving
/// room for people's own folders inside within the five-level limit.
const MAX_NEW_DEPTH: usize = 3;
const MAX_NAME: usize = 120;
const EXCERPT_WORDS: usize = 300;

/// How much of the date a name starts with.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DatePrecision {
    /// `2026-12-01`: meetings, events, receipts.
    Day,
    /// `2026 Dec`: monthly things.
    Month,
    /// `2026 Q4`: quarterly plans and reviews.
    Quarter,
    /// `2026`: yearly budgets and plans.
    Year,
    /// No date: timeless references, sorted by name.
    None,
}

/// Where something goes and what it's called.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct Filing {
    /// Folders from the top, each numbered: `["02 Work", "01 Maple Court HOA"]`.
    pub folders: Vec<String>,
    /// The name without its extension:
    /// `2026-12-01 Maple Court HOA board meeting minutes`.
    pub name: String,
}

impl Filing {
    /// The path from the top, with `/` between folders.
    pub fn path(&self, extension: &str) -> String {
        let mut parts = self.folders.clone();
        parts.push(format!("{}.{extension}", self.name));
        parts.join("/")
    }
}

/// What's being filed.
pub struct Item<'a> {
    /// "meeting", "voice note", "pdf", "document", "slides", "spreadsheet",
    /// "image" or "file".
    pub kind: &'a str,
    /// A note's title, or a file's name without its extension.
    pub title: &'a str,
    /// Milliseconds since the Unix epoch, UTC.
    pub created_at: i64,
    pub tags: &'a [String],
    /// What it says, or the start of it.
    pub text: &'a str,
}

const SYSTEM: &str = "\
You file notes and documents into a numbered folder system. Reply with one JSON object only.

The top-level areas:
- Personal: life admin, home, family, health, money, ideas, journaling.
- Work: jobs, clients, projects, and committees or boards the person serves on.
- Reference: things looked up again and again: templates, manuals, membership cards, how-tos.
- Quick share: a copy made only to share with someone.
- Backups: copies kept for safety.
- Archive: outdated or finished things kept just in case.

Rules:
- File by where it will be used, not by type: a project's meeting notes go in that project's folder, never in a \"meetings\" folder.
- Reuse an existing project folder when it fits; write its name exactly as listed, without its number.
- A project is a named thing the person works on or belongs to (a client, a building, a course, a committee). Leave it empty when there isn't one.
- name: a few words saying what it is, including the project's name, in the item's language. No date and no file-type word: those are added.
- keyword: one of: meeting notes, minutes, notes, doc, briefing, slides, form, sheet, invoice, receipt.
- date: \"day\" for meetings, events, receipts and anything tied to one day; \"month\" for monthly things; \"quarter\" for quarterly plans and reviews; \"year\" for yearly budgets and plans; \"none\" for timeless references.

Reply like this:
{\"area\": \"Work\", \"project\": \"Maple Court HOA\", \"subfolder\": \"\", \"name\": \"Maple Court HOA board meeting\", \"keyword\": \"minutes\", \"date\": \"day\"}";

/// A prompt asking where `item` goes, given the folders already in use
/// (paths from the top, such as `02 Work/01 Maple Court HOA`).
pub fn filing_prompt(item: &Item, folders: &[String]) -> ChatPrompt {
    let excerpt: Vec<&str> = item.text.split_whitespace().take(EXCERPT_WORDS).collect();
    let mut user = format!(
        "<item kind=\"{}\" date=\"{}\">\n<title>{}</title>\n",
        item.kind,
        day(item.created_at),
        item.title.trim()
    );
    if !item.tags.is_empty() {
        user.push_str(&format!("<tags>{}</tags>\n", item.tags.join(", ")));
    }
    user.push_str(&format!(
        "<text>\n{}\n</text>\n</item>\n",
        excerpt.join(" ")
    ));
    let projects: Vec<&String> = folders.iter().filter(|f| f.contains('/')).collect();
    if projects.is_empty() {
        user.push_str("<folders>none yet</folders>");
    } else {
        user.push_str("<folders>\n");
        for folder in projects.iter().take(200) {
            user.push_str(&format!("{folder}\n"));
        }
        user.push_str("</folders>");
    }
    ChatPrompt {
        system: SYSTEM.to_string(),
        user,
    }
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Reply {
    area: String,
    project: String,
    subfolder: String,
    name: String,
    keyword: String,
    date: String,
}

/// The model's answer, held to the system: a known area, existing folders
/// reused, new ones numbered after them, and the name dated and keyworded.
/// None when the answer isn't usable; [`fallback_filing`] then decides.
pub fn parse_filing(reply: &str, item: &Item, folders: &[String]) -> Option<Filing> {
    let start = reply.find('{')?;
    let end = reply.rfind('}')?;
    let reply: Reply = serde_json::from_str(reply.get(start..=end)?).ok()?;
    let area = area_named(&reply.area)?;
    let precision = match reply.date.trim().to_lowercase().as_str() {
        "day" => DatePrecision::Day,
        "month" => DatePrecision::Month,
        "quarter" => DatePrecision::Quarter,
        "year" => DatePrecision::Year,
        "none" => DatePrecision::None,
        _ => default_precision(item.kind),
    };
    let keyword = known_keyword(&reply.keyword).unwrap_or_else(|| default_keyword(item));
    let name = if reply.name.trim().is_empty() {
        item.title
    } else {
        reply.name.as_str()
    };
    Some(build(
        area,
        &[reply.project.as_str(), reply.subfolder.as_str()],
        name,
        keyword,
        precision,
        item,
        folders,
    ))
}

/// Where `item` goes without a model: meetings under Work, voice notes under
/// Personal, files under Reference, in the folder of their first tag when it
/// names a project.
pub fn fallback_filing(item: &Item, folders: &[String]) -> Filing {
    let tagged = |word: &str| item.tags.iter().any(|t| t.eq_ignore_ascii_case(word));
    let area = if tagged("work") {
        "02 Work"
    } else if tagged("personal") {
        "01 Personal"
    } else {
        match item.kind {
            "meeting" => "02 Work",
            "voice note" => "01 Personal",
            _ => "03 Reference",
        }
    };
    let project = item
        .tags
        .iter()
        .find(|t| !["work", "personal", "todo"].contains(&t.to_lowercase().as_str()))
        .map(String::as_str)
        .unwrap_or("");
    build(
        area,
        &[project],
        item.title,
        default_keyword(item),
        default_precision(item.kind),
        item,
        folders,
    )
}

fn build(
    area: &'static str,
    below: &[&str],
    name: &str,
    keyword: &str,
    precision: DatePrecision,
    item: &Item,
    folders: &[String],
) -> Filing {
    let mut path = vec![area.to_string()];
    let mut project = String::new();
    for wanted in below.iter().take(MAX_NEW_DEPTH - 1) {
        let wanted = clean(wanted);
        if wanted.is_empty() {
            break;
        }
        let parent = path.join("/");
        let folder = numbered(&children(folders, &parent), &wanted);
        if project.is_empty() {
            // Spelled as the folder is, when it already exists.
            project = unnumbered(&folder).to_string();
        }
        path.push(folder);
    }
    Filing {
        folders: path,
        name: file_name(item.created_at, precision, name, &project, keyword),
    }
}

/// A file's name: `[date] [name, with the project's] [keyword]`.
pub fn file_name(
    created_at: i64,
    precision: DatePrecision,
    name: &str,
    project: &str,
    keyword: &str,
) -> String {
    let mut name = clean(&strip_date(name));
    if !project.is_empty() && !name.to_lowercase().contains(&project.to_lowercase()) {
        name = format!("{project} {name}");
    }
    let lower = name.to_lowercase();
    if !keyword.is_empty() && !lower.ends_with(&keyword.to_lowercase()) {
        name = format!("{name} {keyword}");
    }
    let date = date_prefix(created_at, precision);
    let full = if date.is_empty() {
        name
    } else {
        format!("{date} {name}")
    };
    let mut cut: String = full.chars().take(MAX_NAME).collect();
    while cut.ends_with([' ', '.']) {
        cut.pop();
    }
    cut
}

fn date_prefix(created_at: i64, precision: DatePrecision) -> String {
    let (year, month, d) = civil(created_at);
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    match precision {
        DatePrecision::Day => format!("{year}-{month:02}-{d:02}"),
        DatePrecision::Month => format!("{year} {}", MONTHS[(month - 1) as usize]),
        DatePrecision::Quarter => format!("{year} Q{}", (month - 1) / 3 + 1),
        DatePrecision::Year => year.to_string(),
        DatePrecision::None => String::new(),
    }
}

fn day(created_at: i64) -> String {
    date_prefix(created_at, DatePrecision::Day)
}

/// The UTC date of `ms` since the epoch (Howard Hinnant's civil_from_days).
fn civil(ms: i64) -> (i64, u32, u32) {
    let days = ms.div_euclid(86_400_000);
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    let y = yoe + era * 400 + i64::from(m <= 2);
    (y, m, d)
}

/// Drops a date the model or a file name already put at the start, since the
/// filing adds its own.
fn strip_date(name: &str) -> String {
    let trimmed = name.trim();
    let bytes = trimmed.as_bytes();
    let dated = bytes.len() > 10
        && bytes[..4].iter().all(u8::is_ascii_digit)
        && bytes[4] == b'-'
        && bytes[5..7].iter().all(u8::is_ascii_digit)
        && bytes[7] == b'-'
        && bytes[8..10].iter().all(u8::is_ascii_digit);
    if dated {
        trimmed[10..]
            .trim_start_matches([' ', '-', '_'])
            .to_string()
    } else {
        trimmed.to_string()
    }
}

/// Safe in a file or folder name on every system: no path characters, one
/// space between words, no leading or trailing dots.
pub fn clean(name: &str) -> String {
    let kept: String = name
        .chars()
        .map(|c| {
            if matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || c.is_control() {
                ' '
            } else {
                c
            }
        })
        .collect();
    kept.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .trim_matches(['.', ' '])
        .chars()
        .take(MAX_NAME)
        .collect()
}

/// A folder's name without its number: `01 Maple Court HOA` is `Maple Court HOA`.
pub fn unnumbered(folder: &str) -> &str {
    let bytes = folder.as_bytes();
    if bytes.len() > 3 && bytes[0].is_ascii_digit() && bytes[1].is_ascii_digit() && bytes[2] == b' '
    {
        &folder[3..]
    } else {
        folder
    }
}

fn number_of(folder: &str) -> Option<u32> {
    let bytes = folder.as_bytes();
    (bytes.len() > 3 && bytes[0].is_ascii_digit() && bytes[1].is_ascii_digit() && bytes[2] == b' ')
        .then(|| folder[..2].parse().ok())
        .flatten()
}

/// The folders directly inside `parent`, from paths relative to the top.
fn children<'a>(folders: &'a [String], parent: &str) -> Vec<&'a str> {
    let prefix = format!("{parent}/");
    let mut out: Vec<&str> = folders
        .iter()
        .filter_map(|f| f.strip_prefix(&prefix))
        .map(|rest| rest.split('/').next().unwrap_or(rest))
        .collect();
    out.sort_unstable();
    out.dedup();
    out
}

/// The existing folder named `wanted` (whatever its number), or a new one
/// numbered after the others; 99 stays for the archive.
fn numbered(siblings: &[&str], wanted: &str) -> String {
    if let Some(existing) = siblings
        .iter()
        .find(|s| unnumbered(s).eq_ignore_ascii_case(wanted))
    {
        return (*existing).to_string();
    }
    let next = siblings
        .iter()
        .filter_map(|s| number_of(s))
        .filter(|n| *n < 99)
        .max()
        .map_or(1, |n| n + 1)
        .min(98);
    format!("{next:02} {wanted}")
}

fn area_named(name: &str) -> Option<&'static str> {
    let wanted = unnumbered(name.trim()).to_lowercase();
    AREAS
        .iter()
        .find(|a| unnumbered(a).to_lowercase() == wanted)
        .copied()
}

fn known_keyword(keyword: &str) -> Option<&'static str> {
    let wanted = keyword.trim().to_lowercase();
    KEYWORDS.iter().find(|k| **k == wanted).copied()
}

fn default_keyword(item: &Item) -> &'static str {
    let title = item.title.to_lowercase();
    match item.kind {
        "meeting" if title.contains("minutes") => "minutes",
        "meeting" => "meeting notes",
        "voice note" => "notes",
        "slides" => "slides",
        "spreadsheet" => "sheet",
        // A photo or scan keeps its name; none of the keywords fit it.
        "image" => "",
        _ if title.contains("invoice") => "invoice",
        _ if title.contains("receipt") => "receipt",
        _ if title.contains("form") => "form",
        _ => "doc",
    }
}

fn default_precision(kind: &str) -> DatePrecision {
    match kind {
        "meeting" | "voice note" => DatePrecision::Day,
        _ => DatePrecision::Year,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // 2026-12-01 21:09 UTC.
    const DEC_1: i64 = 1_796_159_340_000;

    fn item<'a>(kind: &'a str, title: &'a str, tags: &'a [String]) -> Item<'a> {
        Item {
            kind,
            title,
            created_at: DEC_1,
            tags,
            text: "The board approved the roof repair bid.",
        }
    }

    fn folders() -> Vec<String> {
        [
            "01 Personal",
            "02 Work",
            "02 Work/01 Maple Court HOA",
            "02 Work/02 Acme redesign",
            "02 Work/99 Archive",
            "99 Archive",
        ]
        .map(String::from)
        .to_vec()
    }

    #[test]
    fn reuses_an_existing_project_folder() {
        let reply = r#"{"area": "Work", "project": "maple court hoa", "subfolder": "",
            "name": "Board meeting", "keyword": "minutes", "date": "day"}"#;
        let filing = parse_filing(reply, &item("meeting", "x", &[]), &folders()).unwrap();
        assert_eq!(filing.folders, ["02 Work", "01 Maple Court HOA"]);
        assert_eq!(
            filing.name,
            "2026-12-01 Maple Court HOA Board meeting minutes"
        );
        assert_eq!(
            filing.path("md"),
            "02 Work/01 Maple Court HOA/2026-12-01 Maple Court HOA Board meeting minutes.md"
        );
    }

    #[test]
    fn numbers_a_new_project_after_the_others_but_never_99() {
        let reply = r#"{"area": "02 Work", "project": "Riverside school", "name": "Riverside school parents evening", "keyword": "notes", "date": "day"}"#;
        let filing = parse_filing(reply, &item("meeting", "x", &[]), &folders()).unwrap();
        assert_eq!(filing.folders, ["02 Work", "03 Riverside school"]);
        assert_eq!(
            filing.name,
            "2026-12-01 Riverside school parents evening notes"
        );
    }

    #[test]
    fn dates_as_precisely_as_the_thing_needs() {
        let name = |p| file_name(DEC_1, p, "Budget", "", "sheet");
        assert_eq!(name(DatePrecision::Day), "2026-12-01 Budget sheet");
        assert_eq!(name(DatePrecision::Month), "2026 Dec Budget sheet");
        assert_eq!(name(DatePrecision::Quarter), "2026 Q4 Budget sheet");
        assert_eq!(name(DatePrecision::Year), "2026 Budget sheet");
        assert_eq!(name(DatePrecision::None), "Budget sheet");
    }

    #[test]
    fn adds_the_project_and_keyword_once() {
        assert_eq!(
            file_name(DEC_1, DatePrecision::None, "QBR slides", "QBR", "slides"),
            "QBR slides"
        );
        assert_eq!(
            file_name(
                DEC_1,
                DatePrecision::Day,
                "2026-11-30 kickoff",
                "Acme",
                "meeting notes"
            ),
            "2026-12-01 Acme kickoff meeting notes"
        );
    }

    #[test]
    fn refuses_an_unknown_area_and_falls_back() {
        let reply =
            r#"{"area": "Hobbies", "project": "", "name": "x", "keyword": "doc", "date": "none"}"#;
        assert!(parse_filing(reply, &item("voice note", "x", &[]), &folders()).is_none());
        assert!(parse_filing(
            "I'd put it in Work.",
            &item("voice note", "x", &[]),
            &folders()
        )
        .is_none());
    }

    #[test]
    fn unknown_keywords_and_dates_take_the_item_defaults() {
        let reply = r#"{"area": "Personal", "name": "Gift ideas for Sam", "keyword": "list", "date": "soon"}"#;
        let filing = parse_filing(reply, &item("voice note", "x", &[]), &folders()).unwrap();
        assert_eq!(filing.folders, ["01 Personal"]);
        assert_eq!(filing.name, "2026-12-01 Gift ideas for Sam notes");
    }

    #[test]
    fn falls_back_to_kind_and_first_tag() {
        let tags = vec!["work".to_string(), "Acme redesign".to_string()];
        let filing = fallback_filing(&item("meeting", "Weekly sync", &tags), &folders());
        assert_eq!(filing.folders, ["02 Work", "02 Acme redesign"]);
        assert_eq!(
            filing.name,
            "2026-12-01 Acme redesign Weekly sync meeting notes"
        );
        let filing = fallback_filing(&item("pdf", "Gym membership card", &[]), &folders());
        assert_eq!(filing.folders, ["03 Reference"]);
        assert_eq!(filing.name, "2026 Gym membership card doc");
        let filing = fallback_filing(&item("image", "Roof leak photo", &[]), &folders());
        assert_eq!(filing.name, "2026 Roof leak photo");
    }

    #[test]
    fn names_are_safe_everywhere() {
        assert_eq!(clean("  Q3: plan/review?  "), "Q3 plan review");
        assert_eq!(clean("..hidden."), "hidden");
        assert_eq!(unnumbered("07 Taxes"), "Taxes");
        assert_eq!(unnumbered("2026 Taxes"), "2026 Taxes");
    }

    #[test]
    fn dates_are_utc_days() {
        assert_eq!(day(0), "1970-01-01");
        assert_eq!(day(DEC_1), "2026-12-01");
        assert_eq!(day(951_782_400_000), "2000-02-29");
    }

    #[test]
    fn the_prompt_lists_project_folders_only() {
        let prompt = filing_prompt(&item("meeting", "Board meeting", &[]), &folders());
        assert!(prompt.user.contains("02 Work/01 Maple Court HOA"));
        assert!(!prompt.user.contains("\n01 Personal\n"));
        assert!(prompt.user.contains("date=\"2026-12-01\""));
    }
}
