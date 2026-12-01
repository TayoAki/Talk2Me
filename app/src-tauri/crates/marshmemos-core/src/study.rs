//! Studying and questioning a note: study cards and quizzes made from what
//! was said, and answers to questions about it. Everything stays grounded in
//! the recording: each prompt carries only the note and its transcript, the
//! model is told to use nothing else, and cards or questions with numbers
//! nobody said are dropped, since a wrong number is worse than no card.

use crate::notes::unsupported_numbers;
use crate::prompt::ChatPrompt;

/// How much of a transcript goes to the model with a study or ask prompt, so
/// a long lecture still fits a small local model's context.
pub const SOURCE_WORDS: usize = 1_800;

/// One question with its answer, to test yourself with.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct StudyCard {
    pub question: String,
    pub answer: String,
}

/// One multiple-choice question. `answer` indexes `choices`.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct QuizQuestion {
    pub question: String,
    pub choices: Vec<String>,
    pub answer: usize,
    /// Why the answer is right, from the recording.
    pub why: String,
}

/// What a study or ask prompt is made from.
pub struct Source<'a> {
    pub title: &'a str,
    /// The written notes, if any.
    pub notes: &'a str,
    pub transcript: &'a str,
}

const GROUNDING: &str = "\
Use only the note and transcript below. Never add facts, names, numbers or \
dates that aren't in them, and don't use what you know about the subject. \
Write in the language of the transcript.";

fn material(source: &Source, transcript: &str) -> String {
    let mut out = String::new();
    if !source.title.trim().is_empty() {
        out.push_str(&format!("<title>{}</title>\n", source.title.trim()));
    }
    if !source.notes.trim().is_empty() {
        out.push_str(&format!("<notes>\n{}\n</notes>\n", source.notes.trim()));
    }
    out.push_str(&format!(
        "<transcript>\n{}\n</transcript>",
        transcript.trim()
    ));
    out
}

/// The transcript cut to `max_words`, keeping whole lines from the start.
fn opening(transcript: &str, max_words: usize) -> String {
    let mut out = Vec::new();
    let mut words = 0;
    for line in transcript.lines() {
        let n = line.split_whitespace().count();
        if words + n > max_words && !out.is_empty() {
            break;
        }
        words += n;
        out.push(line);
    }
    out.join("\n")
}

/// A prompt for study cards: questions someone would be asked about this
/// material, each with a short answer.
pub fn study_cards_prompt(source: &Source) -> ChatPrompt {
    ChatPrompt {
        system: format!(
            "You make study cards from a recorded lecture, meeting or voice note. \
             {GROUNDING}\n\nWrite 6 to 12 cards about the most important points: \
             definitions, facts, decisions, steps and who does what. Each card is \
             a question line starting \"Q: \" followed by an answer line starting \
             \"A: \", with a blank line between cards. Keep answers under 25 words. \
             Write nothing else."
        ),
        user: material(source, &opening(source.transcript, SOURCE_WORDS)),
    }
}

/// A prompt for a multiple-choice quiz on the material.
pub fn quiz_prompt(source: &Source) -> ChatPrompt {
    ChatPrompt {
        system: format!(
            "You write a short multiple-choice quiz on a recorded lecture, meeting \
             or voice note. {GROUNDING}\n\nWrite 5 questions. For each, write a line \
             starting \"Q: \", then four choices on lines starting \"A) \", \"B) \", \
             \"C) \" and \"D) \", exactly one of them right, then a line \
             \"Answer: \" with its letter, then a line \"Why: \" saying in one \
             sentence where the recording says so. Wrong choices must be plausible \
             but clearly wrong from the recording. Leave a blank line between \
             questions and write nothing else."
        ),
        user: material(source, &opening(source.transcript, SOURCE_WORDS)),
    }
}

