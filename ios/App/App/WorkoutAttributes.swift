import ActivityKit
import Foundation

struct WorkoutAttributes: ActivityAttributes {
    let session: String

    struct ContentState: Codable, Hashable {
        let start: Date
        let pausedAt: Date?
        let sets: Int
        let restEnd: Date?
    }
}

enum WidgetStore {
    static let key = "home.v1"
    static var defaults: UserDefaults? {
        let suite = "group.app.forma.fitness6589"
        guard FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: suite) != nil else { return nil }
        return UserDefaults(suiteName: suite)
    }
    static var day: String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }
}
