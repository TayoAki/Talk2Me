//! A one-click check of meeting capture on a real computer: plays a short
//! tone through the speakers or headphones and checks that Marshmemos' capture
//! heard it the way it hears a call (a process tap on macOS, WASAPI loopback
//! on Windows, the PulseAudio monitor on Linux). No Marshmemos install needed.
//!
//! ```text
//! cargo run -p marshmemos-capture --example capture_check
//! ```
//!
//! CI builds it for Windows and macOS as the `capture-check` artifact.

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use marshmemos_capture::Capture;
use marshmemos_core::notes::Speaker;
use std::io::{BufRead, Write};
use std::path::Path;
use std::time::Duration;

fn read_wav(path: &Path) -> Vec<f32> {
    hound::WavReader::open(path)
        .map(|r| {
            r.into_samples::<i16>()
                .filter_map(Result::ok)
                .map(|s| s as f32 / i16::MAX as f32)
                .collect()
        })
        .unwrap_or_default()
}

/// Plays a 2-second tone on the default output from this process.
fn play_tone() -> Result<String, String> {
    let device = cpal::default_host()
        .default_output_device()
        .ok_or("no speakers or headphones were found")?;
    let name = device
        .description()
        .map(|d| d.name().to_string())
        .unwrap_or_default();
    let config = device.default_output_config().map_err(|e| e.to_string())?;
    let rate = config.sample_rate() as f32;
    let channels = config.channels() as usize;
    let mut n = 0u64;
    let mut next = move || {
        n += 1;
        0.2 * (n as f32 * 440.0 * std::f32::consts::TAU / rate).sin()
    };
    let on_error = |e| eprintln!("playback error: {e}");
    let stream = match config.sample_format() {
        cpal::SampleFormat::F32 => device.build_output_stream::<f32, _, _>(
            config.config(),
            move |data: &mut [f32], _| {
                for frame in data.chunks_mut(channels) {
                    frame.fill(next());
                }
            },
            on_error,
            None,
        ),
        cpal::SampleFormat::I16 => device.build_output_stream::<i16, _, _>(
            config.config(),
            move |data: &mut [i16], _| {
                for frame in data.chunks_mut(channels) {
                    frame.fill((next() * i16::MAX as f32) as i16);
                }
            },
            on_error,
            None,
        ),
        other => return Err(format!("unsupported output format {other:?}")),
    }
    .map_err(|e| e.to_string())?;
    stream.play().map_err(|e| e.to_string())?;
    std::thread::sleep(Duration::from_secs(2));
    Ok(name)
}

fn run() -> Result<bool, String> {
    let dir = std::env::temp_dir().join(format!("marshmemos-capture-check-{}", std::process::id()));
    let (capture, warnings) = Capture::start(&dir, true, None).map_err(|e| e.to_string())?;
    if let Some(why) = &warnings.microphone {
        println!("Note: the microphone isn't recorded ({why}). That's fine for this check.");
    }
    if let Some(why) = &warnings.system {
        let _ = std::fs::remove_dir_all(&dir);
        return Err(format!("the computer's sound can't be recorded: {why}"));
    }
    std::thread::sleep(Duration::from_millis(400));
    let speakers = play_tone()?;
    std::thread::sleep(Duration::from_millis(400));
    let tracks = capture.finish().map_err(|e| e.to_string())?;
    let others = tracks
        .iter()
        .find(|t| t.speaker == Speaker::Others)
        .ok_or("nothing was recorded from the computer's sound")?;
    let samples = read_wav(&others.path);
    let heard = samples.iter().filter(|s| s.abs() > 0.03).count();
    println!(
        "Played a tone on \"{speakers}\" and recorded {:.1}s of the computer's sound.",
        samples.len() as f32 / 16_000.0
    );
    let _ = std::fs::remove_dir_all(&dir);
    Ok(heard > 8_000)
}

fn main() {
    println!("Marshmemos meeting capture check");
    println!("Turn the volume up a little: you'll hear a 2-second beep.\n");
    let code = match run() {
        Ok(true) => {
            println!("\nPASS: Marshmemos can record your computer's sound, so meeting notes will hear the call.");
            0
        }
        Ok(false) => {
            println!(
                "\nFAIL: the beep played but the recording was silent. On macOS, allow this app under \
                 System Settings > Privacy & Security > Screen & System Audio Recording and run it again."
            );
            1
        }
        Err(e) => {
            println!("\nFAIL: {e}");
            1
        }
    };
    if std::env::args().all(|a| a != "--no-wait") {
        print!("\nPress Enter to close.");
        let _ = std::io::stdout().flush();
        let _ = std::io::stdin().lock().lines().next();
    }
    std::process::exit(code);
}
