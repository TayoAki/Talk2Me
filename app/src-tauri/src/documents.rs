//! What a file dropped in the sync folder's inbox is and what it says, so the
//! organizer can suggest where it goes. Reads Word, PowerPoint and Excel files
//! (and their OpenDocument cousins), PDFs, and plain text; anything else is
//! known by its name alone. Never reads more than a few megabytes of a file.

use flate2::read::ZlibDecoder;
use std::io::Read;
use std::path::Path;

/// How much text is kept: the organizer only reads the start.
const MAX_TEXT: usize = 6_000;
/// How much of a file, or of one part inside it, is read.
const MAX_READ: u64 = 8 * 1024 * 1024;
/// How many compressed PDF streams are opened before giving up.
const MAX_PDF_STREAMS: usize = 60;

/// A file in the inbox, as the organizer sees it.
#[derive(Debug, Default, PartialEq)]
pub struct Document {
    /// `organize::Item::kind`: "pdf", "document", "slides", "spreadsheet",
    /// "image" or "file".
    pub kind: &'static str,
    /// Its name without the extension, underscores as spaces.
    pub title: String,
    /// The start of what it says, when that could be read.
    pub text: String,
}

/// Reads `path`. Never fails: a file that can't be read is still a file
/// with a name.
pub fn read(path: &Path) -> Document {
    let extension = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or_default()
        .to_lowercase();
    let title = path
        .file_stem()
        .map(|s| s.to_string_lossy().replace('_', " ").trim().to_string())
        .unwrap_or_default();
    let (kind, text) = match extension.as_str() {
        "pdf" => ("pdf", read_bytes(path).map(|b| pdf_text(&b))),
        "docx" | "docm" | "dotx" => (
            "document",
            zip_text(path, |n| {
                n == "word/document.xml" || n == "docProps/core.xml"
            }),
        ),
        "pptx" | "pptm" => (
            "slides",
            zip_text(path, |n| {
                (n.starts_with("ppt/slides/slide") && n.ends_with(".xml"))
                    || n == "docProps/core.xml"
            }),
        ),
        "xlsx" | "xlsm" => (
            "spreadsheet",
            zip_text(path, |n| {
                n == "xl/sharedStrings.xml" || n == "docProps/core.xml"
            }),
        ),
        "odt" | "ott" => ("document", zip_text(path, |n| n == "content.xml")),
        "odp" => ("slides", zip_text(path, |n| n == "content.xml")),
        "ods" => ("spreadsheet", zip_text(path, |n| n == "content.xml")),
        "csv" | "tsv" => ("spreadsheet", plain_text(path)),
        "txt" | "md" | "markdown" | "text" | "json" | "log" => ("document", plain_text(path)),
        "html" | "htm" => ("document", plain_text(path).map(|t| xml_text(&t))),
        "rtf" => ("document", plain_text(path).map(|t| rtf_text(&t))),
        "doc" | "pages" => ("document", None),
        "ppt" | "key" => ("slides", None),
        "xls" | "numbers" => ("spreadsheet", None),
        "jpg" | "jpeg" | "png" | "heic" | "heif" | "gif" | "webp" | "tif" | "tiff" | "bmp"
        | "svg" => ("image", None),
        _ => ("file", None),
    };
    Document {
        kind,
        title,
        text: text.map(|t| squeeze(&t)).unwrap_or_default(),
    }
}

fn read_bytes(path: &Path) -> Option<Vec<u8>> {
    let mut bytes = Vec::new();
    std::fs::File::open(path)
        .ok()?
        .take(MAX_READ)
        .read_to_end(&mut bytes)
        .ok()?;
    Some(bytes)
}

fn plain_text(path: &Path) -> Option<String> {
    let bytes = read_bytes(path)?;
    let start = &bytes[..bytes.len().min(MAX_TEXT * 4)];
    Some(String::from_utf8_lossy(start).into_owned())
}

