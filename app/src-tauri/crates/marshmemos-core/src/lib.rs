//! Marshmemos' dictation intelligence, kept free of Tauri so it can be unit
//! tested and type-checked for every desktop target from any machine.
//!
//! - [`context`]: which app the user is dictating into.
//! - [`style`]: what kind of app that is and how text should look there.
//! - [`prompt`]: the system and user messages sent to the language model.
//! - [`guard`]: checks that the model cleaned the text instead of rewriting,
//!   answering or truncating it.
//! - [`snippets`] and [`replacements`]: user-defined text expansion and fixes.
//! - [`license`]: offline verification of signed license keys and the trial.
//! - [`notes`]: voice notes and meeting notes (speech spans, "You"/"Others"
//!   transcripts, note prompts and checks).
//! - [`mcp`]: the read-only MCP server that lets AI assistants read notes.
//! - [`study`]: study cards, quizzes and questions about a note, grounded in
//!   what was said.
//! - [`organize`]: filing notes and files into numbered folders with dated,
//!   keyworded names.
//! - [`practice`]: the rules of the Practice course (unlocks, streaks,
//!   missions, pace and filler words), shared by the Mac and iPhone apps.

pub mod context;
pub mod guard;
pub mod license;
pub mod mcp;
pub mod notes;
pub mod organize;
pub mod practice;
pub mod prompt;
pub mod replacements;
pub mod snippets;
pub mod study;
pub mod style;
mod text;

pub use context::ActiveContext;
pub use style::{AppCategory, StylePreset};
