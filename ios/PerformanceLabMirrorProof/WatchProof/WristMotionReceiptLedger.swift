import Foundation

// Diagnostic only. A watch measures the wrist, not the bar. We do not
// integrate acceleration or derive velocity, repetitions or recommendations.
enum MotionSide: String, CaseIterable, Identifiable, Hashable {
    case left = "Left", right = "Right"
    var id: String { rawValue }
}
struct MotionVector {
    let x: Double, y: Double, z: Double
    var finite: Bool { [x,y,z].allSatisfy(\.isFinite) }
    var norm: Double { sqrt(x*x+y*y+z*z) }
    func dot(_ other: MotionVector) -> Double { x*other.x+y*other.y+z*other.z }
}
struct MotionReceipt {
    let trial: UUID
    let sensorSeconds: Double
    let receivedUptime: Double
    let gravityG: MotionVector
    let userAccelerationG: MotionVector
    let rotationRadiansPerSecond: MotionVector
}
struct WristMotionFrame {
    let sensorSeconds: Double
    let receivedUptime: Double
    let upwardAccelerationMps2: Double
    let upwardRotationRadiansPerSecond: Double
}
struct WristMotionReceiptLedger {
    let trial: UUID
    let wrist: MotionSide
    let workingHand: MotionSide
    let startUptime: Double
    let durationSeconds: Double = 20
    // Memory-only bounded buffer; never written, transmitted or logged.
    private var receipts: [MotionReceipt] = []
    let maxSamples = 2500
    private(set) var accepted = 0
    private(set) var rejected = 0
    private(set) var gaps = 0
    private(set) var observedSeconds: Double = 0
    private(set) var last: WristMotionFrame?
    private var firstReceiptOffset: Double?
    private(set) var ended = false
    private var referenceEndEligible = false

    init(trial: UUID, wrist: MotionSide, workingHand: MotionSide, startUptime: Double) {
        self.trial = trial
        self.wrist = wrist
        self.workingHand = workingHand
        self.startUptime = startUptime
    }
    mutating func ingest(_ sample: MotionReceipt) -> Bool {
        guard !ended, receipts.count < maxSamples, wrist == workingHand, sample.trial == trial,
              sample.sensorSeconds.isFinite, sample.sensorSeconds >= 0,
              sample.receivedUptime.isFinite,
              sample.receivedUptime >= startUptime,
              sample.receivedUptime < startUptime + durationSeconds,
              sample.gravityG.finite, sample.userAccelerationG.finite,
              sample.rotationRadiansPerSecond.finite,
              (0.85...1.15).contains(sample.gravityG.norm),
              sample.userAccelerationG.norm <= 32,
              sample.rotationRadiansPerSecond.norm <= 100,
              last.map({ sample.sensorSeconds > $0.sensorSeconds && sample.receivedUptime >= $0.receivedUptime }) ?? true else {
            rejected += 1
            return false
        }
        // Both clocks are recorded, but do not assume a known absolute offset.
        // Reject a growing delivery backlog relative to this trial's first receipt.
        let offset = sample.receivedUptime - sample.sensorSeconds
        guard firstReceiptOffset.map({ offset - $0 <= 0.25 }) ?? true else {
            rejected += 1
            return false
        }
        if firstReceiptOffset == nil { firstReceiptOffset = offset }
        if let prev = last {
            let dt = sample.sensorSeconds - prev.sensorSeconds
            if dt > 0.05 || sample.receivedUptime - prev.receivedUptime > 0.10 { gaps += 1 } else { observedSeconds += dt }
        }
        let gravity = sample.gravityG
        last = WristMotionFrame(sensorSeconds: sample.sensorSeconds,
                                receivedUptime: sample.receivedUptime,
                                upwardAccelerationMps2: -9.80665 * sample.userAccelerationG.dot(gravity) / gravity.norm,
                                upwardRotationRadiansPerSecond: -sample.rotationRadiansPerSecond.dot(gravity) / gravity.norm)
        receipts.append(sample)
        accepted += 1
        return true
    }
    mutating func end(referenceEligible: Bool = true) {
        guard !ended else { return }
        ended = true
        referenceEndEligible = referenceEligible
    }
    // Match the offline proof's conservative timing/coverage gates. This
    // only means the raw trial can be examined; it does not prove clock
    // alignment, stationary bounds, a bar movement, velocity, or accuracy.
    func traceForReference() -> [MotionReceipt]? {
        guard ended, referenceEndEligible, wrist == workingHand, rejected == 0, gaps == 0,
              receipts.count >= 20, receipts.count <= maxSamples,
              let first = receipts.first, let last = receipts.last,
              last.sensorSeconds - first.sensorSeconds <= durationSeconds else { return nil }
        for i in 1..<receipts.count {
            let dt = receipts[i].sensorSeconds - receipts[i-1].sensorSeconds
            if dt <= 0 || dt > 0.025 { return nil }
        }
        return receipts
    }
    func current(at uptime: Double) -> WristMotionFrame? {
        guard !ended, uptime.isFinite, uptime >= startUptime,
              uptime < startUptime + durationSeconds, let last,
              uptime >= last.receivedUptime, uptime-last.receivedUptime <= 0.25 else { return nil }
        return last
    }
}