fn after_label<'a>(line: &'a str, labels: &[&str]) -> Option<&'a str> {
    let line = line.trim().trim_start_matches(['-', '*', ' ']);
    // "1. Q: ..." numbering.
    let line = match line.split_once(". ") {
        Some((n, rest)) if !n.is_empty() && n.chars().all(|c| c.is_ascii_digit()) => rest,
        _ => line,
    };
    let line = line.trim_start_matches("**");
    labels.iter().find_map(|label| {
        line.strip_prefix(label)
            .map(|rest| rest.trim_start_matches("**").trim())
    })
}

/// Reads study cards from the model's reply, dropping any whose numbers
/// aren't in the transcript or notes.
pub fn parse_study_cards(reply: &str, source: &Source) -> Vec<StudyCard> {
    let known = format!("{}\n{}", source.transcript, source.notes);
    let mut cards = Vec::new();
    let mut question: Option<String> = None;
    for line in reply.lines() {
        if let Some(q) = after_label(line, &["Q:", "Question:"]) {
            question = Some(q.to_string());
        } else if let Some(a) = after_label(line, &["A:", "Answer:"]) {
            if let Some(q) = question.take() {
                let card = StudyCard {
                    question: q,
                    answer: a.to_string(),
                };
                let text = format!("{}\n{}", card.question, card.answer);
                if !card.question.is_empty()
                    && !card.answer.is_empty()
                    && unsupported_numbers(&text, &known).is_empty()
                {
                    cards.push(card);
                }
            }
        }
    }
    cards
}

/// Reads the quiz from the model's reply. Questions without two to five
/// choices or a valid answer letter are dropped, and so are those whose
/// question, right answer or explanation has a number nobody said (the
/// wrong choices are made up on purpose).
pub fn parse_quiz(reply: &str, source: &Source) -> Vec<QuizQuestion> {
    let known = format!("{}\n{}", source.transcript, source.notes);
    let mut quiz = Vec::new();
    let mut current: Option<(String, Vec<String>, Option<usize>, String)> = None;
    let finish = |item: Option<(String, Vec<String>, Option<usize>, String)>,
                      quiz: &mut Vec<QuizQuestion>| {
        let Some((question, choices, answer, why)) = item else {
            return;
        };
        let Some(answer) = answer.filter(|a| *a < choices.len()) else {
            return;
        };
        if question.is_empty() || !(2..=5).contains(&choices.len()) {
            return;
        }
        // Wrong choices are made up on purpose; the rest must be what was said.
        let text = format!("{question}\n{}\n{why}", choices[answer]);
        if unsupported_numbers(&text, &known).is_empty() {
            quiz.push(QuizQuestion {
                question,
                choices,
                answer,
                why,
            });
        }
    };
    for line in reply.lines() {
        let trimmed = line.trim().trim_start_matches(['-', '*', ' ']);
        if let Some(q) = after_label(line, &["Q:", "Question:"]) {
            finish(current.take(), &mut quiz);
            current = Some((q.to_string(), Vec::new(), None, String::new()));
        } else if let Some(letter) = after_label(line, &["Answer:", "Correct answer:"]) {
            if let Some(item) = current.as_mut() {
                item.2 = letter
                    .trim_start_matches(['(', '*'])
                    .chars()
                    .next()
                    .and_then(|c| "ABCDE".find(c.to_ascii_uppercase()));
            }
        } else if let Some(why) = after_label(line, &["Why:", "Explanation:"]) {
            if let Some(item) = current.as_mut() {
                item.3 = why.to_string();
            }
        } else if let Some(item) = current.as_mut() {
            let mut chars = trimmed.chars();
            if let (Some(letter), Some(mark)) = (chars.next(), chars.next()) {
                if "ABCDE".contains(letter) && (mark == ')' || mark == '.') {
                    item.1.push(chars.as_str().trim().to_string());
                }
            }
        }
    }
    finish(current.take(), &mut quiz);
    quiz
}

