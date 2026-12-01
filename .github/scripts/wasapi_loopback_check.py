"""Control experiment for the Windows capture test: records the default
speakers' loopback with the `soundcard` library (an independent WASAPI
implementation) while playing a tone, and prints how loud the recording was.
If this also records silence, the CI machine's audio setup doesn't support
loopback; if it hears the tone, the problem is in Marshmemos' capture."""

import os
import threading

import numpy as np
import soundcard as sc

RATE = 48_000
speaker = sc.default_speaker()
print("default speaker:", speaker.name)
loopback = sc.get_microphone(id=str(speaker.name), include_loopback=True)
print("loopback device:", loopback.name)

t = np.arange(int(RATE * 2.0)) / RATE
tone = (0.3 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
recorded = {}


def record():
    recorded["data"] = loopback.record(samplerate=RATE, numframes=int(RATE * 3.0))


thread = threading.Thread(target=record)
thread.start()
speaker.play(tone, samplerate=RATE)
thread.join()
data = recorded["data"]
loud = int((np.abs(data) > 0.05).sum())
print(f"soundcard loopback: {data.shape[0]} frames, {loud} loud samples, peak {np.abs(data).max():.3f}")
if loud == 0 and os.environ.get("GITHUB_ENV"):
    # Tell the capture test this machine can't deliver loopback audio.
    with open(os.environ["GITHUB_ENV"], "a", encoding="utf-8") as env:
        env.write("MARSHMEMOS_LOOPBACK_UNAVAILABLE=1\n")
    print("This machine's audio engine returns silence for loopback.")
