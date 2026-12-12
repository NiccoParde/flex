import ActivityKit
import Foundation

struct WorkoutAttributes: ActivityAttributes {
    let session: String

    struct ContentState: Codable, Hashable {
        let start: Date
        let pausedAt: Date?
        let sets: Int
    }
}
