//! Records a voice note or a meeting from the computer itself: the
//! microphone, and for meetings the computer's sound output too. Nothing
//! joins the call; Zoom, Meet, Teams or a phone app on the desktop all play
//! through the speakers, and that is what is captured.
//!
//! - macOS 14.6+: a Core Audio process tap on the default output device.
//! - Windows: WASAPI loopback on the default output device.
//! - Linux: the PulseAudio / PipeWire "monitor" of the default output.
//!
//! Each source is written to its own 16 kHz mono WAV as it arrives, so a
//! long meeting never sits in memory, and the "You" (microphone) and
//! "Others" (computer audio) tracks stay apart for the transcript.

use anyhow::{anyhow, Result};
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{FromSample, SizedSample};
use log::{error, info, warn};
use marshmemos_core::notes::{Speaker, StreamResampler, SAMPLE_RATE};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicUsize, Ordering};
use std::sync::mpsc;
use std::sync::Arc;
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

/// How often the WAV header is rewritten, so a crash loses little audio.
const FLUSH_EVERY: Duration = Duration::from_secs(10);

/// One recorded track once capture stops.
#[derive(Debug, Clone)]
pub struct TrackFile {
    pub speaker: Speaker,
    pub path: PathBuf,
    /// Samples at 16 kHz.
    pub samples: usize,
}

/// Live state of a capture, for the recorder's level meters.
#[derive(Debug, Clone, Copy, Default)]
pub struct CaptureLevels {
    pub elapsed_ms: u64,
    /// `None` when the microphone isn't being captured.
    pub mic: Option<f32>,
    /// `None` when the computer's audio isn't being captured.
    pub system: Option<f32>,
    /// A source stopped delivering audio (a device was unplugged).
    pub failed: bool,
}

struct Track {
    speaker: Speaker,
    path: PathBuf,
    stop: mpsc::Sender<()>,
    stream_thread: JoinHandle<()>,
    writer_thread: JoinHandle<Result<usize>>,
    level: Arc<AtomicU32>,
    failed: Arc<AtomicBool>,
}

/// A capture in progress.
pub struct Capture {
    started: Instant,
    tracks: Vec<Track>,
}

/// A source that couldn't be opened, and why. The other one still records.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct CaptureWarnings {
    /// For example "Access is denied" when the OS's privacy settings block
    /// the microphone.
    pub microphone: Option<String>,
    pub system: Option<String>,
}

impl Capture {
    /// Starts recording into `dir`: `me.wav` from the microphone, and
    /// `others.wav` from the computer's audio when `with_system` is set.
    /// A meeting keeps recording whichever source opens (a microphone blocked
    /// by privacy settings shouldn't lose the call); it fails only when
    /// nothing can be recorded.
    pub fn start(
        dir: &Path,
        with_system: bool,
        microphone: Option<&str>,
    ) -> Result<(Self, CaptureWarnings)> {
        std::fs::create_dir_all(dir)?;
        let mut tracks = Vec::new();
        let mut warnings = CaptureWarnings::default();
        let mic_name = microphone_owned(microphone);
        match open_track(Speaker::Me, dir.join("me.wav"), move || {
            microphone_device(mic_name)
        }) {
            Ok(track) => tracks.push(track),
            Err(e) if with_system => {
                warn!("Recording without the microphone: {e}");
                warnings.microphone = Some(e.to_string());
            }
            Err(e) => return Err(e),
        }
        if with_system {
            match open_track(Speaker::Others, dir.join("others.wav"), system_device) {
                Ok(track) => tracks.push(track),
                Err(e) => {
                    warn!("Recording without the computer's audio: {e}");
                    warnings.system = Some(e.to_string());
                }
            }
        }
        if tracks.is_empty() {
            return Err(anyhow!(
                "neither the microphone ({}) nor the computer's audio ({}) could be recorded",
                warnings.microphone.as_deref().unwrap_or("unknown error"),
                warnings.system.as_deref().unwrap_or("unknown error"),
            ));
        }
        Ok((
            Self {
                started: Instant::now(),
                tracks,
            },
            warnings,
        ))
    }

    pub fn levels(&self) -> CaptureLevels {
        let level_of = |speaker| {
            self.tracks
                .iter()
                .find(|t| t.speaker == speaker)
                .map(|t| f32::from_bits(t.level.load(Ordering::Relaxed)))
        };
        CaptureLevels {
            elapsed_ms: self.started.elapsed().as_millis() as u64,
            mic: level_of(Speaker::Me),
            system: level_of(Speaker::Others),
            failed: self.tracks.iter().any(|t| t.failed.load(Ordering::Relaxed)),
        }
    }

