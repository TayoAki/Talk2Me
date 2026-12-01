#!/usr/bin/env bash
# Builds llama-server (llama.cpp, MIT) as one static executable for Marshmemos'
# Local AI and puts it where Tauri expects a sidecar:
#   src-tauri/binaries/llama-server-<target-triple>[.exe]
#
# Usage: scripts/build-llama-server.sh [target-triple]
# Env:   LLAMA_CPP_TAG   llama.cpp release tag (default below; bump deliberately)
#        LLAMA_GPU       "vulkan" to build the Vulkan backend on Linux/Windows
#                        (needs the Vulkan SDK). macOS always uses Metal.
#        LLAMA_BUILD_DIR scratch directory (default: .llama-build in app/)
set -euo pipefail

TAG="${LLAMA_CPP_TAG:-b12819}"
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
triple="${1:-$(rustc -vV | sed -n 's/^host: //p')}"
work="${LLAMA_BUILD_DIR:-$root/.llama-build}"
src="$work/llama.cpp-$TAG"
build="$work/build-$triple"
out_dir="$root/src-tauri/binaries"

case "$triple" in
  *windows*) exe=".exe" ;;
  *) exe="" ;;
esac

if [ ! -d "$src/.git" ]; then
  mkdir -p "$work"
  git clone --depth 1 --branch "$TAG" https://github.com/ggml-org/llama.cpp "$src"
fi

flags=(
  -DCMAKE_BUILD_TYPE=Release
  -DBUILD_SHARED_LIBS=OFF
  -DLLAMA_CURL=OFF
  -DLLAMA_OPENSSL=OFF
  -DLLAMA_BUILD_TESTS=OFF
  -DLLAMA_BUILD_EXAMPLES=OFF
  -DLLAMA_BUILD_SERVER=ON
  -DGGML_NATIVE=OFF
  # ggml's own thread pool instead of OpenMP: no libgomp / vcomp140.dll to ship.
  -DGGML_OPENMP=OFF
)
case "$triple" in
  aarch64-apple-darwin)
    flags+=(-DGGML_METAL=ON -DGGML_METAL_EMBED_LIBRARY=ON -DCMAKE_OSX_ARCHITECTURES=arm64) ;;
  x86_64-apple-darwin)
    # Intel Macs: CPU only (see the Metal note in src-tauri/Cargo.toml).
    flags+=(-DGGML_METAL=OFF -DCMAKE_OSX_ARCHITECTURES=x86_64 -DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON) ;;
  x86_64-*)
    # A Haswell (2013) baseline: AVX2 and FMA are what make CPU inference usable.
    flags+=(-DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON) ;;
esac
if [ "${LLAMA_GPU:-}" = "vulkan" ]; then
  flags+=(-DGGML_VULKAN=ON)
fi
case "$triple" in
  *windows-msvc*) flags+=(-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded) ;;
esac

cmake -S "$src" -B "$build" "${flags[@]}"
cmake --build "$build" --config Release --target llama-server -j "$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)"

bin="$(find "$build" -type f -name "llama-server$exe" -perm -u+x 2>/dev/null | head -1)"
[ -n "$bin" ] || bin="$(find "$build" -type f -name "llama-server$exe" | head -1)"
[ -n "$bin" ] || { echo "llama-server$exe was not built" >&2; exit 1; }

mkdir -p "$out_dir"
cp "$bin" "$out_dir/llama-server-$triple$exe"
echo "$TAG" > "$out_dir/llama-server.version"
echo "Built $out_dir/llama-server-$triple$exe from llama.cpp $TAG"
