//! Marshmemos Local AI: AI cleanup with no API key and no network.
//!
//! A small open model runs in `llama-server` (llama.cpp, MIT), which ships
//! inside the app as a Tauri sidecar built by `scripts/build-llama-server.sh`.
//! The model is downloaded on request from Hugging Face, pinned by commit and
//! SHA-256. The server starts on first use, listens on 127.0.0.1 only, and
//! stops after a few idle minutes to give its memory back.
//!
//! The server runs under a guardian: this executable started with
//! [`GUARDIAN_FLAG`], which kills the server when its stdin closes. Marshmemos
//! holds the other end, so a crash or force-quit can't leave a model using
//! gigabytes of RAM in the background.

use futures_util::StreamExt;
use log::{debug, info, warn};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use specta::Type;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

/// Provider id of Local AI in the AI cleanup provider list.
pub const LOCAL_AI_PROVIDER_ID: &str = "local_ai";

/// Argument that turns this executable into the server's guardian.
pub const GUARDIAN_FLAG: &str = "--marshmemos-local-ai-guardian";

/// How long the server may sit unused before it is stopped.
const IDLE_SHUTDOWN: Duration = Duration::from_secs(10 * 60);
/// How long a cold start (loading the model from disk) may take.
const STARTUP_TIMEOUT: Duration = Duration::from_secs(120);
const CONTEXT_TOKENS: u32 = 4096;

/// A model Local AI can run.
#[derive(Debug, Clone, Copy)]
pub struct LocalModel {
    pub id: &'static str,
    pub name: &'static str,
    repo: &'static str,
    /// Hugging Face commit the file is pinned to.
    revision: &'static str,
    pub file: &'static str,
    sha256: &'static str,
    pub size_bytes: u64,
    pub license: &'static str,
}

impl LocalModel {
    fn url(&self) -> String {
        format!(
            "https://huggingface.co/{}/resolve/{}/{}",
            self.repo, self.revision, self.file
        )
    }
}

/// The models offered, smallest first. Both are Apache-2.0 instruct models
/// without a "thinking" phase, which only adds latency to cleanup.
pub const MODELS: &[LocalModel] = &[
    LocalModel {
        id: "qwen2.5-1.5b-instruct-q4",
        name: "Fast (Qwen2.5 1.5B)",
        repo: "Qwen/Qwen2.5-1.5B-Instruct-GGUF",
        revision: "91cad51170dc346986eccefdc2dd33a9da36ead9",
        file: "qwen2.5-1.5b-instruct-q4_k_m.gguf",
        sha256: "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e",
        size_bytes: 1_117_320_736,
        license: "Apache-2.0",
    },
    LocalModel {
        id: "qwen3-4b-instruct-2507-q4",
        name: "Polished (Qwen3 4B)",
        repo: "unsloth/Qwen3-4B-Instruct-2507-GGUF",
        revision: "a06e946bb6b655725eafa393f4a9745d460374c9",
        file: "Qwen3-4B-Instruct-2507-Q4_K_M.gguf",
        sha256: "3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597",
        size_bytes: 2_497_281_120,
        license: "Apache-2.0",
    },
];

pub fn model(id: &str) -> Option<&'static LocalModel> {
    MODELS.iter().find(|m| m.id == id)
}

// --- Locations ----------------------------------------------------------------

static MODELS_DIR: OnceLock<PathBuf> = OnceLock::new();

/// Records where models live. Called once at startup.
pub fn init(app: &tauri::AppHandle) {
    match crate::portable::app_data_dir(app) {
        Ok(dir) => {
            let _ = MODELS_DIR.set(dir.join("local-ai"));
        }
        Err(e) => warn!("Local AI has no data directory: {e}"),
    }
}

fn models_dir() -> Option<&'static PathBuf> {
    MODELS_DIR.get()
}

fn model_path(m: &LocalModel) -> Option<PathBuf> {
    models_dir().map(|d| d.join(m.file))
}

