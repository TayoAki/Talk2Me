import AVFoundation
import SwiftUI
import WatchConnectivity

/// Marshmemos on the wrist: one button records a voice note, which goes to the
/// iPhone app to be transcribed and written up there. WatchConnectivity keeps
/// the recording queued until the phone is in reach.
@main
struct MarshmemosWatchApp: App {
    @StateObject private var recorder = WatchRecorder()

    var body: some Scene {
        WindowGroup {
            RecordView()
                .environmentObject(recorder)
                .task {
                    // CI's simulator check: record a few seconds and send them.
                    if ProcessInfo.processInfo.arguments.contains("-marshmemos-selftest") {
                        recorder.toggle()
                        try? await Task.sleep(nanoseconds: 4_000_000_000)
                        recorder.toggle()
                    }
                }
        }
    }
}

struct RecordView: View {
    @EnvironmentObject private var recorder: WatchRecorder

    var body: some View {
        VStack(spacing: 8) {
            Button(action: recorder.toggle) {
                Image(systemName: recorder.isRecording ? "stop.fill" : "mic.fill")
                    .font(.system(size: 34, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(width: 88, height: 88)
                    .background(Circle().fill(recorder.isRecording ? Color.red : Color.purple))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(recorder.isRecording ? "Stop recording" : "Record a voice note")
            if recorder.isRecording, let started = recorder.startedAt {
                Text(started, style: .timer).font(.headline.monospacedDigit())
            }
            Text(recorder.status)
                .font(.footnote)
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
        }
        .padding()
    }
}

@MainActor
final class WatchRecorder: NSObject, ObservableObject {
    @Published private(set) var isRecording = false
    @Published private(set) var startedAt: Date?
    @Published private(set) var status = "Tap to record a voice note"
    private var recorder: AVAudioRecorder?

    override init() {
        super.init()
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    func toggle() {
        isRecording ? stop() : start()
    }

    private func start() {
        AVAudioApplication.requestRecordPermission { granted in
            Task { @MainActor in
                if granted {
                    self.begin()
                } else {
                    self.status = "Allow the microphone for Marshmemos in Settings"
                }
            }
        }
    }

    private func begin() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.record, mode: .default)
            try session.setActive(true)
            let started = Date()
            let url = FileManager.default.temporaryDirectory
                .appendingPathComponent("marshmemos-\(Int(started.timeIntervalSince1970 * 1000)).m4a")
            let recorder = try AVAudioRecorder(url: url, settings: [
                AVFormatIDKey: kAudioFormatMPEG4AAC,
                AVSampleRateKey: 16_000,
                AVNumberOfChannelsKey: 1,
                AVEncoderAudioQualityKey: AVAudioQuality.medium.rawValue,
            ])
            guard recorder.record() else { throw RecordingError.didNotStart }
            self.recorder = recorder
            startedAt = started
            isRecording = true
            status = "Recording. Tap to stop."
            print("Marshmemos watch: recording")
        } catch {
            status = "Couldn't record: \(error.localizedDescription)"
            print("Marshmemos watch: couldn't record: \(error)")
        }
    }

    private func stop() {
        guard let recorder, let startedAt else { return }
        recorder.stop()
        try? AVAudioSession.sharedInstance().setActive(false)
        self.recorder = nil
        self.startedAt = nil
        isRecording = false
        let durationMs = Int(Date().timeIntervalSince(startedAt) * 1000)
        let details: [String: Any] = [
            "created_at": Int(startedAt.timeIntervalSince1970 * 1000),
            "duration_ms": durationMs,
        ]
        status = "Sending to your iPhone…"
        print("Marshmemos watch: sending \(durationMs) ms to the iPhone")
        send(recorder.url, details)
    }

    /// With the iPhone app open, a short recording goes straight to it as a
    /// message; otherwise, or if that fails, it's queued as a file transfer,
    /// which arrives whenever the phone is next in reach.
    private func send(_ url: URL, _ details: [String: Any]) {
        let session = WCSession.default
        let queue = {
            session.transferFile(url, metadata: details)
        }
        guard session.activationState == .activated, session.isReachable,
              let audio = try? Data(contentsOf: url), audio.count < 60_000
        else {
            queue()
            return
        }
        var message = details
        message["audio"] = audio
        session.sendMessage(
            message,
            replyHandler: { _ in
                print("Marshmemos watch: on your iPhone")
                try? FileManager.default.removeItem(at: url)
                Task { @MainActor in self.status = "On your iPhone." }
            },
            errorHandler: { error in
                print("Marshmemos watch: queuing it instead (\(error.localizedDescription))")
                queue()
            }
        )
    }
}

extension WatchRecorder: WCSessionDelegate {
    nonisolated func session(
        _ session: WCSession,
        activationDidCompleteWith activationState: WCSessionActivationState,
        error: Error?
    ) {}

    nonisolated func session(
        _ session: WCSession,
        didFinish fileTransfer: WCSessionFileTransfer,
        error: Error?
    ) {
        let message = error.map { "Not sent yet: \($0.localizedDescription)" }
            ?? "On your iPhone. Open Marshmemos there to see the note."
        print("Marshmemos watch: \(message)")
        if error == nil {
            try? FileManager.default.removeItem(at: fileTransfer.file.fileURL)
        }
        Task { @MainActor in self.status = message }
    }
}

enum RecordingError: LocalizedError {
    case didNotStart

    var errorDescription: String? { "the microphone didn't start" }
}