/// Splits a transcript into passages of about `size` words at line ends.
fn passages(transcript: &str, size: usize) -> Vec<String> {
    let mut out = Vec::new();
    let mut current: Vec<&str> = Vec::new();
    let mut words = 0;
    for line in transcript.lines().filter(|l| !l.trim().is_empty()) {
        current.push(line);
        words += line.split_whitespace().count();
        if words >= size {
            out.push(current.join("\n"));
            current.clear();
            words = 0;
        }
    }
    if !current.is_empty() {
        out.push(current.join("\n"));
    }
    out
}

fn content_words(text: &str) -> Vec<String> {
    const SKIP: &[&str] = &[
        "the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "at", "for", "with", "is",
        "are", "was", "were", "be", "it", "that", "this", "what", "who", "when", "where", "why",
        "how", "did", "do", "does", "we", "i", "you", "they", "he", "she", "about", "from", "as",
        "by", "said", "say", "there", "their", "our", "my",
    ];
    text.split(|c: char| !c.is_alphanumeric())
        .map(|w| w.to_lowercase())
        .filter(|w| w.len() > 1 && !SKIP.contains(&w.as_str()))
        .collect()
}

/// The parts of a long transcript most likely to answer `question`: the
/// passages sharing the most words with it, kept in their original order, up
/// to `max_words`. A short transcript is returned whole.
pub fn relevant_passages(transcript: &str, question: &str, max_words: usize) -> String {
    if transcript.split_whitespace().count() <= max_words {
        return transcript.trim().to_string();
    }
    let wanted = content_words(question);
    let chunks = passages(transcript, 150);
    let mut scored: Vec<(usize, usize)> = chunks
        .iter()
        .enumerate()
        .map(|(i, chunk)| {
            let words = content_words(chunk);
            let score = wanted
                .iter()
                .filter(|w| words.iter().any(|c| c == *w || c.starts_with(w.as_str())))
                .count();
            (i, score)
        })
        .collect();
    scored.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    let mut keep = Vec::new();
    let mut words = 0;
    for (i, _) in scored {
        let n = chunks[i].split_whitespace().count();
        if words + n > max_words && !keep.is_empty() {
            continue;
        }
        words += n;
        keep.push(i);
    }
    keep.sort_unstable();
    keep.iter()
        .map(|&i| chunks[i].as_str())
        .collect::<Vec<_>>()
        .join("\n…\n")
}

