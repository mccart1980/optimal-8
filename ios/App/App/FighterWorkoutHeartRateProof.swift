import Foundation

// Bounded in-memory strap accumulator; receipt times are not sensor timestamps.
// Explicit private diary save only, no physiological or training decisions.
struct FighterWorkoutHeartRateProof {
    let sessionID: String
    let deviceID: String
    let startMs: Double
    let deadlineMs: Double
    let workoutID: String?
    let profileGeneration: String?
    let startedAtEpochMs: Double
    let confirmedMaxBpm: Int?
    private var trace: [[String:Double]] = []
    private var segment = 0
    private var highMs: Double = 0
    private var lowMs: Double = 0
    private var transitionMs: Double = 0
    private(set) var observedCount = 0
    private(set) var invalidCount = 0
    // Per-capture, in-memory, bounded counters. No packet, device identity or
    // RR values are included in these diagnostics.
    private var rejectionCounts: [String:Int] = [:]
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
    private var recoveredCheckpoint=false

    init(sessionID: String, deviceID: String, startMs: Double, durationMs: Double = 14_400_000, workoutID: String? = nil, startedAtEpochMs: Double = Date().timeIntervalSince1970*1000, confirmedMaxBpm: Int? = nil, profileGeneration: String? = nil) {
        self.sessionID = sessionID; self.deviceID = deviceID; self.startMs = startMs
        self.deadlineMs = startMs + durationMs
        self.workoutID = workoutID; self.startedAtEpochMs = startedAtEpochMs; self.confirmedMaxBpm = confirmedMaxBpm; self.profileGeneration = profileGeneration
    }
    var active: Bool { endedAt == nil }

    // Strict Heart Rate Measurement 0x2A37 layout, matching the existing JS
    // decoder. Reject contact loss, malformed flags/optional fields and zeros.
    enum Rejection: String {
        case contactNotDetected = "contact-not-detected"
        case invalidBpm = "invalid-bpm"
        case malformed = "malformed-layout-rr"
        case timing = "timestamp-sequence"
        case unknown = "unknown"
    }

    static func classify(_ bytes: [UInt8]) -> (bpm: Int?, rejection: Rejection?) {
        guard bytes.count >= 2 else { return (nil, .malformed) }
        let flags = bytes[0]
        let wide = (flags & 1) != 0, contact = (flags & 4) != 0, detected = (flags & 2) != 0
        // Bits 5 to 7 are reserved: the Heart Rate Profile (4.4) says to ignore them and read the rest as normal.
        // Only bit 2 says a strap can report skin contact. Without it the Heart Rate Service has the strap send bit 1
        // as 1, so that pair means "does not report contact": an ordinary reading, not a broken one.
        var index = 1
        func little16(_ i: Int) -> Int { Int(bytes[i]) + Int(bytes[i + 1]) * 256 }
        guard bytes.count >= index + (wide ? 2 : 1) else { return (nil, .malformed) }
        let bpm = wide ? little16(index) : Int(bytes[index])
        index += wide ? 2 : 1
        if (flags & 8) != 0 {
            guard bytes.count >= index + 2 else { return (nil, .malformed) }
            index += 2
        }
        if (flags & 16) != 0 {
            guard bytes.count - index >= 2, (bytes.count - index) % 2 == 0 else { return (nil, .malformed) }
            while index < bytes.count {
                guard little16(index) > 0 else { return (nil, .malformed) }
                index += 2
            }
        } else if index != bytes.count {
            return (nil, .malformed)
        }
        // Contact loss or implausible direct readings are not converted to BPM.
        // This range is a diagnostic capture guard, not a clinical threshold.
        guard !contact || detected else { return (nil, .contactNotDetected) }
        guard bpm > 0, bpm <= 250 else { return (nil, .invalidBpm) }
        return (bpm, nil)
    }

    static func observedBpm(_ bytes: [UInt8]) -> Int? { classify(bytes).bpm }

    private mutating func reject(_ reason: Rejection) {
        // Bounded, fixed-key counters; the existing aggregate remains separate.
        rejectionCounts[reason.rawValue] = min(60_000, (rejectionCounts[reason.rawValue] ?? 0) + 1)
        invalidCount += 1
        latest = nil
        segment += 1
    }

    mutating func interrupt() { latest = nil; interruptionCount += 1; segment += 1 }

