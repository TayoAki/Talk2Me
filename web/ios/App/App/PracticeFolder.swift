import Capacitor
import Foundation
import UIKit
import UniformTypeIdentifiers

/// The folder Practice syncs through (web/src/practice/sync.ts): chosen once
/// in Files, iCloud Drive included, and kept as a security-scoped bookmark so
/// the web code can list, read and write inside it later. A file iCloud
/// hasn't downloaded yet is asked for and reported missing until it arrives.
@objc(PracticeFolderPlugin)
public class PracticeFolderPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "PracticeFolderPlugin"
    public let jsName = "PracticeFolder"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "choose", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
    ]

    private static let bookmarkKey = "practiceSyncFolder"
    private var choosing: CAPPluginCall?

    /// The chosen folder, refreshing its bookmark when the system says to.
    private func folder() -> URL? {
        guard let data = UserDefaults.standard.data(forKey: Self.bookmarkKey) else { return nil }
        var stale = false
        guard let url = try? URL(resolvingBookmarkData: data, bookmarkDataIsStale: &stale) else {
            return nil
        }
        if stale, let fresh = try? url.bookmarkData() {
            UserDefaults.standard.set(fresh, forKey: Self.bookmarkKey)
        }
        return url
    }

    /// Runs `work` with access to the folder, or rejects the call.
    private func withFolder(_ call: CAPPluginCall, _ work: (URL) throws -> Void) {
        guard let root = folder() else {
            call.reject("No folder is chosen")
            return
        }
        let open = root.startAccessingSecurityScopedResource()
        defer { if open { root.stopAccessingSecurityScopedResource() } }
        do { try work(root) } catch { call.reject(error.localizedDescription) }
    }

    /// `path` ("devices/abc.json") inside `root`, refusing any way out of it.
    private func inside(_ root: URL, _ path: String) -> URL? {
        var url = root
        for part in path.split(separator: "/") where !part.isEmpty {
            if part == "." || part == ".." { return nil }
            url.appendPathComponent(String(part))
        }
        return url
    }

    @objc func choose(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
            picker.delegate = self
            picker.allowsMultipleSelection = false
            self.choosing = call
            self.bridge?.viewController?.present(picker, animated: true)
        }
    }

    public func documentPicker(
        _ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]
    ) {
        guard let call = choosing else { return }
        choosing = nil
        guard let url = urls.first else {
            call.resolve(["name": NSNull()])
            return
        }
        let open = url.startAccessingSecurityScopedResource()
        defer { if open { url.stopAccessingSecurityScopedResource() } }
        do {
            let data = try url.bookmarkData(
                options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
            UserDefaults.standard.set(data, forKey: Self.bookmarkKey)
            call.resolve(["name": url.lastPathComponent])
        } catch {
            call.reject(error.localizedDescription)
        }
    }

    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        choosing?.resolve(["name": NSNull()])
        choosing = nil
    }

    @objc func status(_ call: CAPPluginCall) {
        if let name = folder()?.lastPathComponent {
            call.resolve(["name": name])
        } else {
            call.resolve(["name": NSNull()])
        }
    }

    @objc func list(_ call: CAPPluginCall) {
        let dir = call.getString("dir") ?? ""
        withFolder(call) { root in
            guard let url = self.inside(root, dir) else {
                call.reject("not a path inside the folder")
                return
            }
            let names = (try? FileManager.default.contentsOfDirectory(atPath: url.path)) ?? []
            var out: [String] = []
            for name in names {
                // iCloud's stand-in for a file not downloaded yet (".name.icloud"):
                // ask for the file, and leave it out until it's here.
                if name.hasPrefix("."), name.hasSuffix(".icloud") {
                    let real = String(name.dropFirst().dropLast(".icloud".count))
                    try? FileManager.default.startDownloadingUbiquitousItem(
                        at: url.appendingPathComponent(real))
                    continue
                }
                if !name.hasPrefix(".") { out.append(name) }
            }
            call.resolve(["names": out])
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        let path = call.getString("path") ?? ""
        withFolder(call) { root in
            guard let url = self.inside(root, path) else {
                call.reject("not a path inside the folder")
                return
            }
            guard FileManager.default.fileExists(atPath: url.path) else {
                try? FileManager.default.startDownloadingUbiquitousItem(at: url)
                call.resolve(["data": NSNull()])
                return
            }
            var data: Data?
            var coordinating: NSError?
            NSFileCoordinator().coordinate(
                readingItemAt: url, options: .withoutChanges, error: &coordinating
            ) { at in
                data = try? Data(contentsOf: at)
            }
            if let encoded = data?.base64EncodedString() {
                call.resolve(["data": encoded])
            } else {
                call.resolve(["data": NSNull()])
            }
        }
    }

    @objc func write(_ call: CAPPluginCall) {
        guard let path = call.getString("path"), let encoded = call.getString("data"),
            let data = Data(base64Encoded: encoded)
        else {
            call.reject("a path and the file's data are needed")
            return
        }
        withFolder(call) { root in
            guard let url = self.inside(root, path) else {
                call.reject("not a path inside the folder")
                return
            }
            try FileManager.default.createDirectory(
                at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            var coordinating: NSError?
            var writing: Error?
            NSFileCoordinator().coordinate(
                writingItemAt: url, options: .forReplacing, error: &coordinating
            ) { at in
                do { try data.write(to: at, options: .atomic) } catch { writing = error }
            }
            if let problem = coordinating {
                call.reject(problem.localizedDescription)
            } else if let problem = writing {
                call.reject(problem.localizedDescription)
            } else {
                call.resolve()
            }
        }
    }
}