/// The text of the parts of a zipped Office or OpenDocument file that `want`
/// picks, in order (slide 2 before slide 10).
fn zip_text(path: &Path, want: impl Fn(&str) -> bool) -> Option<String> {
    let file = std::fs::File::open(path).ok()?;
    let mut archive = zip::ZipArchive::new(file).ok()?;
    let mut names: Vec<String> = archive
        .file_names()
        .filter(|n| want(n))
        .map(str::to_string)
        .collect();
    // The title and subject first, then the parts in their numbered order.
    names.sort_by_key(|n| (!n.starts_with("docProps"), n.len(), n.clone()));
    let mut text = String::new();
    for name in names {
        let Ok(part) = archive.by_name(&name) else {
            continue;
        };
        let mut xml = String::new();
        if part.take(MAX_READ).read_to_string(&mut xml).is_err() {
            continue;
        }
        text.push_str(&xml_text(&xml));
        text.push('\n');
        if text.len() > MAX_TEXT {
            break;
        }
    }
    Some(text)
}

/// The words in XML or HTML: tags dropped, a break where a paragraph, cell or
/// slide shape ends, and the common entities decoded.
fn xml_text(xml: &str) -> String {
    let mut out = String::with_capacity(xml.len() / 4);
    let mut rest = xml;
    while let Some(open) = rest.find('<') {
        out.push_str(&decode_entities(&rest[..open]));
        let Some(close) = rest[open..].find('>') else {
            rest = "";
            break;
        };
        let tag = &rest[open + 1..open + close];
        let name = tag
            .trim_start_matches('/')
            .split([' ', '/', '\t', '\n'])
            .next()
            .unwrap_or_default();
        let local = name.rsplit(':').next().unwrap_or(name);
        if matches!(
            local,
            "p" | "br"
                | "tab"
                | "si"
                | "c"
                | "h"
                | "li"
                | "div"
                | "tr"
                | "td"
                | "title"
                | "subject"
                | "description"
        ) {
            out.push(' ');
        }
        rest = &rest[open + close + 1..];
    }
    out.push_str(&decode_entities(rest));
    out
}

fn decode_entities(text: &str) -> String {
    if !text.contains('&') {
        return text.to_string();
    }
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(at) = rest.find('&') {
        out.push_str(&rest[..at]);
        let after = &rest[at + 1..];
        let Some(end) = after.find(';').filter(|e| *e <= 8) else {
            out.push('&');
            rest = after;
            continue;
        };
        let entity = &after[..end];
        let decoded = match entity {
            "amp" => Some('&'),
            "lt" => Some('<'),
            "gt" => Some('>'),
            "quot" => Some('"'),
            "apos" => Some('\''),
            "nbsp" => Some(' '),
            _ => entity
                .strip_prefix("#x")
                .or_else(|| entity.strip_prefix("#X"))
                .and_then(|h| u32::from_str_radix(h, 16).ok())
                .or_else(|| entity.strip_prefix('#').and_then(|d| d.parse().ok()))
                .and_then(char::from_u32),
        };
        match decoded {
            Some(c) => {
                out.push(c);
                rest = &after[end + 1..];
            }
            None => {
                out.push('&');
                rest = after;
            }
        }
    }
    out.push_str(rest);
    out
}

/// The words in an RTF file: control words and groups such as the font
/// table dropped.
fn rtf_text(rtf: &str) -> String {
    let mut out = String::new();
    let mut depth_skipped: Option<usize> = None;
    let mut depth = 0usize;
    let mut chars = rtf.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '{' => depth += 1,
            '}' => {
                if depth_skipped == Some(depth) {
                    depth_skipped = None;
                }
                depth = depth.saturating_sub(1);
            }
            '\\' => {
                let mut word = String::new();
                while let Some(&n) = chars.peek() {
                    if n.is_ascii_alphabetic() {
                        word.push(n);
                        chars.next();
                    } else {
                        break;
                    }
                }
                if word.is_empty() {
                    // An escaped character, such as \{ or \\.
                    if let Some(n) = chars.next() {
                        if depth_skipped.is_none() && "{}\\".contains(n) {
                            out.push(n);
                        }
                    }
                    continue;
                }
                while chars
                    .peek()
                    .is_some_and(|n| n.is_ascii_digit() || *n == '-')
                {
                    chars.next();
                }
                if chars.peek() == Some(&' ') {
                    chars.next();
                }
                if matches!(
                    word.as_str(),
                    "fonttbl" | "colortbl" | "stylesheet" | "info" | "pict" | "header" | "footer"
                ) && depth_skipped.is_none()
                {
                    depth_skipped = Some(depth);
                }
                if matches!(word.as_str(), "par" | "line" | "tab") && depth_skipped.is_none() {
                    out.push(' ');
                }
            }
            '\r' | '\n' => {}
            _ if depth_skipped.is_none() => out.push(c),
            _ => {}
        }
    }
    out
}

