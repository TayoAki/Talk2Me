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

# The Practice coach's vision models, for ?coachModels=/models/coach/
COACH=public/models/coach
mkdir -p "$COACH"
for path in face_landmarker/face_landmarker/float16/1/face_landmarker.task \
  pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task \
  hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task; do
  f="$COACH/$(basename "$path")"
  [ -s "$f" ] || curl -fsSL --retry 3 -o "$f" "https://storage.googleapis.com/mediapipe-models/$path"
done
du -sh "$COACH"
