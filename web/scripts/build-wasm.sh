#!/usr/bin/env bash
# Builds marshmemos-core's notes logic for the browser (crates/marshmemos-wasm)
# into web/src/wasm. Needs the wasm32-unknown-unknown target and
# wasm-bindgen-cli at the version pinned in crates/marshmemos-wasm/Cargo.toml.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
crates="$here/../app/src-tauri"
cargo build --manifest-path "$crates/Cargo.toml" -p marshmemos-wasm --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir "$here/src/wasm" \
  "$crates/target/wasm32-unknown-unknown/release/marshmemos_wasm.wasm"
