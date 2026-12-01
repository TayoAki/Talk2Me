#!/usr/bin/env bash
# Downloads the Whisper files Marshmemos Web uses into public/models, so the
# end-to-end tests run with ?models=/models/ and fetch nothing else.
set -euo pipefail
cd "$(dirname "$0")/.."
MODEL=onnx-community/whisper-base
DIR=public/models/$MODEL
mkdir -p "$DIR/onnx"
for f in config.json generation_config.json preprocessor_config.json tokenizer.json \
  tokenizer_config.json onnx/encoder_model_quantized.onnx onnx/decoder_model_merged_quantized.onnx; do
  [ -s "$DIR/$f" ] || curl -fsSL --retry 3 -o "$DIR/$f" "https://huggingface.co/$MODEL/resolve/main/$f"
done
du -sh "$DIR"
