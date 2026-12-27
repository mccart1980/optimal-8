import Foundation

// Compile this with the exact app packet/gate file. Synthetic inputs only.
func check(_ condition: @autoclosure () -> Bool, _ label: String) {
    guard condition() else {
        FileHandle.standardError.write(Data("FAIL: \(label)\n".utf8))
        exit(1)
    }
    print("PASS: \(label)")
}
let id = UUID(uuidString: "11111111-2222-3333-4444-555555555555")!
var gate = WatchHeartRateGate(sessionID: id, sessionStartMs: 100_000)
check(gate.record(bpm: 80, startMs: 100_100, endMs: 100_200, receivedAtMs: 100_300, receivedAtUptimeMs: 200) == .ignoredDuplicateOrOld, "cannot accept samples before running")
gate.beginSegment(atMs: 100_100)
gate.beginSegment(atMs: 100_200)
check(gate.segment == 1, "cannot duplicate a running segment")
check(gate.record(bpm: 84, startMs: 99_900, endMs: 100_150, receivedAtMs: 100_300, receivedAtUptimeMs: 300) == .ignoredDuplicateOrOld, "pre-start sample rejected")
let result = gate.record(bpm: 84.25, startMs: 100_200, endMs: 100_350, receivedAtMs: 100_500, receivedAtUptimeMs: 500)
guard case .accepted(let first) = result else { fatalError("first actual reading not accepted") }
check(first.sequence == 1 && first.segment == 1 && first.sessionID == id, "session, segment and sequence")
check(first.startMs == 100_200 && first.endMs == 100_350 && first.receivedAtMs == 100_500, "measured interval separate from receipt")
check(first.schemaVersion == 1 && first.source == "watch-healthkit-workout" && first.physicalSensor == "unknown", "explicit non-optical-provenance contract")
let encoded = try JSONEncoder().encode(first)
let decoded = try JSONDecoder().decode(WatchHeartRatePacket.self, from: encoded)
check(first == decoded, "versioned JSON packet round trip")
check(gate.record(bpm: 85, startMs: 100_200, endMs: 100_350, receivedAtMs: 100_600, receivedAtUptimeMs: 600) == .ignoredDuplicateOrOld, "duplicate measured interval cannot become a new sample")
check(gate.sequence == 1 && gate.latest == first, "duplicate preserves original identity")
check(gate.current(nowMs: 108_500, uptimeMs: 8_500) == first, "new observation still current inside age limit")
check(gate.current(nowMs: 110_351, uptimeMs: 10_351) == nil, "stale wall clock expires reading")
check(gate.current(nowMs: 100_500, uptimeMs: 10_351) == nil, "monotonic age prevents stale reading on frozen wall clock")
check(gate.current(nowMs: 100_400, uptimeMs: 600) == nil, "clock rollback not displayed as current")
check(gate.record(bpm: .nan, startMs: 101_000, endMs: 101_100, receivedAtMs: 101_200, receivedAtUptimeMs: 1_200) == .rejected, "nonfinite BPM rejected")
check(gate.latest == nil && gate.rejectedCount == 1, "invalid new sample blanks reading")
check(gate.record(bpm: 90, startMs: 101_000, endMs: 101_100, receivedAtMs: 120_200, receivedAtUptimeMs: 20_200) == .rejected, "late measurement rejected")
check(gate.record(bpm: 90, startMs: 101_000, endMs: 101_100, receivedAtMs: 101_050, receivedAtUptimeMs: 1_050) == .rejected, "future measurement rejected")
check(gate.record(bpm: 90, startMs: 101_200, endMs: 101_100, receivedAtMs: 101_300, receivedAtUptimeMs: 1_300) == .rejected, "reversed interval rejected")
check(gate.record(bpm: 90, startMs: 101_000, endMs: 101_100, receivedAtMs: 101_200, receivedAtUptimeMs: 400) == .rejected, "receipt uptime rollback rejected")
gate.endSegment()
check(gate.latest == nil, "stopping or pausing clears current reading")
check(gate.record(bpm: 90, startMs: 102_000, endMs: 102_100, receivedAtMs: 102_200, receivedAtUptimeMs: 2_200) == .ignoredDuplicateOrOld, "paused or stopped callback cannot be recorded")
gate.beginSegment(atMs: 103_000)
check(gate.segment == 2, "resumed segment is separate")
check(gate.record(bpm: 91, startMs: 102_900, endMs: 103_200, receivedAtMs: 103_300, receivedAtUptimeMs: 3_300) == .ignoredDuplicateOrOld, "resume rejects straddling measurement")
let secondResult = gate.record(bpm: 92, startMs: 103_100, endMs: 103_300, receivedAtMs: 103_400, receivedAtUptimeMs: 3_400)
guard case .accepted(let second) = secondResult else { fatalError("new segment reading was rejected") }
check(second.sessionID == id && second.sequence == 2 && second.segment == 2, "new segment preserves workout identity, increments sequence")
gate.markUnavailable()
check(gate.latest == nil && gate.sequence == 2, "missing timestamp/value clears reading without inventing sample")
let afterGap = gate.record(bpm: 93, startMs: 103_500, endMs: 103_600, receivedAtMs: 103_700, receivedAtUptimeMs: 3_700)
guard case .accepted(let third) = afterGap else { fatalError("post-gap reading rejected") }
check(third.segment == 3 && third.sequence == 3, "bad-quality gap starts a new segment before the next valid observation")
var next = WatchHeartRateGate(sessionStartMs: 200_000)
next.beginSegment(atMs: 200_000)
check(next.sessionID != id && next.sequence == 0 && next.segment == 1, "new diagnostic has fresh identity")
check(next.record(bpm: 92, startMs: 103_100, endMs: 103_300, receivedAtMs: 200_500, receivedAtUptimeMs: 100_500) == .ignoredDuplicateOrOld, "late prior session sample not accepted by replacement")
print("Watch packet/gate synthetic checks passed. No physical measurements used.")