pub fn is_downloaded(m: &LocalModel) -> bool {
    model_path(m)
        .and_then(|p| std::fs::metadata(p).ok())
        .is_some_and(|meta| meta.len() == m.size_bytes)
}

/// The llama-server executable: the bundled sidecar next to this executable,
/// `MARSHMEMOS_LLAMA_SERVER`, the dev build from `scripts/build-llama-server.sh`,
/// or `llama-server` on PATH.
pub fn server_binary() -> Option<PathBuf> {
    let name = format!("llama-server{}", std::env::consts::EXE_SUFFIX);
    if let Some(path) = std::env::var_os("MARSHMEMOS_LLAMA_SERVER").map(PathBuf::from) {
        if path.is_file() {
            return Some(path);
        }
    }
    if let Some(dir) = std::env::current_exe()
        .ok()
        .and_then(|e| e.parent().map(Path::to_path_buf))
    {
        let bundled = dir.join(&name);
        if bundled.is_file() {
            return Some(bundled);
        }
    }
    #[cfg(debug_assertions)]
    {
        let triple = env!("MARSHMEMOS_TARGET_TRIPLE");
        let dev = Path::new(env!("CARGO_MANIFEST_DIR")).join(format!(
            "binaries/llama-server-{triple}{}",
            std::env::consts::EXE_SUFFIX
        ));
        if dev.is_file() {
            return Some(dev);
        }
    }
    std::env::var_os("PATH").and_then(|paths| {
        std::env::split_paths(&paths)
            .map(|p| p.join(&name))
            .find(|p| p.is_file())
    })
}

// --- Download -----------------------------------------------------------------

#[derive(Debug, Clone, Default)]
struct DownloadState {
    model_id: String,
    done: u64,
    total: u64,
    error: Option<String>,
}

static DOWNLOAD: Mutex<Option<DownloadState>> = Mutex::new(None);
static CANCEL_DOWNLOAD: AtomicBool = AtomicBool::new(false);

fn set_download(state: Option<DownloadState>) {
    if let Ok(mut slot) = DOWNLOAD.lock() {
        *slot = state;
    }
}

/// Downloads `m`, checking its size and SHA-256 before it is used.
pub async fn download(m: &'static LocalModel) -> Result<(), String> {
    let dir = models_dir().ok_or("no data directory")?;
    std::fs::create_dir_all(dir).map_err(|e| format!("can't create {}: {e}", dir.display()))?;
    {
        let mut slot = DOWNLOAD.lock().map_err(|_| "download state poisoned")?;
        if slot.as_ref().is_some_and(|s| s.error.is_none()) {
            return Err("a download is already running".into());
        }
        *slot = Some(DownloadState {
            model_id: m.id.to_string(),
            total: m.size_bytes,
            ..Default::default()
        });
    }
    CANCEL_DOWNLOAD.store(false, Ordering::SeqCst);
    let result = download_inner(m, dir).await;
    match &result {
        Ok(()) => set_download(None),
        Err(e) => {
            warn!("Local AI download of {} failed: {e}", m.id);
            set_download(Some(DownloadState {
                model_id: m.id.to_string(),
                total: m.size_bytes,
                error: Some(e.clone()),
                ..Default::default()
            }));
        }
    }
    result
}

