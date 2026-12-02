//! `marshmemos-license`: creates the signing keypair and issues license keys.
//!
//! ```text
//! marshmemos-license keygen --out ~/marshmemos-signing.key
//! marshmemos-license issue --secret-file ~/marshmemos-signing.key --id order_123 --email a@b.com
//! marshmemos-license verify --public-key <hex> <KEY>
//! marshmemos-license verify-activation --public-key <hex> --license <id> --device <hash> <TOKEN>
//! ```
//!
//! The secret key file must never be committed or shipped. The public key is
//! baked into release builds through the `MARSHMEMOS_LICENSE_PUBLIC_KEY`
//! environment variable at compile time.

use clap::{Parser, Subcommand};
use marshmemos_core::license::{self, issue, LicensePayload};
use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::process::ExitCode;

#[derive(Parser)]
#[command(name = "marshmemos-license", about = "Marshmemos license keys")]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Create a new signing keypair. Writes the secret to --out and prints the public key.
    Keygen {
        /// File for the secret key. Refuses to overwrite an existing file.
        #[arg(long)]
        out: PathBuf,
    },
    /// Issue a license key.
    Issue {
        /// File holding the secret key (from `keygen`).
        #[arg(long, conflicts_with = "secret_env")]
        secret_file: Option<PathBuf>,
        /// Read the secret key from this environment variable instead.
        #[arg(long)]
        secret_env: Option<String>,
        /// Unique license id, such as the order id. Used to revoke the key.
        #[arg(long)]
        id: String,
        #[arg(long)]
        email: String,
        #[arg(long, default_value = "")]
        name: String,
        #[arg(long, default_value = "lifetime")]
        plan: String,
        /// Issue date (YYYY-MM-DD). Defaults to today (UTC).
        #[arg(long)]
        issued: Option<String>,
        /// Print the key as JSON with its payload.
        #[arg(long)]
        json: bool,
    },
    /// Check a key against a public key.
    Verify {
        #[arg(long)]
        public_key: String,
        key: String,
    },
    /// Check an activation the license server issued, as the app does.
    VerifyActivation {
        #[arg(long)]
        public_key: String,
        /// The license id it should be for.
        #[arg(long)]
        license: String,
        /// The hashed device id it should be for.
        #[arg(long)]
        device: String,
        token: String,
    },
}

fn today_utc() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let days = (secs / 86_400) as i64;
    // Civil-from-days (Howard Hinnant), valid for the Gregorian calendar.
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };
    format!("{y:04}-{m:02}-{d:02}")
}

fn run(cli: Cli) -> Result<(), String> {
    match cli.command {
        Command::Keygen { out } => {
            if out.exists() {
                return Err(format!(
                    "{} already exists; not overwriting it",
                    out.display()
                ));
            }
            let (secret, public) = issue::generate_keypair();
            let mut options = fs::OpenOptions::new();
            options.write(true).create_new(true);
            #[cfg(unix)]
            {
                use std::os::unix::fs::OpenOptionsExt;
                options.mode(0o600);
            }
            let mut file = options
                .open(&out)
                .map_err(|e| format!("can't create {}: {e}", out.display()))?;
            writeln!(file, "{secret}").map_err(|e| e.to_string())?;
            println!(
                "Secret key written to {} (keep it private and backed up).",
                out.display()
            );
            println!(
                "Public key (set MARSHMEMOS_LICENSE_PUBLIC_KEY to this when building releases):"
            );
            println!("{public}");
            Ok(())
        }
        Command::Issue {
            secret_file,
            secret_env,
            id,
            email,
            name,
            plan,
            issued,
            json,
        } => {
            let secret_hex = match (secret_file, secret_env) {
                (Some(path), _) => fs::read_to_string(&path)
                    .map_err(|e| format!("can't read {}: {e}", path.display()))?,
                (None, Some(var)) => std::env::var(&var)
                    .map_err(|_| format!("environment variable {var} is not set"))?,
                (None, None) => return Err("pass --secret-file or --secret-env".into()),
            };
            let secret = issue::parse_secret_key(&secret_hex)
                .ok_or("the secret key isn't 64 hex characters")?;
            if id.trim().is_empty() || email.trim().is_empty() {
                return Err("--id and --email must not be empty".into());
            }
            let payload = LicensePayload {
                v: 1,
                id: id.trim().to_string(),
                email: email.trim().to_string(),
                name: name.trim().to_string(),
                plan,
                issued: issued.unwrap_or_else(today_utc),
            };
            let key = issue::issue(&payload, &secret);
            // Never hand out a key the app would reject.
            license::verify(&key, &secret.verifying_key(), &[])
                .map_err(|e| format!("issued key failed its own check: {}", e.as_str()))?;
            if json {
                println!("{}", serde_json::json!({ "key": key, "payload": payload }));
            } else {
                println!("{key}");
            }
            Ok(())
        }
        Command::Verify { public_key, key } => {
            let pk = license::parse_public_key(&public_key)
                .map_err(|_| "the public key isn't 64 hex characters")?;
            let payload = license::verify(&key, &pk, &[])
                .map_err(|e| format!("invalid key: {}", e.as_str()))?;
            println!(
                "{}",
                serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())?
            );
            Ok(())
        }
        Command::VerifyActivation {
            public_key,
            license: license_id,
            device,
            token,
        } => {
            let pk = license::parse_public_key(&public_key)
                .map_err(|_| "the public key isn't 64 hex characters")?;
            let payload = license::verify_activation(&token, &pk, &license_id, &device)
                .map_err(|e| format!("invalid activation: {}", e.as_str()))?;
            println!(
                "{}",
                serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())?
            );
            Ok(())
        }
    }
}

fn main() -> ExitCode {
    match run(Cli::parse()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("error: {message}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::today_utc;

    #[test]
    fn today_is_an_iso_date() {
        let d = today_utc();
        assert_eq!(d.len(), 10);
        assert_eq!(&d[4..5], "-");
        assert!(d.starts_with("20"));
    }
}
