import Foundation
import ActivityKit

// Shared with the widget target. Only the generic clock state is exposed on
// the Lock Screen; no athlete identity, exercise history or health readings.
@available(iOS 16.2, *)
struct FighterTimerAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var beganAt: Date
        var endsAt: Date
        var remaining: Int
        var paused: Bool
        var rest: Bool
    }
    var name: String
}