/// The words a PDF shows, where they're plain enough to read: its title and
/// subject, then the text drawn on its pages. Fonts with their own encoding
/// give nothing readable, and those parts are left out.
fn pdf_text(pdf: &[u8]) -> String {
    let mut out = String::new();
    for key in [&b"/Title"[..], b"/Subject", b"/Keywords"] {
        if let Some(value) = find(pdf, key)
            .and_then(|at| literal_after(&pdf[at + key.len()..]))
            .filter(|v| readable(v))
        {
            out.push_str(&value);
            out.push('\n');
        }
    }
    let mut streams = 0;
    let mut at = 0;
    while let Some(found) = find(&pdf[at..], b"stream") {
        let start = at + found + b"stream".len();
        at = start;
        if pdf[..start].ends_with(b"endstream") {
            continue;
        }
        let body_start = match pdf.get(start..start + 2) {
            Some(b"\r\n") => start + 2,
            Some([b'\n', _]) | Some([b'\r', _]) => start + 1,
            _ => continue,
        };
        let Some(length) = find(&pdf[body_start..], b"endstream") else {
            break;
        };
        let body = &pdf[body_start..body_start + length];
        at = body_start + length;
        // The stream's dictionary: from its object's start to here.
        let window = start.saturating_sub(4_000);
        let dict_start = rfind(&pdf[window..start], b"obj").map_or(window, |o| window + o);
        let dict = &pdf[dict_start..start];
        if find(dict, b"/Image").is_some() || find(dict, b"/FontFile").is_some() {
            continue;
        }
        streams += 1;
        if streams > MAX_PDF_STREAMS || out.len() > MAX_TEXT {
            break;
        }
        let content = if find(dict, b"/FlateDecode").is_some() {
            let mut inflated = Vec::new();
            if ZlibDecoder::new(body)
                .take(MAX_READ)
                .read_to_end(&mut inflated)
                .is_err()
            {
                continue;
            }
            inflated
        } else {
            body.to_vec()
        };
        if find(&content, b"BT").is_some() {
            out.push_str(&page_text(&content));
            out.push('\n');
        }
    }
    out
}

/// The strings a content stream draws with Tj, TJ, ' and ".
fn page_text(content: &[u8]) -> String {
    let mut out = String::new();
    let mut i = 0;
    while i < content.len() {
        match content[i] {
            b'(' => {
                let (text, end) = literal(content, i);
                if readable(&text) {
                    out.push_str(&text);
                }
                i = end;
            }
            b'T' if content.get(i + 1) == Some(&b'*') => {
                out.push(' ');
                i += 2;
            }
            b'E' if content.get(i + 1) == Some(&b'T') => {
                out.push(' ');
                i += 2;
            }
            // A wide gap inside a TJ array is a space between words.
            b'-' if content.get(i + 1).is_some_and(u8::is_ascii_digit) => {
                let digits = content[i + 1..]
                    .iter()
                    .take_while(|b| b.is_ascii_digit())
                    .count();
                if digits >= 3 && !out.ends_with(' ') {
                    out.push(' ');
                }
                i += 1 + digits;
            }
            b'T' if matches!(content.get(i + 1), Some(b'd' | b'D' | b'm')) => {
                if !out.ends_with(' ') {
                    out.push(' ');
                }
                i += 2;
            }
            _ => i += 1,
        }
    }
    out
}

