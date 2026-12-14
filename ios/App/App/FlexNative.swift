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
        "setWidgetData", "biometricAvailable", "biometricAuth", "workout", "openAppSettings", "openNotificationSettings",
        "appIcon", "liveEnabled"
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

    @objc func appIcon(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let app = UIApplication.shared
            let report = {
                call.resolve(["name": app.alternateIconName ?? "braccio_nero",
                              "supported": app.supportsAlternateIcons])
            }
            guard let name = call.getString("name") else { report(); return }
            guard app.supportsAlternateIcons else { call.reject("Icone alternative non disponibili"); return }
            app.setAlternateIconName(name == "braccio_nero" ? nil : name) { error in
                DispatchQueue.main.async {
                    if let error { call.reject(error.localizedDescription) }
                    else { report() }
                }
            }
        }
    }

    @objc func liveEnabled(_ call: CAPPluginCall) {
        call.resolve(["enabled": ActivityAuthorizationInfo().areActivitiesEnabled])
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
            guard let session else { call.resolve(); return }
            guard ActivityAuthorizationInfo().areActivitiesEnabled else {
                call.reject("Attiva le attività in tempo reale nelle impostazioni iOS di Flex.")
                return
            }
            guard let start = call.getDouble("start") else { call.reject("Ora di inizio mancante"); return }
            let state = WorkoutAttributes.ContentState(
                start: Date(timeIntervalSince1970: start / 1000),
                pausedAt: call.getDouble("pausedAt").map { Date(timeIntervalSince1970: $0 / 1000) },
                sets: call.getInt("sets") ?? 0,
                restEnd: call.getDouble("restEnd").map { Date(timeIntervalSince1970: $0 / 1000) }
            )
            let content = ActivityContent(state: state, staleDate: state.restEnd ?? Date().addingTimeInterval(4 * 3600))
            do {
                if let current {
                    await current.update(content)
                } else if UIApplication.shared.applicationState != .background {
                    _ = try Activity.request(attributes: WorkoutAttributes(session: session),
                                             content: content, pushType: nil)
                } else {
                    call.reject("Riapri Flex per avviare l’attività in tempo reale.")
                    return
                }
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
}
