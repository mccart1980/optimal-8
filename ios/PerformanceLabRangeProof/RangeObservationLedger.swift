import Foundation

// Receipt-side diagnostic only: never signed lane position, exact ground
// distance, verified precision or an actual exercise record.
struct RangeObservationLedger {
    enum Outcome: String, Codable { case radial, unavailable, suspended, resumed, removed, invalidated, stopped }
    struct Event: Codable, Equatable {
        let trialID: UUID
        let sequence: Int
        let receiptUptimeMs: Double
        let outcome: Outcome
        let radialMeters: Double?
    }
    let trialID: UUID
    let startedUptimeMs: Double
    let durationMs: Double
    let extendedRequested: Bool
    private(set) var events: [Event] = []
    private(set) var finished = false
    private(set) var suspended = false
    private(set) var endReason: String?
    private let maxEvents = 4096
    private var previousValid: Event?
    private var validGapMs: Double = 0
    private var validGapCount = 0
    private(set) var longestValidGapMs: Double?

    init(trialID: UUID, startedUptimeMs: Double, durationMs: Double = 120_000, extendedRequested: Bool) {
        self.trialID = trialID; self.startedUptimeMs = startedUptimeMs
        self.durationMs = durationMs; self.extendedRequested = extendedRequested
    }
    var endsAt: Double { startedUptimeMs + durationMs }
    var active: Bool { !finished }
    mutating func finish(_ reason: String, at: Double, outcome: Outcome = .stopped) {
        guard active else { return }
        finished = true; endReason = reason; previousValid = nil
        if at.isFinite, events.count < maxEvents {
            let t = max(startedUptimeMs, min(at, endsAt))
            if let last = events.last, t < last.receiptUptimeMs { return }
            events.append(Event(trialID: trialID, sequence: events.count + 1, receiptUptimeMs: t, outcome: outcome, radialMeters: nil))
        }
    }
    // No extrapolation across suspension, removal, nil distance, missing
    // updates or invalid callbacks. Retain nils and gaps for coverage, but
    // no location coordinate, discovery token or device ID.
    mutating func observe(_ outcome: Outcome, radialMeters: Double? = nil, at: Double) {
        guard active else { return }
        guard at.isFinite, at >= startedUptimeMs, (events.last.map { at > $0.receiptUptimeMs } ?? true) else {
            finish("invalid-receipt-clock",at: events.last?.receiptUptimeMs ?? startedUptimeMs, outcome: .invalidated); return
        }
        guard at < endsAt else { finish("time-limit",at: at); return }
        guard events.count < maxEvents-1 else { finish("buffer-limit",at:at);return }
        var type = outcome
        var radial: Double? = nil
        if type == .radial {
            if !suspended, let m=radialMeters,m.isFinite,m>=0 { radial=m }
            else { type = .unavailable }
        }
        if type == .suspended { suspended=true }
        if type == .resumed { suspended=false }
        if type == .removed || type == .invalidated { finish(type.rawValue,at:at,outcome:type);return }
        if type == .stopped { finish("stopped",at:at);return }
        let ev=Event(trialID:trialID,sequence:events.count+1,receiptUptimeMs:at,outcome:type,radialMeters:radial)
        if let previous=previousValid, type == .radial {
            let gap=at-previous.receiptUptimeMs
            validGapMs += gap; validGapCount += 1
            longestValidGapMs=max(longestValidGapMs ?? gap,gap)
        }
        previousValid=type == .radial ? ev : nil
        events.append(ev)
    }
    // Receipt age is not measured sensor age. A gap makes the most recent
    // distance unavailable, regardless of any previous valid sample.
    func freshRadial(at: Double, maxReceiptAgeMs: Double) -> Double? {
        guard active,!suspended,at.isFinite,maxReceiptAgeMs.isFinite,maxReceiptAgeMs>0,at<endsAt,
              let last=events.last,last.outcome == .radial,
              at>=last.receiptUptimeMs,at-last.receiptUptimeMs<=maxReceiptAgeMs else{return nil}
        return last.radialMeters
    }
    var radialCount: Int { events.filter { $0.outcome == .radial }.count }
    var unavailableCount: Int { events.filter { $0.outcome == .unavailable }.count }
    var suspensionCount: Int { events.filter { $0.outcome == .suspended }.count }
    var meanValidReceiptGapMs: Double? { validGapCount>0 ? validGapMs/Double(validGapCount) : nil }
}