/// A PDF literal string starting at `open` (a `(`), and where it ends.
fn literal(bytes: &[u8], open: usize) -> (String, usize) {
    let mut out = Vec::new();
    let mut depth = 0;
    let mut i = open;
    while i < bytes.len() {
        let b = bytes[i];
        match b {
            b'(' => {
                if depth > 0 {
                    out.push(b);
                }
                depth += 1;
            }
            b')' => {
                depth -= 1;
                if depth == 0 {
                    return (latin1(&out), i + 1);
                }
                out.push(b);
            }
            b'\\' => {
                i += 1;
                match bytes.get(i) {
                    Some(b'n') | Some(b'r') | Some(b't') => out.push(b' '),
                    Some(d @ b'0'..=b'7') => {
                        let mut value = u32::from(d - b'0');
                        for _ in 0..2 {
                            match bytes.get(i + 1) {
                                Some(d @ b'0'..=b'7') => {
                                    value = value * 8 + u32::from(d - b'0');
                                    i += 1;
                                }
                                _ => break,
                            }
                        }
                        out.push(value as u8);
                    }
                    Some(b'\r') | Some(b'\n') => {}
                    Some(&other) => out.push(other),
                    None => {}
                }
            }
            _ => out.push(b),
        }
        i += 1;
    }
    (latin1(&out), bytes.len())
}

/// The first literal string after a dictionary key, if the value is one.
fn literal_after(bytes: &[u8]) -> Option<String> {
    let skip = bytes.iter().take_while(|b| b.is_ascii_whitespace()).count();
    (bytes.get(skip) == Some(&b'(')).then(|| literal(bytes, skip).0)
}

/// PDF strings in the common simple encodings are close enough to Latin-1.
/// A UTF-16 string (starting with its byte-order mark) is read as one.
fn latin1(bytes: &[u8]) -> String {
    if bytes.starts_with(&[0xFE, 0xFF]) {
        let units: Vec<u16> = bytes[2..]
            .chunks_exact(2)
            .map(|p| u16::from_be_bytes([p[0], p[1]]))
            .collect();
        return String::from_utf16_lossy(&units);
    }
    bytes.iter().map(|&b| char::from(b)).collect()
}

/// Mostly letters, digits, spaces and punctuation, not glyph numbers from a
/// font with its own encoding.
fn readable(text: &str) -> bool {
    let total = text.chars().count();
    if total == 0 {
        return false;
    }
    let good = text
        .chars()
        .filter(|c| c.is_alphanumeric() || c.is_whitespace() || c.is_ascii_punctuation())
        .count();
    good * 10 >= total * 8
}

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn rfind(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).rposition(|w| w == needle)
}

