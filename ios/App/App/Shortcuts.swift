import AppIntents
import Capacitor

struct FlexWorkoutIntent: AppIntent {
    static let title: LocalizedStringResource = "Allenamento"
    static var openAppWhenRun: Bool { true }

    @MainActor func perform() async throws -> some IntentResult {
        SceneDelegateProxy.shared.handle(openURL: URL(string: "app.forma.fitness://open/workout")!)
        return .result()
    }
}

struct FlexMealIntent: AppIntent {
    static let title: LocalizedStringResource = "Aggiungi pasto"
    static var openAppWhenRun: Bool { true }

    @MainActor func perform() async throws -> some IntentResult {
        SceneDelegateProxy.shared.handle(openURL: URL(string: "app.forma.fitness://open/meal")!)
        return .result()
    }
}

struct FlexWeightIntent: AppIntent {
    static let title: LocalizedStringResource = "Registra peso"
    static var openAppWhenRun: Bool { true }

    @MainActor func perform() async throws -> some IntentResult {
        SceneDelegateProxy.shared.handle(openURL: URL(string: "app.forma.fitness://open/weight")!)
        return .result()
    }
}

struct FlexShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: FlexWorkoutIntent(), phrases: ["Apri allenamento in \(.applicationName)"],
                    shortTitle: "Allenamento", systemImageName: "dumbbell.fill")
        AppShortcut(intent: FlexMealIntent(), phrases: [
                    "Aggiungi un pasto in \(.applicationName)",
                    "Registra un pasto con \(.applicationName)",
                    "Aggiungi pasto su \(.applicationName)",
                    "Apri diario alimentare in \(.applicationName)"
                    ],
                    shortTitle: "Aggiungi pasto", systemImageName: "fork.knife")
        AppShortcut(intent: FlexWeightIntent(), phrases: ["Registra il peso in \(.applicationName)"],
                    shortTitle: "Registra peso", systemImageName: "scalemass")
    }
}