/// A prompt answering a question about the note, with the conversation so far.
pub fn ask_prompt(source: &Source, history: &[(String, String)], question: &str) -> ChatPrompt {
    let mut user = material(
        source,
        &relevant_passages(source.transcript, question, SOURCE_WORDS),
    );
    for (q, a) in history.iter().rev().take(4).rev() {
        user.push_str(&format!("\n\nEarlier question: {q}\nYour answer: {a}"));
    }
    user.push_str(&format!("\n\nQuestion: {}", question.trim()));
    ChatPrompt {
        system: format!(
            "You answer questions about one recorded lecture, meeting or voice note. \
             {GROUNDING}\n\nAnswer in a few sentences or a short list. When the \
             transcript has times like [12:05], end each point with the time it \
             comes from, in square brackets exactly as the transcript writes it, \
             such as [12:05]. If the recording doesn't cover the question, say \
             \"That isn't in this recording.\" and nothing more. When asked to \
             explain simply, use plain words a twelve-year-old would follow."
        ),
        user,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TRANSCRIPT: &str = "\
[00:00] Others: Photosynthesis turns light into chemical energy in the chloroplast.\n\
[00:20] Others: The light reactions happen in the thylakoid membrane.\n\
[01:05] Others: The Calvin cycle fixes carbon dioxide; it needs 3 ATP per carbon.";

    fn source() -> Source<'static> {
        Source {
            title: "Photosynthesis",
            notes: "## Summary\nHow plants store energy.",
            transcript: TRANSCRIPT,
        }
    }

    #[test]
    fn prompts_carry_only_the_note_and_ground_the_model() {
        let p = study_cards_prompt(&source());
        assert!(p.system.contains("Use only the note and transcript"));
        assert!(p.user.contains("<title>Photosynthesis</title>"));
        assert!(p.user.contains("<notes>") && p.user.contains("Calvin cycle"));
        let q = quiz_prompt(&source());
        assert!(q.system.contains("Answer: ") && q.system.contains("Why: "));
        let long = (0..500)
            .map(|i| format!("line {i} with several words"))
            .collect::<Vec<_>>()
            .join("\n");
        let cut = study_cards_prompt(&Source {
            title: "",
            notes: "",
            transcript: &long,
        });
        assert!(cut.user.split_whitespace().count() < SOURCE_WORDS + 20);
        assert!(!cut.user.contains("<title>"));
    }

    #[test]
    fn reads_cards_and_drops_invented_numbers() {
        let reply = "Q: Where does photosynthesis happen?\nA: In the chloroplast.\n\n\
                     1. **Q:** What does the Calvin cycle fix?\n   **A:** Carbon dioxide.\n\n\
                     Q: How much ATP per carbon?\nA: 3 ATP.\n\n\
                     Q: How long does it take?\nA: About 45 minutes.\n\n\
                     Q: A question with no answer";
        let cards = parse_study_cards(reply, &source());
        let questions: Vec<&str> = cards.iter().map(|c| c.question.as_str()).collect();
        assert_eq!(
            questions,
            vec![
                "Where does photosynthesis happen?",
                "What does the Calvin cycle fix?",
                "How much ATP per carbon?"
            ]
        );
        assert_eq!(cards[1].answer, "Carbon dioxide.");
    }

    #[test]
    fn reads_a_quiz_and_drops_broken_questions() {
        let reply = "\
Q: Where do the light reactions happen?
A) The stroma
B) The thylakoid membrane
C) The nucleus
D) The cell wall
Answer: B
Why: The lecture says they happen in the thylakoid membrane.

Q: How much ATP does the Calvin cycle need per carbon?
A) 1
B) 2
C) 3
D) 12
Answer: (C)
Why: It needs 3 ATP per carbon.

Q: How long do the light reactions take?
A) 10 minutes
B) 2 seconds
Answer: A
Why: They take 10 minutes.

Q: A question whose answer is missing
A) Yes
B) No

Q: One with an answer letter out of range
A) Yes
B) No
Answer: D
";
        let quiz = parse_quiz(reply, &source());
        assert_eq!(quiz.len(), 2, "{quiz:#?}");
        assert_eq!(quiz[0].answer, 1);
        assert_eq!(quiz[0].choices[1], "The thylakoid membrane");
        assert!(quiz[0].why.contains("thylakoid"));
        // A made-up wrong choice ("12") is fine; a made-up answer ("10
        // minutes", never said) drops the question.
        assert_eq!(quiz[1].choices[2], "3");
    }

    #[test]
    fn long_transcripts_keep_the_passages_that_answer_the_question() {
        let mut lines: Vec<String> = (0..400)
            .map(|i| {
                format!(
                    "[{:02}:{:02}] Others: filler talk about the weather and lunch plans",
                    i / 60,
                    i % 60
                )
            })
            .collect();
        lines[250] =
            "[04:10] Others: The roof leak in unit twelve needs a written quote by Tuesday".into();
        let transcript = lines.join("\n");
        let picked = relevant_passages(&transcript, "When is the roof quote due?", 400);
        assert!(picked.contains("roof leak"));
        assert!(picked.split_whitespace().count() <= 420);
        assert_eq!(relevant_passages("short one", "anything", 400), "short one");
    }

    #[test]
    fn ask_prompt_includes_recent_history_and_the_question() {
        let history = vec![("What is it?".to_string(), "Energy from light.".to_string())];
        let p = ask_prompt(&source(), &history, "Explain like I'm five");
        assert!(p.user.contains("Earlier question: What is it?"));
        assert!(p.user.ends_with("Question: Explain like I'm five"));
        assert!(p.system.contains("That isn't in this recording."));
        assert!(p.system.contains("in square brackets"));
    }
}
