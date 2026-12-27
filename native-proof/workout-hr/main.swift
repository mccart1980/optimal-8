import Foundation

func check(_ b: @autoclosure () -> Bool, _ name: String) {
    if !b() { fatalError("FAILED: \(name)") }
}
func near(_ n: Any?, _ target: Double) -> Bool { (n as? Double).map { abs($0-target)<0.00001 } ?? false }

// Fixtures only: no sensor data, HealthKit, or actual workout record.
check(FighterWorkoutHeartRateProof.observedBpm([0, 80]) == 80, "8bit")
check(FighterWorkoutHeartRateProof.observedBpm([1, 190, 0]) == 190, "16bit")
check(FighterWorkoutHeartRateProof.observedBpm([0x16, 81, 0, 4]) == 81, "contact and RR")
for invalid in [[0], [4, 81], [2, 80], [16, 80], [16, 80, 0, 0], [0, 0], [0, 255], [0, 80, 1], [32, 80]] as [[UInt8]] {
    check(FighterWorkoutHeartRateProof.observedBpm(invalid) == nil, "reject invalid")
}
var p = FighterWorkoutHeartRateProof(sessionID: "fictional", deviceID: "test", startMs: 1000, durationMs: 12000)
func add(_ seq: Int, _ ms: Double, _ bpm: UInt8, _ connection: String = "a") {
    p.accept(device: "test", connection: connection, sequence: seq, bytes: [0, bpm], now: ms)
}
add(1, 2000, 60); add(2, 3000, 70)
check(near(p.snapshot(now: 3000)["meanSampledBpm"], 65), "mean")
check(near(p.snapshot(now: 3000)["sampledCoverageMs"], 1000), "coverage")
p.interrupt()
add(1, 6000, 80, "b"); add(2, 7000, 100, "b")
let s = p.snapshot(now: 8000)
check(near(s["sampledCoverageMs"], 2000), "no gap bridge")
check(near(s["missingCoverageMs"], 5000), "gap reported")
check(near(s["meanSampledBpm"], 77.5), "weighted valid endpoints")
check(s["observedPeakBpm"] as? Int == 100, "observed peak only")
check(s["maximumConfirmed"] as? Bool == false, "no HRmax inference")
check(s["currentBpm"] as? Int == 100, "recent HR")
check(p.snapshot(now: 12001)["currentBpm"] is NSNull, "stale")
add(2, 8000, 125, "b") // repeated sequence must not create peak
check(p.snapshot(now: 8000)["observedPeakBpm"] as? Int == 100,"duplicate rejected")
p.accept(device: "other", connection: "b", sequence: 3, bytes: [0, 220], now: 9000)
check(p.snapshot(now: 9000)["observedPeakBpm"] as? Int == 100, "no source substitution")
add(3, 13000, 190, "b")
check(!p.active, "deadline")
check(p.snapshot(now: 13001)["reason"] as? String == "time-limit", "explicit stop")
check(p.snapshot(now: 13001)["observedPeakBpm"] as? Int == 100, "no post-deadline packet")
print("PASS: pure native workout strap accumulator fixtures; no physical capture verified")
