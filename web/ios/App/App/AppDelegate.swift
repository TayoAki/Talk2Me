import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Voice notes recorded on the Apple Watch arrive here.
        WatchInbox.shared.start()
        if let item = launchOptions?[.shortcutItem] as? UIApplicationShortcutItem {
            QuickAction.open(item.type)
        }
        // CI opens the app as if from the icon's "Voice note" shortcut.
        if ProcessInfo.processInfo.arguments.contains("-marshmemos-quick-voice") {
            QuickAction.open("com.marshmemos.notes.voice")
        }
        return true
    }

    // The icon's shortcut, while the app is already running.
    func application(_ application: UIApplication, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        QuickAction.open(shortcutItem.type)
        completionHandler(true)
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

/// The app icon's shortcut (long-press it on the home screen; Info.plist lists
/// them): the one the app was opened with waits here until the web code takes
/// it with `QuickActions.take()`.
enum QuickAction {
    static let arrived = Notification.Name("MarshmemosQuickAction")
    private(set) static var pending: String?

    static func open(_ type: String) {
        DispatchQueue.main.async {
            // "com.marshmemos.notes.voice" is "voice".
            pending = type.components(separatedBy: ".").last
            NotificationCenter.default.post(name: arrived, object: nil)
        }
    }

    static func take() -> String? {
        let action = pending
        pending = nil
        return action
    }
}

@objc(QuickActionsPlugin)
public class QuickActionsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuickActionsPlugin"
    public let jsName = "QuickActions"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        NotificationCenter.default.addObserver(
            forName: QuickAction.arrived, object: nil, queue: .main
        ) { [weak self] _ in
            self?.notifyListeners("action", data: [:])
        }
    }

    @objc func take(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let action = QuickAction.take() {
                call.resolve(["action": action])
            } else {
                call.resolve()
            }
        }
    }
}
