use clap::Parser;
use std::path::PathBuf;

#[derive(Parser, Debug, Clone, Default)]
#[command(name = "marshmemos", about = "Marshmemos - voice dictation")]
pub struct CliArgs {
    /// Start with the main window hidden
    #[arg(long)]
    pub start_hidden: bool,

    /// Disable the system tray icon
    #[arg(long)]
    pub no_tray: bool,

    /// Toggle transcription on/off (sent to the running instance, or starts
    /// recording once Handy has launched)
    #[arg(long)]
    pub toggle_transcription: bool,

    /// Toggle transcription with post-processing on/off (sent to the running
    /// instance, or starts recording once Handy has launched)
    #[arg(long)]
    pub toggle_post_process: bool,

    /// Cancel the current operation (sent to the running instance; does
    /// nothing if Handy isn't running yet)
    #[arg(long)]
    pub cancel: bool,

    /// Enable debug mode with verbose logging
    #[arg(long)]
    pub debug: bool,

    /// Transcribe this WAV (16 kHz mono) headlessly and exit. Runs the same
    /// batch transcription path as the app — no mic, no silence removal, no
    /// download (the model must already be installed). Long audio is still
    /// chunked at pauses, as in the app.
    #[arg(short = 'f', long, value_name = "WAV")]
    pub transcribe_file: Option<PathBuf>,

    /// Model id to load for --transcribe-file (default: the selected model).
    #[arg(long)]
    pub model: Option<String>,

    /// Hard-select the compute device for --transcribe-file by its registry
    /// index (see --list-devices). Omit to use the persisted accelerator
    /// setting. transcribe-cpp (whisper-family) models only.
    #[arg(long, value_name = "N")]
    pub device_index: Option<usize>,

    /// List the transcribe-cpp compute devices (with indices) and exit.
    #[arg(long)]
    pub list_devices: bool,

    /// List the available models (with ids) and exit. Pass an id to --model.
    /// Honors --json for machine-readable output.
    #[arg(long)]
    pub list_models: bool,

    /// Repeat the transcription N times (best_ms reports the fastest run).
    #[arg(long, value_name = "N")]
    pub repeat: Option<usize>,

    /// Emit --transcribe-file results as JSON.
    #[arg(long)]
    pub json: bool,

    /// With --transcribe-file: also run snippets, app formatting and AI
    /// cleanup on the transcript, exactly as a dictation would, and print the
    /// result. Uses the AI provider set in the app (or Marshmemos Local AI).
    #[arg(long, requires = "transcribe_file")]
    pub polish: bool,

    /// Serve your notes to an AI assistant (Claude, ChatGPT, Cursor) over
    /// the Model Context Protocol on stdin/stdout, read-only, then exit when
    /// the assistant disconnects. Doesn't start the app.
    #[arg(long)]
    pub mcp: bool,

    /// With --polish: format as if dictating into this app, given as
    /// "App name|app id|window title" (for example "Slack|slack|#general").
    #[arg(long, requires = "polish", value_name = "APP")]
    pub app_context: Option<String>,
}
