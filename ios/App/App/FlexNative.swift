import WidgetKit
import ActivityKit
import Capacitor
import LocalAuthentication
import UIKit

final class FlexController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(FlexNative())
        bridge?.registerPluginInstance(HealthExport())
    }
}

@objc(FlexNative)
public final class FlexNative: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FlexNative"
    public let jsName = "FlexNative"
    public let pluginMethods: [CAPPluginMethod] = [
        "setWidgetData", "biometricAvailable", "biometricAuth", "workout", "openAppSettings", "openNotificationSettings"
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    @objc func setWidgetData(_ call: CAPPluginCall) {
        guard let store = WidgetStore.defaults else {
            call.reject("App Group Flex non configurato")
            return
        }
        let previous = store.dictionary(forKey: WidgetStore.key)
        if call.getBool("locked") != false || call.getString("date") != WidgetStore.day {
            store.removeObject(forKey: WidgetStore.key)
        } else {
            let keys = ["kcalLeft", "kcalPct", "workouts", "waterMl", "steps", "stepGoal",
                        "protein", "proteinGoal", "carbs", "carbsGoal", "fat", "fatGoal"]
            var values: [String: Int] = [:]
            for key in keys { values[key] = call.getInt(key) ?? 0 }
            if previous?["day"] as? String == WidgetStore.day,
               previous?["values"] as? [String: Int] == values {
                call.resolve()
                return
            }
            store.set(["day": WidgetStore.day, "values": values] as [String: Any], forKey: WidgetStore.key)
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func biometricAvailable(_ call: CAPPluginCall) {
        call.resolve(["ok": LAContext().canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)])
    }

    private var authentication: LAContext?

    @objc func biometricAuth(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let context = LAContext()
            let policy = LAPolicy.deviceOwnerAuthenticationWithBiometrics
            guard self.authentication == nil,
                  UIApplication.shared.applicationState == .active,
                  context.canEvaluatePolicy(policy, error: nil) else {
                call.resolve(["ok": false])
                return
            }
            self.authentication = context
            context.localizedFallbackTitle = ""
            context.localizedCancelTitle = "Usa PIN Flex"
            context.evaluatePolicy(policy, localizedReason: "Sblocca Flex per accedere ai tuoi dati") { ok, error in
                DispatchQueue.main.async {
                    guard self.authentication === context else { return }
                    self.authentication = nil
                    let code = (error as? LAError)?.code
                    let cancelled = code == .userCancel || code == .systemCancel || code == .appCancel
                    call.resolve(["ok": ok, "cancelled": cancelled])
                }
            }
            // Una richiesta interrotta non deve lasciare il tastierino disabilitato.
            DispatchQueue.main.asyncAfter(deadline: .now() + 30) { [weak context] in
                guard let context, self.authentication === context else { return }
                self.authentication = nil
                context.invalidate()
                call.resolve(["ok": false, "cancelled": true])
            }
        }
    }

    @objc func openAppSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!)
            call.resolve()
        }
    }

    @objc func openNotificationSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIApplication.shared.open(URL(string: UIApplication.openNotificationSettingsURLString)!)
            call.resolve()
        }
    }

    // The web layer serializes updates so an end cannot race a pending request.
    @objc func workout(_ call: CAPPluginCall) {
        Task { @MainActor in
            let session = call.getString("session")
            var current: Activity<WorkoutAttributes>?
            for activity in Activity<WorkoutAttributes>.activities {
                if activity.attributes.session == session && current == nil {
                    current = activity
                } else {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
            }
            guard let session, let start = call.getDouble("start"),
                  ActivityAuthorizationInfo().areActivitiesEnabled else {
                call.resolve()
                return
            }
            let state = WorkoutAttributes.ContentState(
                start: Date(timeIntervalSince1970: start / 1000),
                pausedAt: call.getDouble("pausedAt").map { Date(timeIntervalSince1970: $0 / 1000) },
                sets: call.getInt("sets") ?? 0
            )
            let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(4 * 3600))
            do {
                if let current {
                    await current.update(content)
                } else if UIApplication.shared.applicationState == .active {
                    _ = try Activity.request(attributes: WorkoutAttributes(session: session),
                                             content: content, pushType: nil)
                }
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
}