    mutating func accept(device: String, connection: String, sequence: Int, bytes: [UInt8], now: Double) {
        guard active else { return }
        guard now.isFinite else { reject(.timing); return }
        guard trace.count < 60_000 else { finish(now:now,reason:"sample-limit");return }
        guard now < deadlineMs else { finish(now: now, reason: "time-limit"); return }
        guard device == deviceID, !connection.isEmpty else { reject(.unknown); return }
        guard sequence > 0, now >= startMs, lastReceipt.map({ now > $0 }) ?? true else {
            reject(.timing); return
        }
        lastReceipt = now
        if lastConnection != connection {
            guard !seenConnections.contains(connection) else {
                reject(.timing); return
            }
            seenConnections.insert(connection); lastConnection = connection; lastSequence = 0; latest = nil; segment += 1
        }
        guard sequence > lastSequence else { reject(.timing); return }
        lastSequence = sequence
        let reading = Self.classify(bytes)
        guard let bpm = reading.bpm else { reject(reading.rejection ?? .unknown); return }
        if let previous = latest {
            if previous.connection == connection && sequence == previous.sequence + 1 {
                let dt = now - previous.at
                if dt > 0 && dt <= 5000 {
                    coverageMs += dt
                    area += dt * Double(previous.bpm + bpm) / 2
                    if let max = confirmedMaxBpm {
                        let threshold = Double(max)*0.9
                        let aboveA = Double(previous.bpm)>=threshold, aboveB = Double(bpm)>=threshold
                        if aboveA && aboveB { highMs += dt }
                        else if !aboveA && !aboveB { lowMs += dt }
                        else { transitionMs += dt }
                    }
                } else { segment += 1 }
            } else { segment += 1 }
        }
        trace.append(["offsetMs":now-startMs,"bpm":Double(bpm),"segment":Double(segment)])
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
            "observedCount": observedCount, "invalidCount": invalidCount, "rejectionCounts": rejectionCounts, "interruptions": interruptionCount,
            "sampledCoverageMs": covered, "missingCoverageMs": max(0, elapsed - covered),
            "observedPeakBpm": peak.map { $0 as Any } ?? NSNull(),
            "meanSampledBpm": covered > 0 ? (area / covered) as Any : NSNull(),
            "currentBpm": recent ? (latest.map { $0.bpm as Any } ?? NSNull()) : NSNull(),
            "receiptAgeMs": latest.map { max(0, now - $0.at) as Any } ?? NSNull(),
            "compareOnly": true, "sourceKind": "chest-strap", "maximumConfirmed": confirmedMaxBpm != nil,
            "workoutId": workoutID.map { $0 as Any } ?? NSNull(), "profileGeneration": profileGeneration.map { $0 as Any } ?? NSNull(),
            "startedAt": startedAtEpochMs, "confirmedMaxBpm": confirmedMaxBpm.map { $0 as Any } ?? NSNull(),
            "atOrAbove90Ms":confirmedMaxBpm == nil ? NSNull() : highMs as Any,
            "below90Ms":confirmedMaxBpm == nil ? NSNull() : lowMs as Any,
            "uncertainTransitionMs":confirmedMaxBpm == nil ? NSNull() : transitionMs as Any
        ]
    }
    // A linked, completed timer can ask for its own observed samples before the workout ends.
    // Out-of-window observations are never returned; no save or training decision is involved.
    func timerWindow(start:Double,end:Double,now:Double,wallNow:Double=Date().timeIntervalSince1970*1000)->[String:Any]? {
        guard !recoveredCheckpoint,start.isFinite,end.isFinite,start>0,end>start,end-start<=14_400_000,
              end<=wallNow+1_000,
              abs((wallNow-startedAtEpochMs)-(now-startMs))<=2_000 else{return nil}
        let points=trace.filter { p in
            guard let offset=p["offsetMs"] else{return false}
            let time=startedAtEpochMs+offset
            return time>=start && time<=end
        }
        return ["startedAt":startedAtEpochMs,"sourceKind":"chest-strap","sessionId":sessionID,"workoutId":workoutID.map{$0 as Any} ?? NSNull(),"profileGeneration":profileGeneration.map{$0 as Any} ?? NSNull(),"trace":points]
    }
    func result(now:Double)->[String:Any]? {
        guard !active else { return nil }
        var output=snapshot(now:now)
        output["trace"]=trace
        return output
    }
}

