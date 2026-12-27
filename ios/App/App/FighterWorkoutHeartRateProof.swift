import Foundation

// Bounded, memory-only session accumulator for the direct strap proof.
// Bluetooth HRS packets have receipt times, not measured HR timestamps.
// No HealthKit write, account/data export, training record or raw trace.
struct FighterWorkoutHeartRateProof {
    let sessionID: String
    let deviceID: String
    let startMs: Double
    let deadlineMs: Double
    private(set) var observedCount = 0
    private(set) var invalidCount = 0
    private(set) var interruptionCount = 0
    private var coverageMs: Double = 0
    private var area: Double = 0
    private var peak: Int?
    private var latest: (bpm: Int, at: Double, connection: String, sequence: Int)?
    private var lastReceipt: Double?
    private var lastConnection: String?
    private var lastSequence = 0
    private var seenConnections = Set<String>()
    private(set) var endedAt: Double?
    private(set) var reason: String?

    init(sessionID: String, deviceID: String, startMs: Double, durationMs: Double = 900_000) {
        self.sessionID = sessionID; self.deviceID = deviceID; self.startMs = startMs
        self.deadlineMs = startMs + durationMs
    }
    var active: Bool { endedAt == nil }

    // Strict Heart Rate Measurement 0x2A37 layout, matching the existing JS
    // decoder. Reject contact loss, malformed flags/optional fields and zeros.
    static func observedBpm(_ bytes: [UInt8]) -> Int? {
        guard bytes.count >= 2 else { return nil }
        let flags = bytes[0]
        let wide = (flags & 1) != 0, contact = (flags & 4) != 0, detected = (flags & 2) != 0
        guard (flags & 0xe0) == 0, contact || !detected else { return nil }
        var index = 1
        func little16(_ i: Int) -> Int { Int(bytes[i]) + Int(bytes[i + 1]) * 256 }
        guard bytes.count >= index + (wide ? 2 : 1) else { return nil }
        let bpm = wide ? little16(index) : Int(bytes[index])
        index += wide ? 2 : 1
        if (flags & 8) != 0 {
            guard bytes.count >= index + 2 else { return nil }
            index += 2
        }
        if (flags & 16) != 0 {
            guard bytes.count - index >= 2, (bytes.count - index) % 2 == 0 else { return nil }
            while index < bytes.count {
                guard little16(index) > 0 else { return nil }
                index += 2
            }
        } else if index != bytes.count {
            return nil
        }
        // Wide values outside plausible direct adult sport observations are
        // diagnostic invalid data, not a clinical upper/lower safe threshold.
        guard bpm > 0, bpm <= 250, !contact || detected else { return nil }
        return bpm
    }

    mutating func interrupt() { latest = nil; interruptionCount += 1 }

    mutating func accept(device: String, connection: String, sequence: Int, bytes: [UInt8], now: Double) {
        guard active else { return }
        guard now.isFinite else { invalidCount += 1; latest = nil; return }
        guard now < deadlineMs else { finish(now: now, reason: "time-limit"); return }
        guard device == deviceID, !connection.isEmpty, sequence > 0, now.isFinite, now >= startMs,
              lastReceipt.map({ now > $0 }) ?? true else {
            invalidCount += 1; latest = nil; return
        }
        lastReceipt = now
        if lastConnection != connection {
            guard !seenConnections.contains(connection) else {
                invalidCount += 1; latest = nil; return
            }
            seenConnections.insert(connection); lastConnection = connection; lastSequence = 0; latest = nil
        }
        guard sequence > lastSequence else { invalidCount += 1; latest = nil; return }
        lastSequence = sequence
        guard let bpm = Self.observedBpm(bytes) else {
            invalidCount += 1; latest = nil; return
        }
        if let previous = latest {
            if previous.connection == connection && sequence == previous.sequence + 1 {
                let dt = now - previous.at
                if dt > 0 && dt <= 5000 {
                    coverageMs += dt
                    area += dt * Double(previous.bpm + bpm) / 2
                }
            }
        }
        observedCount += 1
        peak = max(peak ?? bpm, bpm)
        latest = (bpm, now, connection, sequence)
    }

    mutating func finish(now: Double, reason: String) {
        guard active else { return }
        endedAt = max(startMs, min(now, deadlineMs)); self.reason = reason; latest = nil
    }

    func snapshot(now: Double) -> [String: Any] {
        let end = endedAt ?? max(startMs, min(now, deadlineMs))
        let elapsed = end - startMs
        let covered = min(elapsed, coverageMs)
        let recent = active && now < deadlineMs && latest.map { now >= $0.at && now - $0.at <= 5000 } == true
        return [
            "sessionId": sessionID, "active": active && now < deadlineMs,
            "reason": reason.map { $0 as Any } ?? NSNull(), "elapsedMs": elapsed,
            "observedCount": observedCount, "invalidCount": invalidCount, "interruptions": interruptionCount,
            "sampledCoverageMs": covered, "missingCoverageMs": max(0, elapsed - covered),
            "observedPeakBpm": peak.map { $0 as Any } ?? NSNull(),
            "meanSampledBpm": covered > 0 ? (area / covered) as Any : NSNull(),
            "currentBpm": recent ? (latest.map { $0.bpm as Any } ?? NSNull()) : NSNull(),
            "receiptAgeMs": latest.map { max(0, now - $0.at) as Any } ?? NSNull(),
            "compareOnly": true, "sourceKind": "chest-strap", "maximumConfirmed": false
        ]
    }
}
