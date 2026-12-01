# Third-party notices

Marshmemos is proprietary software. It is built on, and ships, open-source
components whose licenses require their notices to be included. The full
license texts are below and in the `LICENSES/` folder.

## Handy

Marshmemos' desktop app began as a fork of Handy (https://github.com/cjpais/Handy),
commit e95d488805ed95268f5f0e7482b806c4d9851d51, including its Rust crates
handy-keys, handy-recorder and transcribe-cpp (all MIT).

```
MIT License

Copyright (c) 2025 CJ Pais

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## llama.cpp

Marshmemos Local AI runs `llama-server` from llama.cpp (https://github.com/ggml-org/llama.cpp).

```
MIT License

Copyright (c) 2023-2026 The ggml authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Speech and language models

Models are not bundled; Marshmemos downloads them on request from Hugging Face.
Each keeps its own license, shown on its model card. Notably: NVIDIA Parakeet
models are CC-BY-4.0, OpenAI Whisper is MIT, and the Local AI models
(Qwen2.5-1.5B-Instruct, Qwen3-4B-Instruct-2507) are Apache-2.0.

## Other dependencies

Marshmemos also links many Rust crates and JavaScript packages under permissive
licenses (MIT, Apache-2.0, BSD, ISC, Zlib, Unicode). Their notices are listed
in `Cargo.lock` / `bun.lock` and can be generated in full with `cargo about`
and `license-checker` for the release bundle.
