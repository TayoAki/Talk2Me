# Releasing Marshmemos

Releases are built by the **Release** workflow (`.github/workflows/release.yml`).
It builds all seven platform targets from scratch and uploads them to a **draft**
GitHub release named `v<version>`. You review the draft and publish it by hand.

The license public key is the only setting a release can't do without. Every
signer (Apple, Windows, updater) runs only when its secrets and variables are
set. Without them, the build still succeeds, the job log warns about what was
skipped, and that part ships unsigned.

Secrets and variables are set under **Settings → Secrets and variables →
Actions**, on the **Secrets** and **Variables** tabs (repository level).

## One-time setup

### 1. License keypair (required)

From `app/src-tauri`, write the secret key to a file **outside the repository**:

```bash
cargo run -p marshmemos-license -- keygen --out ~/marshmemos-license-secret.key
```

It prints the public key (64 hex characters). Save it as the repository
**variable** `MARSHMEMOS_LICENSE_PUBLIC_KEY` (a variable, not a secret: it's
public and is compiled into every build). The Release workflow stops before
creating a draft if this variable is missing or malformed.

The secret key file signs license keys:

- Keep it offline and back it up. If you lose it, you can't issue keys that
  shipped builds accept.
- Never commit it or store it in GitHub. Its only other home is the license
  Worker's `LICENSE_SECRET_KEY` secret (see `license-server/README.md`).
- If it leaks, anyone can mint keys. You would need a new keypair and a
  release, and every existing key would stop working.

### 2. Buy link (optional)

Set the **variable** `MARSHMEMOS_BUY_URL` to where the app's Buy button should go,
such as your Stripe Payment Link. If it's unset, builds use the default in
`app/src-tauri/src/licensing.rs` and the release log warns.

### 3. Updater signing (recommended)

From `app/` (so `bunx` uses the project's Tauri CLI), generate the updater
keypair outside the repository:

```bash
bunx tauri signer generate -w ~/.tauri/marshmemos-updater.key
```

That writes the private key to `~/.tauri/marshmemos-updater.key` and the public key
to `~/.tauri/marshmemos-updater.key.pub`. Set:

- **secret** `TAURI_SIGNING_PRIVATE_KEY`: the contents of the `.key` file.
- **secret** `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the password you chose
  (leave it unset if the key has no password).
- **variable** `TAURI_UPDATER_PUBKEY`: the contents of the `.key.pub` file.

When the secret key and the variable are both set, release builds add a config
that sets `plugins.updater.pubkey` and `bundle.createUpdaterArtifacts: true`. The
release then gets `.sig` files and a `latest.json` that the app fetches from
`https://github.com/TayoAki/Talk2Me/releases/latest/download/latest.json`.

Two things to know:

- `app/src-tauri/tauri.conf.json` ships with an empty pubkey. A build made
  without `TAURI_UPDATER_PUBKEY` can never verify an update, so its users have
  to reinstall by hand. Set up the updater before your first public release.
- Installed apps only trust the public key they were built with. Keep the
  private key backed up and don't replace it: losing it strands every
  installed copy on its current version.

### 4. macOS signing and notarization

You need an Apple Developer Program membership and a **Developer ID
Application** certificate.

1. In Keychain Access, export the certificate together with its private key as
   a `.p12` file, and choose an export password.
2. Set **secret** `APPLE_CERTIFICATE` to the file's base64 text
   (`base64 -i DeveloperID.p12 | pbcopy`) and **secret**
   `APPLE_CERTIFICATE_PASSWORD` to the export password.
3. For notarization, set **secrets** `APPLE_ID` (your Apple Account email),
   `APPLE_PASSWORD` (an app-specific password created at account.apple.com,
   not your account password) and `APPLE_TEAM_ID` (your 10-character team ID).
4. Optionally set **secret** `KEYCHAIN_PASSWORD`. It protects the temporary
   keychain on the build runner; a random one is used if it's unset.

The workflow finds the signing identity in the certificate by itself. Tauri
signs the app and the bundled `llama-server`, then notarizes and staples.
With the certificate but without the three notarization secrets, the app is
signed but not notarized, and Gatekeeper will block it. Without the
certificate, the app is ad-hoc signed only.

### 5. Windows signing (Azure Trusted Signing)

1. In Azure, create a Trusted Signing account and a public-trust certificate
   profile. Note the account's region endpoint (such as
   `https://eus.codesigning.azure.net/`), the account name and the profile name.
2. Create an app registration with a client secret, and give it the
   _Trusted Signing Certificate Profile Signer_ role on the signing account.
3. Set **secrets** `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` and
   `AZURE_TENANT_ID` from the app registration.
4. Set **variables** `AZURE_TRUSTED_SIGNING_ENDPOINT`,
   `AZURE_TRUSTED_SIGNING_ACCOUNT` and `AZURE_TRUSTED_SIGNING_PROFILE`.