    pub fn elapsed(&self) -> Duration {
        self.started.elapsed()
    }

    /// Stops every source and finishes the files.
    pub fn finish(self) -> Result<Vec<TrackFile>> {
        let mut files = Vec::new();
        let mut first_error = None;
        for track in self.tracks {
            let _ = track.stop.send(());
            if track.stream_thread.join().is_err() {
                error!("The {:?} capture thread panicked", track.speaker);
            }
            match track.writer_thread.join() {
                Ok(Ok(samples)) => files.push(TrackFile {
                    speaker: track.speaker,
                    path: track.path,
                    samples,
                }),
                Ok(Err(e)) => {
                    error!("Couldn't finish {}: {e}", track.path.display());
                    first_error.get_or_insert(e);
                }
                Err(_) => {
                    first_error.get_or_insert(anyhow!("the audio writer crashed"));
                }
            }
        }
        if files.is_empty() {
            return Err(first_error.unwrap_or_else(|| anyhow!("nothing was recorded")));
        }
        Ok(files)
    }
}

fn microphone_owned(name: Option<&str>) -> Option<String> {
    name.map(str::to_string).filter(|n| !n.trim().is_empty())
}

/// The device's display name.
fn device_name(device: &cpal::Device) -> String {
    device
        .description()
        .map(|d| d.name().to_string())
        .unwrap_or_default()
}

/// The chosen microphone, or the system default.
fn microphone_device(
    preferred: Option<String>,
) -> Result<(cpal::Device, cpal::SupportedStreamConfig)> {
    let host = cpal::default_host();
    let device = preferred
        .as_deref()
        .and_then(|name| {
            host.input_devices().ok()?.find(|d| {
                let dn = device_name(d);
                dn == name || (!dn.is_empty() && (dn.contains(name) || name.contains(&dn)))
            })
        })
        .or_else(|| host.default_input_device())
        .ok_or_else(|| anyhow!("no microphone was found"))?;
    let config = device
        .default_input_config()
        .map_err(|e| anyhow!("the microphone can't record: {e}"))?;
    Ok((device, config))
}

/// The source that carries the computer's sound output.
#[cfg(any(target_os = "macos", target_os = "windows"))]
fn system_device() -> Result<(cpal::Device, cpal::SupportedStreamConfig)> {
    // Opening an input stream on an output device records what it plays:
    // a process tap on macOS, loopback on Windows.
    let host = cpal::default_host();
    let device = host
        .default_output_device()
        .ok_or_else(|| anyhow!("no speakers or headphones were found"))?;
    let config = device
        .default_output_config()
        .map_err(|e| anyhow!("the computer's audio can't be recorded: {e}"))?;
    Ok((device, config))
}

#[cfg(target_os = "linux")]
fn system_device() -> Result<(cpal::Device, cpal::SupportedStreamConfig)> {
    let host = cpal::host_from_id(cpal::HostId::PulseAudio).map_err(|_| {
        anyhow!("recording the computer's audio needs PulseAudio or PipeWire (pipewire-pulse)")
    })?;
    let sink = host
        .default_output_device()
        .and_then(|d| d.id().ok())
        .map(|id| id.id().to_string());
    let monitors: Vec<cpal::Device> = host
        .input_devices()
        .map_err(|e| anyhow!("couldn't list audio sources: {e}"))?
        .filter(|d| d.id().is_ok_and(|id| id.id().ends_with(".monitor")))
        .collect();
    let wanted = sink.map(|s| format!("{s}.monitor"));
    let device = monitors
        .iter()
        .find(|d| d.id().is_ok_and(|id| Some(id.id()) == wanted.as_deref()))
        .or_else(|| monitors.first())
        .cloned()
        .ok_or_else(|| anyhow!("no monitor of the speakers was found"))?;
    let config = device
        .default_input_config()
        .map_err(|e| anyhow!("the computer's audio can't be recorded: {e}"))?;
    Ok((device, config))
}

#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
fn system_device() -> Result<(cpal::Device, cpal::SupportedStreamConfig)> {
    Err(anyhow!(
        "recording the computer's audio isn't supported here"
    ))
}