// Development proof: a linked capture checkpoint contains only the same
// direct BPM samples intended for the private workout diary. No RR intervals,
// BLE identifiers, packet bytes, or absolute monotonic device clock are stored.
struct FighterStrapCheckpoint:Codable,Equatable {
    struct Point:Codable,Equatable {
        let offsetMs:Double
        let bpm:Int
        let segment:Int
    }
    var schema=1
    let sessionId:String
    let workoutId:String
    let profileGeneration:String?
    let startedAtMs:Double
    let elapsedMs:Double
    let wasActive:Bool
    let reason:String?
    let invalidCount:Int
    let interruptions:Int
    let confirmedMaxBpm:Int?
    let trace:[Point]
    var valid:Bool {
        func text(_ v:String,_ max:Int)->Bool { !v.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && v.count<=max }
        guard schema==1,text(sessionId,128),text(workoutId,300),profileGeneration.map({text($0,128)}) ?? true,
              startedAtMs.isFinite,startedAtMs>=1,elapsedMs.isFinite,(1...14_400_000).contains(elapsedMs),
              (wasActive ? reason==nil : (reason.map{text($0,128)} ?? false)),
              (0...1_000_000).contains(invalidCount),(0...1_000_000).contains(interruptions),
              confirmedMaxBpm.map({(40...250).contains($0)}) ?? true,trace.count<=60_000 else{return false}
        var prev:Point?=nil
        for p in trace {
            guard p.offsetMs.isFinite,p.offsetMs>=0,p.offsetMs<=elapsedMs,(1...250).contains(p.bpm),(0...2_000_000).contains(p.segment) else{return false}
            if let prev, (p.offsetMs<=prev.offsetMs || p.segment<prev.segment){return false}
            prev=p
        }
        return true
    }
}
extension FighterWorkoutHeartRateProof {
    // A linked receipt can be checkpointed without device identity or live state.
    func checkpoint(now:Double)->FighterStrapCheckpoint? {
        guard let workoutID,now.isFinite else{return nil}
        let end=endedAt ?? max(startMs,min(now,deadlineMs))
        let elapsed=max(1,end-startMs)
        let points=trace.compactMap { p -> FighterStrapCheckpoint.Point? in
            guard let offset=p["offsetMs"],let bpm=p["bpm"],let seg=p["segment"] else{return nil}
            return .init(offsetMs:offset,bpm:Int(bpm),segment:Int(seg))
        }
        guard points.count==trace.count else{return nil}
        let result=FighterStrapCheckpoint(sessionId:sessionID,workoutId:workoutID,profileGeneration:profileGeneration,startedAtMs:startedAtEpochMs,elapsedMs:elapsed,wasActive:active,reason:reason,invalidCount:invalidCount,interruptions:interruptionCount,confirmedMaxBpm:confirmedMaxBpm,trace:points)
        return result.valid ? result:nil
    }

    // A relaunched phone must never resume or bridge an old sensor connection:
    // reconstruct only the saved observations as an explicitly ended recording.
    static func recover(_ c:FighterStrapCheckpoint)->Self? {
        guard c.valid else{return nil}
        var p=Self(sessionID:c.sessionId,deviceID:"",startMs:0,workoutID:c.workoutId,startedAtEpochMs:c.startedAtMs,confirmedMaxBpm:c.confirmedMaxBpm,profileGeneration:c.profileGeneration)
        p.recoveredCheckpoint=true
        p.endedAt=c.elapsedMs
        p.reason=c.wasActive ? "phone-relaunched":c.reason
        p.invalidCount=c.invalidCount
        p.interruptionCount=c.interruptions+(c.wasActive ? 1:0)
        p.trace=c.trace.map { ["offsetMs":$0.offsetMs,"bpm":Double($0.bpm),"segment":Double($0.segment)] }
        p.observedCount=c.trace.count
        var previous:FighterStrapCheckpoint.Point?=nil
        for point in c.trace {
            p.peak=max(p.peak ?? point.bpm,point.bpm)
            if let prev=previous,prev.segment==point.segment {
                let dt=point.offsetMs-prev.offsetMs
                if dt>0 && dt<=5000 {
                    p.coverageMs+=dt;p.area+=dt*Double(prev.bpm+point.bpm)/2
                    if let max=c.confirmedMaxBpm {
                        let a=Double(prev.bpm)>=Double(max)*0.9,b=Double(point.bpm)>=Double(max)*0.9
                        if a&&b {p.highMs+=dt} else if !a && !b {p.lowMs+=dt} else {p.transitionMs+=dt}
                    }
                }
            }
            previous=point
        }
        // No latest/live reading or prior connection survives.
        return p
    }
}

// Private file helper. A corrupt receipt is never silently erased; the
// caller must obtain explicit permission to discard it.
struct FighterStrapCheckpointDisk {
    let file:URL
    static let maxBytes=8_000_000
    func load()throws->FighterStrapCheckpoint? {
        guard FileManager.default.fileExists(atPath:file.path) else{return nil}
        // URL resource values can cache the old file's size across an atomic
        // replacement. Stat the actual pathname afresh before reading.
        let attrs=try FileManager.default.attributesOfItem(atPath:file.path)
        guard let number=attrs[.size] as? NSNumber,(1...Self.maxBytes).contains(number.intValue) else{throw CocoaError(.fileReadCorruptFile)}
        let size=number.intValue
        let bytes=try Data(contentsOf:file)
        guard bytes.count==size,let c=try? JSONDecoder().decode(FighterStrapCheckpoint.self,from:bytes),c.valid else{throw CocoaError(.fileReadCorruptFile)}
        return c
    }
    func save(_ checkpoint:FighterStrapCheckpoint)throws {
        guard checkpoint.valid else{throw CocoaError(.fileWriteUnknown)}
        let data=try JSONEncoder().encode(checkpoint)
        guard data.count<=Self.maxBytes else{throw CocoaError(.fileWriteOutOfSpace)}
        #if os(iOS)
        try data.write(to:file,options:[.atomic,.completeFileProtectionUntilFirstUserAuthentication])
        #else
        try data.write(to:file,options:.atomic)
        #endif
    }
    func clear()throws {
        if FileManager.default.fileExists(atPath:file.path){try FileManager.default.removeItem(at:file)}
        if FileManager.default.fileExists(atPath:file.path){throw CocoaError(.fileWriteUnknown)}
    }
}
