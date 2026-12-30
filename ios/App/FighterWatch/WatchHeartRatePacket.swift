import Foundation

/// An application-owned, versioned diagnostic observation, not a saved HealthKit sample.
/// The origin is a Watch workout route; HealthKit's aggregate does not identify whether
/// the hardware was the optical sensor or a sensor paired with the Watch.
struct WatchHeartRatePacket: Codable, Equatable {
    let schemaVersion: Int
    let sessionID: UUID
    let segment: Int
    let sequence: Int
    let source: String
    let physicalSensor: String
    let startMs: Double
    let endMs: Double
    let receivedAtMs: Double
    let receivedAtUptimeMs: Double
    let bpm: Double

    static let schema = 1
    static let sourceID = "watch-healthkit-workout"
    static let unknownPhysicalSensor = "unknown"
}

enum WatchSampleDisposition: Equatable {
    case accepted(WatchHeartRatePacket)
    case ignoredDuplicateOrOld
    case rejected
}

/// Shared by the diagnostic display and its synthetic contract tests. There is no
/// averaging, inference, cross-gap interpolation, disk storage, or Health write here.
/// A segment changes whenever a running workout resumes or unusable quality
/// breaks the sequence before a new observation.
struct WatchHeartRateGate {
    static let maxAgeMs = 10_000.0

    let sessionID: UUID
    private let sessionStartMs: Double
    private(set) var segment = 0
    private(set) var sequence = 0
    private(set) var latest: WatchHeartRatePacket?
    private(set) var rejectedCount = 0
    private var segmentStartMs: Double?
    private var lastEndMs: Double?
    private var lastReceiptUptimeMs: Double?
    private var breakBeforeNext = false

    init(sessionID: UUID = UUID(), sessionStartMs: Double) {
        self.sessionID = sessionID
        self.sessionStartMs = sessionStartMs
    }

    mutating func beginSegment(atMs: Double) {
        // HealthKit's own "running" date can land a fraction before the start date it was given. Refusing it left the
        // gate shut for the whole workout, with no reading and no reason shown. Never open before the session start.
        guard segmentStartMs == nil, sessionStartMs.isFinite, atMs.isFinite else { return }
        segment += 1
        segmentStartMs = max(atMs, sessionStartMs)
        breakBeforeNext = false
        latest = nil
    }

    mutating func endSegment() {
        segmentStartMs = nil
        breakBeforeNext = false
        latest = nil
    }

    mutating func markUnavailable() {
        guard segmentStartMs != nil else { return }
        latest = nil
        breakBeforeNext = true
        rejectedCount += 1
    }

    /// Use the end of HealthKit's actual most-recent sample interval, never the
    /// time of the delegate callback as if it were the measurement time.
    mutating func record(bpm: Double, startMs: Double, endMs: Double,
                         receivedAtMs: Double, receivedAtUptimeMs: Double)
        -> WatchSampleDisposition {
        guard let segmentStartMs else { return .ignoredDuplicateOrOld }
        guard [bpm, startMs, endMs, receivedAtMs, receivedAtUptimeMs].allSatisfy({ $0.isFinite }),
              bpm > 0, bpm <= 300, receivedAtUptimeMs >= 0,
              startMs <= endMs,
              endMs <= receivedAtMs else {
            markUnavailable()
            return .rejected
        }
        // Never turn a cached or duplicate value into a new observation. A
        // resumed segment must not accept samples that straddle its boundary.
        guard startMs >= segmentStartMs,
              lastEndMs.map({ endMs > $0 }) ?? true else {
            return .ignoredDuplicateOrOld
        }
        guard receivedAtMs - endMs <= Self.maxAgeMs,
              lastReceiptUptimeMs.map({ receivedAtUptimeMs >= $0 }) ?? true else {
            markUnavailable()
            return .rejected
        }
        // A missing/unusable reading breaks coverage even if the next
        // sample is timely. A future receiver must not interpolate this gap.
        if breakBeforeNext { segment += 1; breakBeforeNext = false }
        sequence += 1
        lastEndMs = endMs
        lastReceiptUptimeMs = receivedAtUptimeMs
        let observation = WatchHeartRatePacket(
            schemaVersion: WatchHeartRatePacket.schema, sessionID: sessionID,
            segment: segment, sequence: sequence,
            source: WatchHeartRatePacket.sourceID, physicalSensor: WatchHeartRatePacket.unknownPhysicalSensor,
            startMs: startMs, endMs: endMs, receivedAtMs: receivedAtMs,
            receivedAtUptimeMs: receivedAtUptimeMs, bpm: bpm)
        latest = observation
        return .accepted(observation)
    }

    /// A current reading expires when either wall time or monotonic time says
    /// it is stale. This avoids retaining stale BPM after a clock correction.
    func current(nowMs: Double, uptimeMs: Double) -> WatchHeartRatePacket? {
        guard segmentStartMs != nil, let latest,
              nowMs.isFinite, uptimeMs.isFinite,
              nowMs >= latest.receivedAtMs, uptimeMs >= latest.receivedAtUptimeMs else { return nil }
        let wallAge = nowMs - latest.endMs
        let monotonicAge = latest.receivedAtMs - latest.endMs + uptimeMs - latest.receivedAtUptimeMs
        guard wallAge <= Self.maxAgeMs, monotonicAge <= Self.maxAgeMs else { return nil }
        return latest
    }
}

extension Date {
    var watchProofMilliseconds: Double { timeIntervalSince1970 * 1_000 }
}
