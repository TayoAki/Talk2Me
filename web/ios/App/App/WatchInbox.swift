import Capacitor
import Foundation
import WatchConnectivity

/// Receives the voice notes recorded on the Apple Watch and keeps them until
/// the app's notes code (Marshmemos Web, in the web view) takes them in.
final class WatchInbox: NSObject, WCSessionDelegate {
    static let shared = WatchInbox()
    static let arrived = Notification.Name("MarshmemosWatchRecordingArrived")

    static var folder: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("WatchInbox", isDirectory: true)
    }

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// A recording queued as a file transfer (the phone was out of reach or the app closed).
    func session(_ session: WCSession, didReceive file: WCSessionFile) {
        // The system deletes the file when this returns, so move it now.
        keep(file.metadata ?? [:]) { try FileManager.default.moveItem(at: file.fileURL, to: $0) }
    }

    /// A short recording sent straight to the open app.
    func session(
        _ session: WCSession,
        didReceiveMessage message: [String: Any],
        replyHandler: @escaping ([String: Any]) -> Void
    ) {
        guard let audio = message["audio"] as? Data else {
            replyHandler(["kept": false])
            return
        }
        let kept = keep(message) { try audio.write(to: $0) }
        replyHandler(["kept": kept])
    }

    /// Saves a recording into the inbox, named for when it was recorded and
    /// how long it is, and tells the web code.
    @discardableResult
    private func keep(_ details: [String: Any], _ save: (URL) throws -> Void) -> Bool {
        let created = (details["created_at"] as? Int) ?? Int(Date().timeIntervalSince1970 * 1000)
        let duration = (details["duration_ms"] as? Int) ?? 0
        do {
            try FileManager.default.createDirectory(at: Self.folder, withIntermediateDirectories: true)
            let target = Self.folder.appendingPathComponent("\(created)-\(duration).m4a")
            try? FileManager.default.removeItem(at: target)
            try save(target)
            print("Marshmemos: a recording arrived from the watch")
            NotificationCenter.default.post(name: Self.arrived, object: nil)
            return true
        } catch {
            print("Marshmemos: couldn't keep a recording from the watch: \(error)")
            return false
        }
    }

    func session(
        _ session: WCSession,
        activationDidCompleteWith activationState: WCSessionActivationState,
        error: Error?
    ) {}

    func sessionDidBecomeInactive(_ session: WCSession) {}

    func sessionDidDeactivate(_ session: WCSession) {
        session.activate()
    }
}

/// The watch's recordings for the web code: `list()` what's waiting, and
/// `remove()` each one once it's a note; "arrived" fires when one comes in.
@objc(WatchInboxPlugin)
public class WatchInboxPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WatchInboxPlugin"
    public let jsName = "WatchInbox"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        NotificationCenter.default.addObserver(
            forName: WatchInbox.arrived, object: nil, queue: .main
        ) { [weak self] _ in
            self?.notifyListeners("arrived", data: [:])
        }
    }

    @objc func list(_ call: CAPPluginCall) {
        let files = (try? FileManager.default.contentsOfDirectory(
            at: WatchInbox.folder, includingPropertiesForKeys: nil)) ?? []
        let recordings: [[String: Any]] = files
            .filter { $0.pathExtension == "m4a" }
            .compactMap { url in
                guard let data = try? Data(contentsOf: url) else { return nil }
                let parts = url.deletingPathExtension().lastPathComponent.split(separator: "-")
                return [
                    "name": url.lastPathComponent,
                    "created_at": Int(parts.first ?? "") ?? 0,
                    "duration_ms": Int(parts.dropFirst().first ?? "") ?? 0,
                    "data": data.base64EncodedString(),
                ]
            }
        call.resolve(["recordings": recordings])
    }

    @objc func remove(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), !name.contains("/") else {
            call.reject("a recording's name is needed")
            return
        }
        try? FileManager.default.removeItem(at: WatchInbox.folder.appendingPathComponent(name))
        call.resolve()
    }
}

/// The app's web view, with Marshmemos' own plugins registered.
class ViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WatchInboxPlugin())
        bridge?.registerPluginInstance(PracticeFolderPlugin())
        bridge?.registerPluginInstance(QuickActionsPlugin())
    }
}