/// Opens one source on its own thread (audio streams aren't `Send` on every
/// platform) and a writer thread that turns its buffers into a WAV file.
fn open_track<F>(speaker: Speaker, path: PathBuf, pick_device: F) -> Result<Track>
where
    F: FnOnce() -> Result<(cpal::Device, cpal::SupportedStreamConfig)> + Send + 'static,
{
    let (buffers_tx, buffers_rx) = mpsc::channel::<Vec<f32>>();
    let (stop_tx, stop_rx) = mpsc::channel::<()>();
    let (opened_tx, opened_rx) = mpsc::sync_channel::<Result<(u32, u16)>>(1);
    let failed = Arc::new(AtomicBool::new(false));
    let level = Arc::new(AtomicU32::new(0f32.to_bits()));
    let delivered = Arc::new(AtomicUsize::new(0));

    let stream_failed = Arc::clone(&failed);
    let stream_delivered = Arc::clone(&delivered);
    let stream_thread = thread::Builder::new()
        .name(format!("capture-{speaker:?}").to_lowercase())
        .spawn(move || {
            let opened = pick_device().and_then(|(device, config)| {
                let rate = config.sample_rate();
                let channels = config.channels();
                info!(
                    "Recording {:?} from \"{}\" ({} Hz, {} ch, {:?})",
                    speaker,
                    device_name(&device),
                    rate,
                    channels,
                    config.sample_format()
                );
                let stream = build_stream(
                    &device,
                    &config,
                    buffers_tx,
                    stream_failed,
                    stream_delivered,
                )?;
                stream
                    .play()
                    .map_err(|e| anyhow!("couldn't start recording: {e}"))?;
                Ok((stream, rate, channels))
            });
            match opened {
                Ok((stream, rate, channels)) => {
                    let _ = opened_tx.send(Ok((rate, channels)));
                    // Hold the stream until told to stop.
                    let _ = stop_rx.recv();
                    drop(stream);
                }
                Err(e) => {
                    let _ = opened_tx.send(Err(e));
                }
            }
        })?;

    let (rate, channels) = match opened_rx.recv_timeout(Duration::from_secs(10)) {
        Ok(Ok(format)) => format,
        Ok(Err(e)) => {
            let _ = stream_thread.join();
            return Err(e);
        }
        Err(_) => {
            let _ = stop_tx.send(());
            return Err(anyhow!("the audio device didn't respond"));
        }
    };

    let writer_level = Arc::clone(&level);
    let writer_path = path.clone();
    let writer_thread = thread::Builder::new()
        .name(format!("capture-writer-{speaker:?}").to_lowercase())
        .spawn(move || write_track(&writer_path, rate, channels, buffers_rx, &writer_level))?;

    Ok(Track {
        speaker,
        path,
        stop: stop_tx,
        stream_thread,
        writer_thread,
        level,
        failed,
    })
}

fn build_stream(
    device: &cpal::Device,
    config: &cpal::SupportedStreamConfig,
    buffers: mpsc::Sender<Vec<f32>>,
    failed: Arc<AtomicBool>,
    delivered: Arc<AtomicUsize>,
) -> Result<cpal::Stream> {
    let stream_config: cpal::StreamConfig = config.config();
    let on_error = move |e: cpal::Error| {
        error!("Audio capture error: {e}");
        failed.store(true, Ordering::Relaxed);
    };
    match config.sample_format() {
        cpal::SampleFormat::F32 => {
            typed_stream::<f32>(device, stream_config, buffers, on_error, delivered)
        }
        cpal::SampleFormat::I16 => {
            typed_stream::<i16>(device, stream_config, buffers, on_error, delivered)
        }
        cpal::SampleFormat::U16 => {
            typed_stream::<u16>(device, stream_config, buffers, on_error, delivered)
        }
        cpal::SampleFormat::I32 => {
            typed_stream::<i32>(device, stream_config, buffers, on_error, delivered)
        }
        cpal::SampleFormat::U8 => {
            typed_stream::<u8>(device, stream_config, buffers, on_error, delivered)
        }
        cpal::SampleFormat::F64 => {
            typed_stream::<f64>(device, stream_config, buffers, on_error, delivered)
        }
        other => Err(anyhow!("unsupported sample format {other:?}")),
    }
}

fn typed_stream<T>(
    device: &cpal::Device,
    config: cpal::StreamConfig,
    buffers: mpsc::Sender<Vec<f32>>,
    on_error: impl FnMut(cpal::Error) + Send + 'static,
    delivered: Arc<AtomicUsize>,
) -> Result<cpal::Stream>
where
    T: SizedSample,
    f32: FromSample<T>,
{
    device
        .build_input_stream::<T, _, _>(
            config,
            move |data: &[T], _: &cpal::InputCallbackInfo| {
                let buffer: Vec<f32> = data.iter().map(|&s| f32::from_sample_(s)).collect();
                delivered.fetch_add(buffer.len(), Ordering::Relaxed);
                // The writer only goes away once capture has stopped.
                let _ = buffers.send(buffer);
            },
            on_error,
            None,
        )
        .map_err(|e| anyhow!("couldn't open the audio device: {e}"))
}

