# Testing meeting notes on a real Mac or Windows PC

Meeting notes record the microphone and the computer's sound output, so
nothing joins the call.

## What CI already proves

The "Meeting capture" workflow (`.github/workflows/capture.yml`) plays a tone
and records it through each OS's real capture path:

| OS                              | Virtual output       | Result                                                                                                                                                                                                                                                         |
| ------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linux (Ubuntu 24.04)            | PulseAudio null sink | The computer's audio is recorded through the sink's monitor                                                                                                                                                                                                    |
| macOS 15                        | BlackHole 2ch        | The computer's audio is recorded through a Core Audio process tap                                                                                                                                                                                              |
| Windows (Server, GitHub runner) | VB-Audio Cable       | Both streams open and the microphone records; the runner's audio engine returns silence for loopback to every client (the `soundcard` library hears nothing either), so loopback audio itself can't be shown there. A Windows 11 (ARM) runner behaved the same |

So check by hand on each release: Windows loopback on a real PC, and the
macOS permission prompt, which CI machines don't show.

## 1-minute check, without installing Marshmemos

Download `marshmemos-capture-check` for your system from the latest "Meeting
capture" run's artifacts on GitHub (Actions → Meeting capture → the run →
Artifacts), unzip it and run it. It plays a 2-second beep and prints PASS if
Marshmemos can record your computer's sound.

- **Windows:** double-click `marshmemos-capture-check.exe`. It isn't signed, so
  choose **More info → Run anyway**.
- **macOS:** in Terminal, `chmod +x marshmemos-capture-check` and run
  `./marshmemos-capture-check`, or right-click → **Open**. The first run asks
  for System Audio Recording permission.

## 5-minute check

1. Install the build and finish onboarding with a speech model downloaded.
   Under **AI Cleanup**, pick Marshmemos Local AI with the **Polished (Qwen3 4B)**
   model. The Fast model misses action items in meeting notes.
2. Open **Notes** and click **Meeting Notes**.
   - **macOS 14.6 or later:** the first time, macOS asks to allow "System
     Audio Recording". Allow it. If it was denied, turn Marshmemos on under
     System Settings → Privacy & Security → Screen & System Audio Recording,
     then quit and reopen Marshmemos.
   - **Windows:** no prompt. Windows records the default playback device.
3. Play a YouTube video with speech for 20 seconds, then say a sentence
   into the microphone. Both meters (You, Others) should move.
4. Click **Stop and Write Notes**. The transcript should show `Others:`
   lines for the video and a `You:` line for what you said, in time order,
   followed by written notes.

## What to expect and known limits

- **macOS older than 14.6:** the computer's sound can't be captured. The
  recorder says why and records the microphone only.
- **Changing the output device during a meeting** (plugging in headphones
  or switching to Bluetooth) keeps recording the device that was the
  default when the meeting started. Pick the headphones first.
- **Speakers instead of headphones:** the microphone also hears the call.
  Marshmemos drops "You" lines that repeat what "Others" said at the same
  time, but headphones give the cleanest transcript.
- **"Others" is everyone on the call.** The transcript can't tell the other
  people apart.
- **Consent:** in places that need everyone's consent to record, tell people
  you're recording.

## If "Others" stays empty

- **macOS:** check the permission above. Make sure the call's audio plays
  through the default output (System Settings → Sound → Output).
- **Windows:** make sure the call app uses the default playback device
  (Settings → System → Sound → Output).
- **Linux:** Marshmemos needs PulseAudio or PipeWire (`pipewire-pulse`). It
  records the default sink's monitor source.
- Press Cmd+Shift+D (macOS) or Ctrl+Shift+D to show Debug, then open
  Debug → Log Directory. The log line
  `Recording Others from "<device>"` names the device that was used.