When all six are set, release builds install `trusted-signing-cli` and pass Tauri
a `signCommand`. Tauri then signs the app, the sidecar, the bundled DLLs and
both installers. If any of the six is missing, the Windows builds are unsigned
and SmartScreen will warn users.

## Cutting a release

1. **Bump the version.** Use the same value, without a `v` (for example
   `0.2.0`), in all three files:
   - `app/src-tauri/tauri.conf.json` (`"version"`)
   - `app/src-tauri/Cargo.toml` (`[package] version`)
   - `app/package.json` (`"version"`)

   Then run `cargo update --workspace` in `app/src-tauri`, so `Cargo.lock`
   picks up the new version. The Release workflow refuses to run if the three
   files disagree.

2. **Commit and push** to `main`.
3. **Run the workflow:** go to **Actions → Release → Run workflow** and pick
   `main`. The first job checks the license public key and the versions, then
   creates the draft `v<version>` pointing at that exact commit. Seven builds
   follow: macOS arm64 and x64; Linux x64 deb (Ubuntu 22.04), AppImage and rpm
   (24.04); Linux arm64 AppImage, deb and rpm; Windows x64 and arm64 (MSI and
   NSIS). Each build uploads its own files.
4. **If a build fails** for a flaky reason or a missing secret or variable,
   fix that and use **Re-run failed jobs**. It rebuilds the same commit, and
   assets with the same name are replaced. If the code needs a fix, delete the
   draft, push the fix and run the workflow again.
5. **Review the draft.** Check that every platform's files are there, plus
   `latest.json` and the `.sig` files if the updater is configured. Read each
   build's warnings about skipped signing, install at least one build, and edit
   the generated release notes.
6. **Publish.** Publishing creates the `v<version>` tag on the built commit.
   Its `latest.json` is what the app's updater fetches once the release is the
   repository's latest one; GitHub marks the newest non-pre-release as latest
   by default.

For a test build without a release, run **Actions → PR Build → Run workflow**
and choose `all` platforms. Those builds are unsigned and are kept as workflow
artifacts for 30 days.

## Secrets and variables

These are all the secrets and variables the workflows read. Only release builds
use the secrets: PR builds receive none of them.

| Name                                 | Kind     | Needed for          | What it does                                                                                                |
| ------------------------------------ | -------- | ------------------- | ----------------------------------------------------------------------------------------------------------- |
| `MARSHMEMOS_LICENSE_PUBLIC_KEY`         | Variable | Releases (required) | License public key (64 hex characters) compiled into the app to verify license keys.                        |
| `MARSHMEMOS_BUY_URL`                    | Variable | Optional            | Where the app's Buy button goes; defaults to the link in `licensing.rs`.                                    |
| `TAURI_SIGNING_PRIVATE_KEY`          | Secret   | Updater             | Signs the updater artifacts. Together with `TAURI_UPDATER_PUBKEY`, turns on `.sig` files and `latest.json`. |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Secret   | Updater (optional)  | Password of the updater private key, if it has one.                                                         |
| `TAURI_UPDATER_PUBKEY`               | Variable | Updater             | Updater public key written into the build's `plugins.updater.pubkey`.                                       |
| `APPLE_CERTIFICATE`                  | Secret   | macOS signing       | Base64 of the Developer ID Application `.p12` (certificate and private key).                                |
| `APPLE_CERTIFICATE_PASSWORD`         | Secret   | macOS signing       | Export password of that `.p12`.                                                                             |
| `KEYCHAIN_PASSWORD`                  | Secret   | Optional            | Password for the runner's temporary keychain; random if unset.                                              |
| `APPLE_ID`                           | Secret   | Notarization        | Apple Account email used to notarize.                                                                       |
| `APPLE_PASSWORD`                     | Secret   | Notarization        | App-specific password for `APPLE_ID`.                                                                       |
| `APPLE_TEAM_ID`                      | Secret   | Notarization        | Apple Developer team ID.                                                                                    |
| `AZURE_CLIENT_ID`                    | Secret   | Windows signing     | App registration (client) ID used by `trusted-signing-cli`.                                                 |
| `AZURE_CLIENT_SECRET`                | Secret   | Windows signing     | That app registration's client secret.                                                                      |
| `AZURE_TENANT_ID`                    | Secret   | Windows signing     | Microsoft Entra tenant ID.                                                                                  |
| `AZURE_TRUSTED_SIGNING_ENDPOINT`     | Variable | Windows signing     | Trusted Signing endpoint for the account's region, such as `https://eus.codesigning.azure.net/`.            |
| `AZURE_TRUSTED_SIGNING_ACCOUNT`      | Variable | Windows signing     | Trusted Signing account name.                                                                               |
| `AZURE_TRUSTED_SIGNING_PROFILE`      | Variable | Windows signing     | Certificate profile name.                                                                                   |

`GITHUB_TOKEN` is provided by GitHub automatically; the workflows use it to
create the draft release and upload assets.