/// Resamples buffers to 16 kHz mono and writes them as 16-bit PCM, the
/// format the rest of the app reads. Returns the samples written.
fn write_track(
    path: &Path,
    rate: u32,
    channels: u16,
    buffers: mpsc::Receiver<Vec<f32>>,
    level: &AtomicU32,
) -> Result<usize> {
    let spec = hound::WavSpec {
        channels: 1,
        sample_rate: SAMPLE_RATE,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };
    let mut writer = hound::WavWriter::create(path, spec)?;
    let mut resampler = StreamResampler::new(rate, channels);
    let mut out = Vec::with_capacity(4096);
    let mut written = 0usize;
    let mut last_flush = Instant::now();
    // Ends when the stream is dropped and the sender with it.
    for buffer in buffers {
        out.clear();
        resampler.process(&buffer, &mut out);
        if out.is_empty() {
            continue;
        }
        let rms = (out.iter().map(|s| s * s).sum::<f32>() / out.len() as f32).sqrt();
        level.store(rms.to_bits(), Ordering::Relaxed);
        for &sample in &out {
            writer.write_sample((sample.clamp(-1.0, 1.0) * i16::MAX as f32) as i16)?;
        }
        written += out.len();
        if last_flush.elapsed() >= FLUSH_EVERY {
            writer.flush()?;
            last_flush = Instant::now();
        }
    }
    writer.finalize()?;
    Ok(written)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("t2m-{name}-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn read_wav(path: &Path) -> Vec<f32> {
        hound::WavReader::open(path)
            .unwrap()
            .into_samples::<i16>()
            .map(|s| s.unwrap() as f32 / i16::MAX as f32)
            .collect()
    }

    #[test]
    fn writes_buffers_as_16k_mono_wav() {
        let dir = temp_dir("capture");
        let path = dir.join("track.wav");
        let (tx, rx) = mpsc::channel();
        // 0.5 s of 48 kHz stereo at a steady level.
        for _ in 0..10 {
            tx.send(vec![0.25f32; 2 * 2_400]).unwrap();
        }
        drop(tx);
        let level = AtomicU32::new(0);
        let written = write_track(&path, 48_000, 2, rx, &level).unwrap();
        assert!((7_990..=8_010).contains(&written), "{written}");
        assert!((f32::from_bits(level.load(Ordering::Relaxed)) - 0.25).abs() < 0.01);
        let samples = read_wav(&path);
        assert_eq!(samples.len(), written);
        assert!((samples[4_000] - 0.25).abs() < 0.01);
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Writes a 2 s, 440 Hz tone at 48 kHz stereo for the player.
    fn write_tone(path: &Path) {
        let spec = hound::WavSpec {
            channels: 2,
            sample_rate: 48_000,
            bits_per_sample: 16,
            sample_format: hound::SampleFormat::Int,
        };
        let mut writer = hound::WavWriter::create(path, spec).unwrap();
        for i in 0..96_000 {
            let v = 0.3 * (i as f32 * 440.0 * std::f32::consts::TAU / 48_000.0).sin();
            let s = (v * i16::MAX as f32) as i16;
            writer.write_sample(s).unwrap();
            writer.write_sample(s).unwrap();
        }
        writer.finalize().unwrap();
    }

    /// Plays `path` through the default output with the OS's own player.
    #[cfg(not(target_os = "windows"))]
    fn play(path: &Path) {
        #[cfg(target_os = "macos")]
        let status = std::process::Command::new("afplay").arg(path).status();
        #[cfg(not(target_os = "macos"))]
        let status = std::process::Command::new("paplay").arg(path).status();
        let status = status.expect("couldn't run the audio player");
        assert!(status.success(), "the player failed: {status}");
    }

    /// Plays a 2 s tone on the default output from this process: a player
    /// started from a CI service may not reach the audio engine.
    #[cfg(target_os = "windows")]
    fn play(_path: &Path) {
        let device = cpal::default_host()
            .default_output_device()
            .expect("an output device");
        let config = device.default_output_config().expect("an output config");
        eprintln!("playing on \"{}\" ({config:?})", device_name(&device));
        let rate = config.sample_rate() as f32;
        let channels = config.channels() as usize;
        let mut n = 0u64;
        let mut next = move || {
            n += 1;
            0.3 * (n as f32 * 440.0 * std::f32::consts::TAU / rate).sin()
        };
        let stream = match config.sample_format() {
            cpal::SampleFormat::F32 => device.build_output_stream::<f32, _, _>(
                config.config(),
                move |data: &mut [f32], _| {
                    for frame in data.chunks_mut(channels) {
                        let v = next();
                        frame.fill(v);
                    }
                },
                |e| eprintln!("playback error: {e}"),
                None,
            ),
            cpal::SampleFormat::I16 => device.build_output_stream::<i16, _, _>(
                config.config(),
                move |data: &mut [i16], _| {
                    for frame in data.chunks_mut(channels) {
                        let v = (next() * i16::MAX as f32) as i16;
                        frame.fill(v);
                    }
                },
                |e| eprintln!("playback error: {e}"),
                None,
            ),
            other => panic!("unsupported output format {other:?}"),
        }
        .expect("an output stream");
        stream.play().expect("playback to start");
        thread::sleep(Duration::from_secs(2));
        drop(stream);
    }

    fn list_devices() {
        for host_id in cpal::available_hosts() {
            let Ok(host) = cpal::host_from_id(host_id) else {
                continue;
            };
            eprintln!("host {host_id:?}");
            if let Some(d) = host.default_output_device() {
                eprintln!("  default output: {}", device_name(&d));
            }
            if let Some(d) = host.default_input_device() {
                eprintln!("  default input: {}", device_name(&d));
            }
        }
    }

    /// Plays a tone through the default output and checks the "Others"
    /// track recorded it: the real capture path of each OS (process tap on
    /// macOS, loopback on Windows, the PulseAudio monitor on Linux). Needs
    /// an output device and, on macOS, the System Audio Recording permission:
    /// `cargo test -p marshmemos-capture -- --ignored --nocapture`
    #[test]
    #[ignore = "needs an audio output device (and on macOS, permission)"]
    fn records_the_computers_audio() {
        list_devices();
        let dir = temp_dir("loopback");
        let tone_path = dir.join("tone.wav");
        write_tone(&tone_path);

        let (capture, warnings) = Capture::start(&dir, true, None).unwrap();
        eprintln!("warnings: {warnings:?}");
        assert!(warnings.system.is_none(), "{warnings:?}");
        thread::sleep(Duration::from_millis(500));
        play(&tone_path);
        thread::sleep(Duration::from_millis(500));
        let levels = capture.levels();
        eprintln!("levels while recording: {levels:?}");
        let tracks = capture.finish().unwrap();
        for track in &tracks {
            let samples = read_wav(&track.path);
            let loud = samples.iter().filter(|s| s.abs() > 0.05).count();
            eprintln!(
                "{:?} track: {} samples, {loud} loud",
                track.speaker,
                samples.len()
            );
        }
        let others = tracks
            .iter()
            .find(|t| t.speaker == Speaker::Others)
            .expect("an Others track");
        if std::env::var_os("MARSHMEMOS_LOOPBACK_UNAVAILABLE").is_some() {
            // A machine whose audio engine returns silence for loopback (an
            // independent WASAPI client heard nothing either). Still require
            // the loopback stream to deliver audio at the right rate, and the
            // tone to reach the microphone track through the virtual cable.
            let others = read_wav(&others.path);
            assert!(others.len() >= 2 * SAMPLE_RATE as usize, "{}", others.len());
            let me = tracks
                .iter()
                .find(|t| t.speaker == Speaker::Me)
                .expect("a microphone track");
            let loud = read_wav(&me.path).iter().filter(|s| s.abs() > 0.05).count();
            assert!(
                loud > 8_000,
                "the tone didn't reach the microphone track: {loud}"
            );
            eprintln!("loopback unavailable on this machine: checked stream and microphone only");
            let _ = std::fs::remove_dir_all(&dir);
            return;
        }
        let samples = read_wav(&others.path);
        let loud = samples.iter().filter(|s| s.abs() > 0.05).count();
        eprintln!(
            "Others track: {} samples ({:.1}s), {loud} loud",
            samples.len(),
            samples.len() as f32 / SAMPLE_RATE as f32
        );
        assert!(
            loud > 8_000,
            "only {loud} loud samples of {}",
            samples.len()
        );
        let _ = std::fs::remove_dir_all(&dir);
    }
}