/// One space between words, cut to the length the organizer reads.
fn squeeze(text: &str) -> String {
    let mut out = String::new();
    for word in text.split_whitespace() {
        if out.len() + word.len() + 1 > MAX_TEXT {
            break;
        }
        if !out.is_empty() {
            out.push(' ');
        }
        out.push_str(word);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::write::ZlibEncoder;
    use flate2::Compression;
    use std::io::Write;
    use std::path::PathBuf;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "mm-documents-{name}-{}-{}",
            std::process::id(),
            chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn zipped(path: &Path, parts: &[(&str, &str)]) {
        let mut zip = zip::ZipWriter::new(std::fs::File::create(path).unwrap());
        let options = zip::write::SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Deflated);
        for (name, body) in parts {
            zip.start_file(*name, options).unwrap();
            zip.write_all(body.as_bytes()).unwrap();
        }
        zip.finish().unwrap();
    }

    #[test]
    fn reads_a_word_document() {
        let dir = temp_dir("docx");
        let path = dir.join("HOA_budget_draft.docx");
        zipped(
            &path,
            &[
                (
                    "word/document.xml",
                    r#"<w:document><w:body><w:p><w:r><w:t>Maple Court HOA</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Budget for 2027 &amp; reserves</w:t></w:r></w:p></w:body></w:document>"#,
                ),
                (
                    "docProps/core.xml",
                    "<cp:coreProperties><dc:title>Annual budget</dc:title></cp:coreProperties>",
                ),
                ("word/styles.xml", "<w:styles>Heading 1</w:styles>"),
            ],
        );
        let doc = read(&path);
        assert_eq!(doc.kind, "document");
        assert_eq!(doc.title, "HOA budget draft");
        assert_eq!(
            doc.text,
            "Annual budget Maple Court HOA Budget for 2027 & reserves"
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn reads_slides_in_order_and_spreadsheet_cells() {
        let dir = temp_dir("pptx");
        let slides = dir.join("deck.pptx");
        let slide = |text: &str| format!("<p:sld><a:p><a:r><a:t>{text}</a:t></a:r></a:p></p:sld>");
        zipped(
            &slides,
            &[
                ("ppt/slides/slide10.xml", &slide("Ten")),
                ("ppt/slides/slide2.xml", &slide("Two")),
                ("ppt/slides/slide1.xml", &slide("Q4 review")),
                ("ppt/slides/_rels/slide1.xml.rels", "<Relationships/>"),
            ],
        );
        let doc = read(&slides);
        assert_eq!(doc.kind, "slides");
        assert_eq!(doc.text, "Q4 review Two Ten");

        let sheet = dir.join("Dues.xlsx");
        zipped(
            &sheet,
            &[(
                "xl/sharedStrings.xml",
                "<sst><si><t>Unit</t></si><si><t>Dues paid</t></si></sst>",
            )],
        );
        let doc = read(&sheet);
        assert_eq!(doc.kind, "spreadsheet");
        assert_eq!(doc.text, "Unit Dues paid");
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn reads_a_pdf_title_and_its_compressed_page_text() {
        let dir = temp_dir("pdf");
        let path = dir.join("scan0042.pdf");
        let page =
            b"BT /F1 12 Tf 72 720 Td (Invoice 1043) Tj 0 -14 Td [(Roof) -250 (repair)] TJ ET";
        let mut encoder = ZlibEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(page).unwrap();
        let compressed = encoder.finish().unwrap();
        let mut pdf = b"%PDF-1.4\n1 0 obj << /Title (Acme Roofing invoice) /Producer (Scanner\\051) >> endobj\n".to_vec();
        pdf.extend_from_slice(
            format!(
                "2 0 obj << /Length {} /Filter /FlateDecode >>\nstream\n",
                compressed.len()
            )
            .as_bytes(),
        );
        pdf.extend_from_slice(&compressed);
        pdf.extend_from_slice(b"\nendstream\nendobj\n");
        // A font program is never read as text.
        pdf.extend_from_slice(b"3 0 obj << /FontFile2 4 0 R >> endobj\n4 0 obj << /Length1 9 /FontFile >>\nstream\nBT (garbage) Tj ET\nendstream\nendobj\n%%EOF");
        std::fs::write(&path, &pdf).unwrap();
        let doc = read(&path);
        assert_eq!(doc.kind, "pdf");
        assert_eq!(doc.title, "scan0042");
        assert_eq!(doc.text, "Acme Roofing invoice Invoice 1043 Roof repair");
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn reads_plain_text_rtf_and_knows_images_by_name() {
        let dir = temp_dir("plain");
        let notes = dir.join("ideas.txt");
        std::fs::write(&notes, "Garden plan:\n  tomatoes,   basil").unwrap();
        assert_eq!(read(&notes).text, "Garden plan: tomatoes, basil");

        let rtf = dir.join("letter.rtf");
        std::fs::write(
            &rtf,
            r"{\rtf1\ansi{\fonttbl\f0\fswiss Helvetica;}\f0\pard Dear board,\par Please find \{attached\}.}",
        )
        .unwrap();
        assert_eq!(read(&rtf).text, "Dear board, Please find {attached}.");

        let photo = dir.join("IMG_2034.HEIC");
        std::fs::write(&photo, b"not really").unwrap();
        let doc = read(&photo);
        assert_eq!(
            (doc.kind, doc.title.as_str(), doc.text.as_str()),
            ("image", "IMG 2034", "")
        );

        // A broken Office file is still a document with a name.
        let broken = dir.join("Minutes.docx");
        std::fs::write(&broken, b"PK not a zip").unwrap();
        assert_eq!(read(&broken).kind, "document");
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn decodes_entities_and_leaves_strays() {
        assert_eq!(
            decode_entities("A &amp; B &#233; &#x41; & C &bogus;"),
            "A & B é A & C &bogus;"
        );
    }
}