async fn download_inner(m: &LocalModel, dir: &Path) -> Result<(), String> {
    let final_path = dir.join(m.file);
    let part_path = dir.join(format!("{}.part", m.file));
    let response = reqwest::Client::builder()
        .user_agent("Marshmemos")
        .connect_timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?
        .get(m.url())
        .send()
        .await
        .map_err(|e| format!("can't reach Hugging Face: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("download failed with HTTP {}", response.status()));
    }

    let mut file =
        std::fs::File::create(&part_path).map_err(|e| format!("can't write the model: {e}"))?;
    let mut hasher = Sha256::new();
    let mut done: u64 = 0;
    let mut last_report = Instant::now();
    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        if CANCEL_DOWNLOAD.load(Ordering::SeqCst) {
            drop(file);
            let _ = std::fs::remove_file(&part_path);
            return Err("cancelled".into());
        }
        let chunk = chunk.map_err(|e| format!("the download was interrupted: {e}"))?;
        file.write_all(&chunk)
            .map_err(|e| format!("can't write the model (disk full?): {e}"))?;
        hasher.update(&chunk);
        done += chunk.len() as u64;
        if done > m.size_bytes {
            return Err("the file is larger than expected".into());
        }
        if last_report.elapsed() > Duration::from_millis(200) {
            last_report = Instant::now();
            if let Ok(mut slot) = DOWNLOAD.lock() {
                if let Some(state) = slot.as_mut() {
                    state.done = done;
                }
            }
        }
    }
    file.flush().map_err(|e| e.to_string())?;
    drop(file);

    let digest = marshmemos_core::license::encode_hex(&hasher.finalize());
    if done != m.size_bytes || digest != m.sha256 {
        let _ = std::fs::remove_file(&part_path);
        return Err(format!(
            "the download didn't match its checksum ({done} bytes, sha256 {digest})"
        ));
    }
    std::fs::rename(&part_path, &final_path).map_err(|e| e.to_string())?;
    info!("Local AI model {} downloaded and verified", m.id);
    Ok(())
}

pub fn cancel_download() {
    CANCEL_DOWNLOAD.store(true, Ordering::SeqCst);
}

pub fn delete(m: &LocalModel) -> Result<(), String> {
    if SERVER
        .lock()
        .ok()
        .and_then(|s| s.as_ref().map(|s| s.model_id))
        == Some(m.id)
    {
        stop();
    }
    if let Some(path) = model_path(m) {
        if path.exists() {
            std::fs::remove_file(&path).map_err(|e| format!("can't delete the model: {e}"))?;
        }
    }
    Ok(())
}

// --- Server -------------------------------------------------------------------

struct Server {
    model_id: &'static str,
    port: u16,
    guardian: Child,
    last_used: Instant,
}

static SERVER: Mutex<Option<Server>> = Mutex::new(None);
/// Serializes starts, so two dictations don't launch two servers.
static STARTING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

fn free_port() -> Result<u16, String> {
    let listener =
        std::net::TcpListener::bind("127.0.0.1:0").map_err(|e| format!("no free port: {e}"))?;
    listener
        .local_addr()
        .map(|a| a.port())
        .map_err(|e| e.to_string())
}

fn server_args(model: &Path, port: u16) -> Vec<String> {
    vec![
        "--model".into(),
        model.display().to_string(),
        "--host".into(),
        "127.0.0.1".into(),
        "--port".into(),
        port.to_string(),
        "--ctx-size".into(),
        CONTEXT_TOKENS.to_string(),
        "--n-gpu-layers".into(),
        "99".into(),
        "--parallel".into(),
        "1".into(),
        "--jinja".into(),
        "--no-webui".into(),
    ]
}

