import Foundation

// A diagnostic quality gate, not a claim of measured sprint/throw accuracy.
struct FighterDistanceProof {
    static let maxAccuracy = 8.0
    static let maxFreshness = 2.0
    static let maxGap = 3.0
    static let maxDuration = 1200.0
    static func validFix(time: Double, receipt: Double, accuracy: Double) -> Bool {
        time.isFinite && receipt.isFinite && accuracy.isFinite && accuracy > 0 && accuracy <= maxAccuracy &&
        receipt - time <= maxFreshness && time - receipt <= 0.2
    }
    let started: Double
    let startAccuracy: Double
    private(set) var lastTime: Double
    private(set) var lastAccuracy: Double
    private(set) var path = 0.0
    private(set) var covered = 0.0
    private(set) var accepted = 1
    private(set) var rejected = 0
    private(set) var gaps = 0
    private(set) var worstAccuracy: Double
    init(time: Double, accuracy: Double) {
        started = time
        startAccuracy = accuracy
        lastTime = time
        lastAccuracy = accuracy
        worstAccuracy = accuracy
    }
    mutating func reject() { rejected += 1 }
    // Coordinate geometry is computed on the platform; only these scalars
    // enter the proof. Do not bridge, persist, or export the coordinates.
    mutating func add(time: Double, receipt: Double, accuracy: Double, segment: Double) -> Bool {
        let dt = time - lastTime
        guard Self.validFix(time: time, receipt: receipt, accuracy: accuracy), dt > 0,
              receipt - started <= Self.maxDuration, segment.isFinite, segment >= 0,
              segment <= 15 * dt + lastAccuracy + accuracy else { reject(); return false }
        if dt > Self.maxGap { gaps += 1 } else { path += segment; covered += dt }
        lastTime = time
        lastAccuracy = accuracy
        worstAccuracy = max(worstAccuracy, accuracy)
        accepted += 1
        return true
    }
    func result(now: Double, net: Double) -> [String: Any] {
        let duration = now - started
        let coverage = duration > 0 ? min(1, covered / duration) : 0
        let endpointRadiusSum = startAccuracy + lastAccuracy
        var result: [String: Any] = ["elapsedSeconds": max(0, duration), "accepted": accepted, "rejected": rejected,
            "gaps": gaps, "coverage": coverage, "worstAccuracyM": worstAccuracy, "endpointRadiusSumM": endpointRadiusSum]
        let failure: String?
        if !duration.isFinite || duration <= 0 || duration > Self.maxDuration { failure = "Invalid or expired trial duration." }
        else if now - lastTime > Self.maxFreshness || lastTime > now + 0.2 { failure = "No fresh finish fix." }
        else if gaps > 0 || coverage < 0.85 || accepted < 8 { failure = "Insufficient continuous location coverage." }
        else if !net.isFinite || net < 100 { failure = "Too short for this outdoor GPS diagnostic. Use a marked course or tape." }
        else if path < net * 0.98 || path > net * 1.35 { failure = "Path and straight-line estimate disagree. Use a straight marked course." }
        else { failure = nil }
        if let reason = failure {
            result["qualified"] = false; result["reason"] = reason
        } else {
            result["qualified"] = true
            result["straightLineM"] = net
            result["pathM"] = path
        }
        return result
    }
}
