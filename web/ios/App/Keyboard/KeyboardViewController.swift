import UIKit

/// The Marshmemos voice keyboard for iPhone and iPad. iOS keyboards can't use
/// the microphone, so Talk opens Marshmemos at marshmemos://dictate; the app
/// records and transcribes on the phone and leaves the text where the keyboard
/// can find it (the shared App Group, or the pasteboard in test builds that
/// aren't signed for one). Back in the app you came from, the keyboard types it.
final class KeyboardViewController: UIInputViewController {
    static let group = "group.com.marshmemos.notes"
    static let pasteboardType = "com.marshmemos.dictation"

    private let status = UILabel()
    private let talk = UIButton(type: .system)
    private var lastTyped: String?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.heightAnchor.constraint(equalToConstant: 200).isActive = true

        status.font = .preferredFont(forTextStyle: .footnote)
        status.textColor = .secondaryLabel
        status.textAlignment = .center
        status.numberOfLines = 2

        var config = UIButton.Configuration.filled()
        config.image = UIImage(systemName: "mic.fill")
        config.cornerStyle = .capsule
        config.baseBackgroundColor = UIColor(red: 0.36, green: 0.35, blue: 0.98, alpha: 1)
        config.contentInsets = NSDirectionalEdgeInsets(top: 18, leading: 34, bottom: 18, trailing: 34)
        talk.configuration = config
        talk.accessibilityLabel = "Talk"
        talk.addTarget(self, action: #selector(openApp), for: .touchUpInside)

        let globe = UIButton(type: .system)
        globe.setImage(UIImage(systemName: "globe"), for: .normal)
        globe.accessibilityLabel = "Next keyboard"
        globe.addTarget(self, action: #selector(handleInputModeList(from:with:)), for: .allTouchEvents)
        globe.isHidden = !needsInputModeSwitchKey

        let delete = UIButton(type: .system)
        delete.setImage(UIImage(systemName: "delete.left"), for: .normal)
        delete.accessibilityLabel = "Delete"
        delete.addTarget(self, action: #selector(deleteBack), for: .touchUpInside)

        for button in [globe, delete] {
            button.tintColor = .label
            button.widthAnchor.constraint(equalToConstant: 48).isActive = true
            button.heightAnchor.constraint(equalToConstant: 48).isActive = true
        }

        let row = UIStackView(arrangedSubviews: [globe, UIView(), talk, UIView(), delete])
        row.alignment = .center
        row.distribution = .equalCentering
        let column = UIStackView(arrangedSubviews: [status, row])
        column.axis = .vertical
        column.spacing = 14
        column.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(column)
        NSLayoutConstraint.activate([
            column.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            column.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            column.centerYAnchor.constraint(equalTo: view.centerYAnchor),
        ])

        for name in [Notification.Name.NSExtensionHostWillEnterForeground,
                     Notification.Name.NSExtensionHostDidBecomeActive] {
            NotificationCenter.default.addObserver(
                self, selector: #selector(typePending), name: name, object: nil)
        }
        showIdle()
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        typePending()
    }

    private func showIdle() {
        status.text = hasFullAccess
            ? "Tap to talk. Marshmemos opens to listen, then types it here."
            : "Turn on Allow Full Access for Marshmemos in Settings, Keyboards, so it can type what you say."
    }

    /// Types what Marshmemos transcribed, once, if any is waiting.
    @objc private func typePending() {
        guard let text = takeDictation(), !text.isEmpty, text != lastTyped else { return }
        lastTyped = text
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        let spaced = before.isEmpty || before.last?.isWhitespace == true ? text : " " + text
        textDocumentProxy.insertText(spaced)
        status.text = "Typed: \(text)"
    }

    private func takeDictation() -> String? {
        if FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.group) != nil,
           let shared = UserDefaults(suiteName: Self.group),
           let text = shared.string(forKey: "dictation") {
            shared.removeObject(forKey: "dictation")
            return text
        }
        guard hasFullAccess else { return nil }
        let board = UIPasteboard.general
        guard board.contains(pasteboardTypes: [Self.pasteboardType]) else { return nil }
        let text = board.string
        board.items = []
        return text
    }

    @objc private func deleteBack() {
        textDocumentProxy.deleteBackward()
    }

    /// Opens Marshmemos to listen. Keyboards have no API for this; the app
    /// object is found along the responder chain and asked to open the link.
    @objc private func openApp() {
        guard let url = URL(string: "marshmemos://dictate") else { return }
        let selector = NSSelectorFromString("openURL:options:completionHandler:")
        var responder: UIResponder? = self
        while let current = responder {
            if current.responds(to: selector), NSStringFromClass(type(of: current)).contains("Application") {
                typealias Open = @convention(c) (
                    AnyObject, Selector, URL, NSDictionary, (@convention(block) (Bool) -> Void)?
                ) -> Void
                let open = unsafeBitCast(current.method(for: selector), to: Open.self)
                open(current, selector, url, NSDictionary(), nil)
                status.text = "Talk in Marshmemos, then come back here."
                return
            }
            responder = current.next
        }
        status.text = "Open Marshmemos and tap Voice note to dictate."
    }
}