/// Base URL (`http://127.0.0.1:<port>/v1`) of a server running `model_id`,
/// starting one if needed.
pub async fn ensure_running(model_id: &str) -> Result<String, String> {
    let m = model(model_id).ok_or_else(|| format!("unknown Local AI model '{model_id}'"))?;
    if !is_downloaded(m) {
        return Err(format!("{} isn't downloaded yet", m.name));
    }
    let _starting = STARTING.lock().await;

    if let Ok(mut slot) = SERVER.lock() {
        if let Some(server) = slot.as_mut() {
            let alive = matches!(server.guardian.try_wait(), Ok(None));
            if alive && server.model_id == m.id {
                server.last_used = Instant::now();
                return Ok(format!("http://127.0.0.1:{}/v1", server.port));
            }
        }
    }
    stop();

    let binary = server_binary().ok_or("this build doesn't include Local AI")?;
    let model_file = model_path(m).ok_or("no data directory")?;
    let port = free_port()?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut command = Command::new(exe);
    command
        .arg(GUARDIAN_FLAG)
        .arg(&binary)
        .args(server_args(&model_file, port))
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let guardian = command
        .spawn()
        .map_err(|e| format!("can't start Local AI: {e}"))?;
    info!("Starting Local AI ({}) on port {port}", m.id);
    if let Ok(mut slot) = SERVER.lock() {
        *slot = Some(Server {
            model_id: m.id,
            port,
            guardian,
            last_used: Instant::now(),
        });
    }

    let started = Instant::now();
    let health = format!("http://127.0.0.1:{port}/health");
    let client = reqwest::Client::new();
    loop {
        let exited = SERVER
            .lock()
            .ok()
            .and_then(|mut s| s.as_mut().map(|s| s.guardian.try_wait()))
            .is_some_and(|r| !matches!(r, Ok(None)));
        if exited {
            stop();
            return Err("Local AI stopped while starting (not enough memory?)".into());
        }
        if let Ok(response) = client
            .get(&health)
            .timeout(Duration::from_secs(2))
            .send()
            .await
        {
            if response.status().is_success() {
                info!("Local AI ready in {:?}", started.elapsed());
                break;
            }
        }
        if started.elapsed() > STARTUP_TIMEOUT {
            stop();
            return Err("Local AI took too long to start".into());
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }
    Ok(format!("http://127.0.0.1:{port}/v1"))
}

/// Notes that the server was just used, postponing its idle shutdown.
pub fn touch() {
    if let Ok(mut slot) = SERVER.lock() {
        if let Some(server) = slot.as_mut() {
            server.last_used = Instant::now();
        }
    }
}

pub fn is_running() -> bool {
    SERVER.lock().ok().is_some_and(|mut s| {
        s.as_mut()
            .is_some_and(|s| matches!(s.guardian.try_wait(), Ok(None)))
    })
}

/// Stops the server. Closing the guardian's stdin makes it kill the server.
pub fn stop() {
    let server = SERVER.lock().ok().and_then(|mut s| s.take());
    if let Some(mut server) = server {
        debug!("Stopping Local AI");
        drop(server.guardian.stdin.take());
        let deadline = Instant::now() + Duration::from_secs(3);
        while Instant::now() < deadline {
            if !matches!(server.guardian.try_wait(), Ok(None)) {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        let _ = server.guardian.kill();
        let _ = server.guardian.wait();
    }
}

/// Starts the background check that stops an idle server.
pub fn start_idle_watcher() {
    std::thread::Builder::new()
        .name("local-ai-idle".into())
        .spawn(|| loop {
            std::thread::sleep(Duration::from_secs(30));
            let idle = SERVER
                .lock()
                .ok()
                .and_then(|s| s.as_ref().map(|s| s.last_used.elapsed()))
                .is_some_and(|idle| idle > IDLE_SHUTDOWN);
            if idle {
                info!("Local AI idle for {IDLE_SHUTDOWN:?}; stopping it to free memory");
                stop();
            }
        })
        .map(|_| ())
        .unwrap_or_else(|e| warn!("Could not start the Local AI idle watcher: {e}"));
}

// --- Guardian -----------------------------------------------------------------

pub fn is_guardian_invocation() -> bool {
    std::env::args_os()
        .nth(1)
        .is_some_and(|a| a == GUARDIAN_FLAG)
}

/// Runs `llama-server` with the remaining arguments and kills it when stdin
/// closes. Returns the exit code.
pub fn run_guardian() -> i32 {
    let mut args = std::env::args_os().skip(2);
    let Some(binary) = args.next() else {
        return 2;
    };
    let mut command = Command::new(binary);
    command
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let mut child = match command.spawn() {
        Ok(child) => child,
        Err(_) => return 3,
    };
    let child_id = child.id();
    // When the parent closes our stdin (on purpose or by dying), stop the server.
    std::thread::spawn(move || {
        let mut sink = Vec::new();
        let _ = std::io::Read::read_to_end(&mut std::io::stdin(), &mut sink);
        kill_pid(child_id);
    });
    match child.wait() {
        Ok(status) => status.code().unwrap_or(0),
        Err(_) => 1,
    }
}

fn kill_pid(pid: u32) {
    #[cfg(unix)]
    unsafe {
        libc::kill(pid as libc::pid_t, libc::SIGTERM);
    }
    #[cfg(windows)]
    {
        let _ = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
}

// --- Commands -----------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct LocalModelStatus {
    pub id: String,
    pub name: String,
    pub size_bytes: f64,
    pub license: String,
    pub downloaded: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct LocalAiDownload {
    pub model_id: String,
    pub done_bytes: f64,
    pub total_bytes: f64,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct LocalAiStatus {
    /// Whether this build includes the llama-server sidecar.
    pub available: bool,
    pub running: bool,
    pub models: Vec<LocalModelStatus>,
    pub download: Option<LocalAiDownload>,
}

#[tauri::command]
#[specta::specta]
pub fn get_local_ai_status() -> LocalAiStatus {
    let download = DOWNLOAD
        .lock()
        .ok()
        .and_then(|d| d.clone())
        .map(|d| LocalAiDownload {
            model_id: d.model_id,
            done_bytes: d.done as f64,
            total_bytes: d.total as f64,
            error: d.error,
        });
    LocalAiStatus {
        available: server_binary().is_some(),
        running: is_running(),
        models: MODELS
            .iter()
            .map(|m| LocalModelStatus {
                id: m.id.to_string(),
                name: m.name.to_string(),
                size_bytes: m.size_bytes as f64,
                license: m.license.to_string(),
                downloaded: is_downloaded(m),
            })
            .collect(),
        download,
    }
}

/// Downloads a model; returns when it finishes. Poll `get_local_ai_status`
/// for progress.
#[tauri::command]
#[specta::specta]
pub async fn download_local_ai_model(model_id: String) -> Result<(), String> {
    let m = model(&model_id).ok_or("unknown model")?;
    download(m).await
}

#[tauri::command]
#[specta::specta]
pub fn cancel_local_ai_download() {
    cancel_download();
}

#[tauri::command]
#[specta::specta]
pub fn delete_local_ai_model(model_id: String) -> Result<(), String> {
    let m = model(&model_id).ok_or("unknown model")?;
    delete(m)
}

/// Makes Local AI with `model_id` the AI cleanup provider and turns cleanup on.
#[tauri::command]
#[specta::specta]
pub fn use_local_ai_model(app: tauri::AppHandle, model_id: String) -> Result<(), String> {
    let m = model(&model_id).ok_or("unknown model")?;
    if !is_downloaded(m) {
        return Err("download the model first".into());
    }
    let mut settings = crate::settings::get_settings(&app);
    settings.post_process_provider_id = LOCAL_AI_PROVIDER_ID.to_string();
    settings
        .post_process_models
        .insert(LOCAL_AI_PROVIDER_ID.to_string(), m.id.to_string());
    crate::settings::write_settings(&app, settings);
    // Turn cleanup on the same way the toggle does, so its shortcut registers.
    crate::shortcut::change_post_process_enabled_setting(app, true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn models_are_pinned() {
        for m in MODELS {
            assert_eq!(m.sha256.len(), 64, "{}", m.id);
            assert_eq!(m.revision.len(), 40, "{}", m.id);
            assert!(m.url().starts_with("https://huggingface.co/"));
            assert!(m.url().contains(m.revision));
            assert!(m.size_bytes > 100_000_000);
        }
    }

    #[test]
    fn server_listens_on_loopback_only() {
        let args = server_args(Path::new("/m.gguf"), 4242);
        let host = args.iter().position(|a| a == "--host").unwrap();
        assert_eq!(args[host + 1], "127.0.0.1");
        assert!(args.contains(&"4242".to_string()));
    }

    #[test]
    fn unknown_models_are_rejected() {
        assert!(model("nope").is_none());
        assert!(tauri::async_runtime::block_on(ensure_running("nope")).is_err());
    }
}
