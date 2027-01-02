import Foundation
struct FighterMotionSample {let t:Double;let vertical:Double;let lateral:Double;let rotation:Double}
enum FighterWristTrial {
    // One explicitly initiated upward wrist excursion with stationary endpoints.
    // This is only a constrained diagnostic estimate, not a barbell measurement.
    static func estimate(_ s:[FighterMotionSample], id:UUID, measuredAt:Double)->FighterWristResult {
        func reject(_ why:String)->FighterWristResult {
            .init(id:id,measuredAt:measuredAt,accepted:false,reason:why,meanMps:nil,peakMps:nil,travelM:nil,durationS:nil)
        }
        guard s.count >= 50, s.count <= 1000,
              s.allSatisfy({[$0.t,$0.vertical,$0.lateral,$0.rotation].allSatisfy(\.isFinite)}) else{return reject("Insufficient valid observations")}
        guard s.allSatisfy({abs($0.lateral)<3 && abs($0.rotation)<1.25 && abs($0.vertical)<25}) else{return reject("Rotating or lateral wrist motion")}
        let start=s[0].t,end=s.last!.t
        guard end-start>=1,end-start<=12 else{return reject("Invalid observation duration")}
        for i in 1..<s.count {let dt=s[i].t-s[i-1].t;if dt<=0||dt>0.08{return reject("Motion sample gap")}}
        let pre=s.prefix{ $0.t-start<=0.4 },post=s.reversed().prefix{end-$0.t<=0.4}
        guard pre.count>=12,post.count>=12,
              pre.allSatisfy({abs($0.vertical)<0.45}),post.allSatisfy({abs($0.vertical)<0.45}) else{return reject("Stationary start and end required")}
        let bias=pre.reduce(0){$0+$1.vertical}/Double(pre.count)
        var v=[0.0]
        for i in 1..<s.count {v.append(v[i-1]+(s[i].t-s[i-1].t)*((s[i-1].vertical+s[i].vertical)/2-bias))}
        guard abs(v.last!)<0.18 else{return reject("Velocity drift too large")}
        v=v.enumerated().map{idx,val in val-v.last!*(s[idx].t-start)/(end-start)}
        guard let first=v.firstIndex(where:{$0>0.10}),let last=v.lastIndex(where:{$0>0.10}),last>first,
              v.min()! > -0.15 else{return reject("No clear upward excursion or reversal")}
        let duration=s[last].t-s[first].t
        guard duration>0.15,duration<6 else{return reject("Ambiguous movement phase")}
        var travel=0.0
        for i in (first+1)...last {travel+=(s[i].t-s[i-1].t)*(v[i]+v[i-1])/2}
        let peak=v[first...last].max()!
        guard travel>=0.08,travel<2,peak<5,travel/duration<=peak else{return reject("Implausible wrist travel")}
        return .init(id:id,measuredAt:measuredAt,accepted:true,reason:"Unverified vertical wrist estimate",
                     meanMps:travel/duration,peakMps:peak,travelM:travel,durationS:duration)
    }
}

// BAR SPEED, SET BY SET
//
// The Watch rides on the wrist, and in a barbell lift the wrist goes where the bar goes. Upward acceleration is added up into
// speed. That sum wanders, so it is brought back to nought whenever the wrist is truly still: standing with the bar, at the top
// of a rep, on the floor. Between two still moments each clear run up or down is measured, and a run up of the right size for
// the lift is a rep. It is a wrist reading on test. It never sets a weight.
enum FighterLift: String, Codable, CaseIterable, Identifiable {
    case squat, bench, trapBar = "tbdl", pushPress = "pp", trapBarJump = "tbjump", benchThrow = "bthrow"
    var id: String { rawValue }
    var name: String {
        switch self {
        case .squat: return "Squat"
        case .bench: return "Bench press"
        case .trapBar: return "Trap-bar deadlift"
        case .pushPress: return "Push press"
        case .trapBarJump: return "Trap bar jump"
        case .benchThrow: return "Bench throw"
        }
    }
    /// Fast lifts are never ground out, so a slow patch part way up is not looked for.
    var fast: Bool { self == .pushPress || self == .trapBarJump || self == .benchThrow }
    /// How much slower than the first rep ends the set, as the programme has it.
    var stopPercent: Double { fast ? 10 : 20 }
    /// Starts by going down; least travel up and down in metres; how far up may differ from how far down.
    fileprivate var rule: (down: Bool, up: Double, dip: Double, low: Double, high: Double) {
        switch self {
        case .squat: return (true, 0.25, 0.20, 0.6, 1.7)
        case .bench: return (true, 0.14, 0.12, 0.6, 1.7)
        case .trapBar: return (false, 0.25, 0, 0, 9)
        case .pushPress: return (false, 0.30, 0, 0, 9)
        case .trapBarJump: return (true, 0.30, 0.12, 0.5, 6)
        case .benchThrow: return (true, 0.18, 0.14, 0.45, 4)
        }
    }
}
struct FighterRep: Codable, Equatable {
    var meanMps: Double
    var peakMps: Double
    var travelM: Double
    /// Seconds into the set when the rep finished.
    var endS: Double
    var dictionary: [String: Any] { ["meanMps": meanMps, "peakMps": peakMps, "travelM": travelM, "endS": endS] }
    var valid: Bool {
        [meanMps, peakMps, travelM, endS].allSatisfy(\.isFinite) && meanMps > 0 && meanMps <= peakMps && peakMps < 8 && travelM > 0 && travelM < 2 && endS >= 0
    }
}
final class FighterRepCounter {
    private final class Run {
        let up: Bool, first: Int
        var last: Int, travel: Double, peak: Double, speed: [Double], rep: Int?
        init(up: Bool, first: Int, last: Int, travel: Double, peak: Double, speed: [Double]) {
            self.up = up; self.first = first; self.last = last; self.travel = travel; self.peak = peak; self.speed = speed
        }
    }
    static let rate = 100.0
    private static let slow = 0.04
    let lift: FighterLift
    private let dt = 1 / FighterRepCounter.rate
    private let short = 25, long = 60, veryLong = 240, midLong = 140
    private(set) var a: [Double] = [], rot: [Double] = [], g: [MotionTilt] = []
    private var anchor = 0, v = 0.0, unsure = 0.05, climbed = 0.0, topSpeed = 0.0, expected = 0.0, bias = 0.0
    private var runs: [Run] = []
    private(set) var ready = false
    private(set) var reps: [FighterRep] = []
    /// Times the reading was lost part way through and had to start again. A rep may be missing.
    private(set) var lost = 0
    private var lastFeed: (t: Double, a: Double, rot: Double, g: MotionTilt)?
    private var nextT = 0.0
    // The old anchor detector and the independent full-stream filter have
    // different prerequisites. Track source integrity without changing lost.
    private var firstSourceT: Double?
    private(set) var sourceGapCount = 0
    private(set) var invalidSourceCount = 0
    private(set) var anchorLossCount = 0
    private let recordSource:Bool
    private var sourceBytes=Data()
    private var sourceTruncated=false
    var sourceTrace:FighterBarSourceTrace? {
        guard recordSource else{return nil}
        return .init(sampleCount:sourceBytes.count/FighterBarSourceTrace.rowBytes,invalidCount:invalidSourceCount,truncated:sourceTruncated,data:sourceBytes)
    }
    private func recordSourceSample(t:Double,acceleration:Double,rotation:Double,gravity:MotionTilt) {
        guard recordSource else{return}
        let elapsed=t-(firstSourceT ?? t)
        let values=[acceleration,rotation,gravity.x,gravity.y,gravity.z].map{Float($0)}
        guard sourceBytes.count/FighterBarSourceTrace.rowBytes<FighterBarSourceTrace.maxSamples,elapsed.isFinite,abs(elapsed)<=600,values.allSatisfy(\.isFinite) else {sourceTruncated=true;return}
        // Relative sensor time only; never wall time or device uptime. Preserve
        // irregular/duplicate callbacks, don't reconstruct them from the grid.
        var offset=Int32((elapsed*1_000_000).rounded()).littleEndian
        withUnsafeBytes(of:&offset){sourceBytes.append(contentsOf:$0)}
        for value in values {
            var bits=value.bitPattern.littleEndian
            withUnsafeBytes(of:&bits){sourceBytes.append(contentsOf:$0)}
        }
    }
    func noteInvalidSourceSample() { invalidSourceCount = min(1000, invalidSourceCount + 1) }
    var continuousSourceComplete: Bool {
        guard let first = firstSourceT, let last = lastFeed?.t,
              sourceGapCount == 0, invalidSourceCount == 0,
              last > first, last-first <= 600, a.count >= 17, a.count <= 60_000 else { return false }
        let expected = Int(round((last-first)*Self.rate))+1
        return abs(a.count-expected)<=1 && a.count==rot.count && a.count==g.count
    }

    init(lift:FighterLift,recordSource:Bool=false) {self.lift=lift;self.recordSource=recordSource}
    var seconds: Double { Double(a.count) * dt }

    /// Readings arrive with their own clock. Put them on an even grid so a late one does not bend the sum.
    func feed(t: Double, acceleration: Double, rotation: Double, gravity: MotionTilt) {
        guard t.isFinite, acceleration.isFinite, rotation.isFinite, gravity.finite else { noteInvalidSourceSample(); return }
        recordSourceSample(t:t,acceleration:acceleration,rotation:rotation,gravity:gravity)
        let gravityNorm = sqrt(gravity.x*gravity.x+gravity.y*gravity.y+gravity.z*gravity.z)
        if abs(acceleration)>200 || rotation<0 || rotation>100 || !(0.9...1.1).contains(gravityNorm) { noteInvalidSourceSample() }
        guard let old = lastFeed else { firstSourceT=t; lastFeed = (t, acceleration, rotation, gravity); nextT = t; push(acceleration, rotation, gravity); nextT += dt; return }
        guard t > old.t else { noteInvalidSourceSample(); return }
        if t-old.t > 0.04 { sourceGapCount = min(1000, sourceGapCount+1) }
        if t - old.t > 0.25 {
            // A real hole in the readings. Nothing is guessed across it.
            lost += 1
            restart(); nextT = t
        }
        while nextT <= t {
            let k = min(1, max(0, (nextT - old.t) / (t - old.t)))
            push(old.a + (acceleration - old.a) * k, old.rot + (rotation - old.rot) * k, k < 0.5 ? old.g : gravity)
            nextT += dt
        }
        lastFeed = (t, acceleration, rotation, gravity)
    }
    private func restart() { ready = false; anchor = a.count; v = 0; unsure = 0.05; climbed = 0; topSpeed = 0; runs = [] }

    private func calm(_ x: ArraySlice<Double>) -> (mean: Double, spread: Double) {
        let n = Double(x.count), m = x.reduce(0, +) / n
        return (m, (x.reduce(0) { $0 + ($1 - m) * ($1 - m) } / n).squareRoot())
    }
    private func turning(_ w: Int) -> Double { rot.suffix(w).reduce(0, +) / Double(w) }

    func push(_ acceleration: Double, _ rotation: Double, _ gravity: MotionTilt) {
        a.append(acceleration); rot.append(rotation); g.append(gravity)
        let i = a.count - 1
        guard i > 0 else { return }
        v += ((a[i] + a[i - 1]) / 2 - bias) * dt
        // How far the speed could have wandered since the wrist was last still: time, and any knock.
        unsure += 0.05 * dt + 0.012 * max(0, abs(a[i]) - 9)
        if v > Self.slow { climbed += v * dt; topSpeed = max(topSpeed, v) } else if v < -Self.slow { climbed = 0; topSpeed = 0 }
        // Back at the top of a rep a calm moment is the end of it. Part way up it is a sticking point, not a rest.
        let top = expected > 0 && climbed >= 0.78 * expected && (lift.fast || v < 0.4 * topSpeed)
        let middle = !lift.fast && unsure < 0.3 && expected > 0 && climbed > 0.12 * expected && climbed < 1.3 * expected && !top
        var still = false, level = 0.0
        if i >= short {
            let c = calm(a.suffix(short)), since = Double(i - anchor) * dt
            level = c.mean
            if c.spread < 0.42, abs(c.mean - bias) < 0.18, turning(short) < 0.45, abs(v) < (top ? 0.35 : min(0.12, unsure)), !middle { still = true }
            else if i >= long, c.spread < 0.6, since >= 0.6, !middle {
                let w = calm(a.suffix(long))
                if w.spread < 0.45, abs(w.mean) < 0.2, turning(long) < 0.45, abs(v) < min(0.8, unsure) { still = true; level = w.mean }
            }
            if !still, i >= veryLong, c.spread < 0.6, since >= (middle ? 1.4 : 2.4) {
                let n = middle ? midLong : veryLong, w = calm(a.suffix(n))
                if w.spread < 0.33, abs(w.mean) < 0.2, turning(n) < 0.45, abs(v) < (middle ? max(0.15, unsure) : 1.2) { still = true; level = w.mean }
            }
        }
        if still {
            if ready, i - anchor > short { measure(anchor, i - short + 1, split: true) }
            level = min(0.15, max(-0.15, level))
            bias = ready ? 0.97 * bias + 0.03 * level : level
            ready = true; anchor = i; v = 0; unsure = 0.05
            if top { climbed = 0; topSpeed = 0 }
        } else if ready, Double(i - anchor) * dt > 16 {
            lost += 1; anchorLossCount = min(1000, anchorLossCount+1); ready = false; anchor = i; v = 0; runs = []
        } else if !ready { v = 0 }
    }

    /// The speed between two still moments. What is left over at the end is taken back from where it could have crept in:
    /// evenly with time, and at any knock.
    private func measure(_ from: Int, _ to: Int, split: Bool) {
        guard to - from >= 3 else { return }
        let x = a[from...to].map { $0 - bias }
        var speed = [0.0], share = [0.0]
        for k in 1..<x.count {
            speed.append(speed[k - 1] + (x[k] + x[k - 1]) / 2 * dt)
            share.append(share[k - 1] + 0.05 * dt + 0.012 * max(0, abs(a[from + k]) - 9))
        }
        let left = speed.last!, whole = share.last!
        for k in speed.indices { speed[k] -= left * share[k] / whole }
        let n = speed.count
        if split, expected > 0 {
            // A short calm spell once the lift has all but stopped is the real end of it.
            let spell = 15
            var up = 0.0, best = 0.0, q = 1
            while q < n - spell - 1 {
                if speed[q] > Self.slow { up += speed[q] * dt; best = max(best, speed[q]) } else if speed[q] < -Self.slow { up = 0; best = 0 }
                if up > 0.7 * expected, speed[q] < 0.45 * best, speed[q] > Self.slow {
                    let c = calm(x[q..<(q + spell)])
                    if c.spread < 0.35, abs(c.mean) < 0.18 { measure(from, from + q + 1, split: false); measure(from + q + 1, to, split: true); return }
                }
                q += 1
            }
        }
        var i = 0
        while i < n {
            let sign: Double = speed[i] > Self.slow ? 1 : speed[i] < -Self.slow ? -1 : 0
            if sign == 0 { i += 1; continue }
            var j = i
            while j + 1 < n, speed[j + 1] * sign > Self.slow { j += 1 }
            add(up: sign > 0, from + i, from + j, Array(speed[i...j]))
            i = j + 1
        }
    }
    private func add(up: Bool, _ first: Int, _ last: Int, _ speed: [Double]) {
        let travel = abs(speed.reduce(0, +)) * dt
        guard travel >= 0.012 else { return }
        let peak = speed.map { abs($0) }.max()!
        let run: Run
        // The same way again after a short stall is the same movement.
        if let old = runs.last, old.up == up, Double(first - old.last) * dt <= (up ? 0.7 : 1.2) {
            old.speed += Array(repeating: 0, count: max(0, first - old.last - 1)) + speed
            old.last = last; old.travel += travel; old.peak = max(old.peak, peak); run = old
        } else { run = Run(up: up, first: first, last: last, travel: travel, peak: peak, speed: speed); runs.append(run) }
        if !up, lift.rule.down { expected = run.travel }
        if up { check(run) }
    }
    private func check(_ r: Run) {
        let rule = lift.rule, time = Double(r.last - r.first + 1) * dt
        guard r.travel >= rule.up, r.travel <= 1.4, time >= 0.15, time <= 8 else { return }
        if rule.down {
            // All the way down since the last time up.
            var down = 0.0, q = runs.count - 2, before: Run?
            while q >= 0, !runs[q].up { down += runs[q].travel; if before == nil { before = runs[q] }; q -= 1 }
            guard let start = before, down >= rule.dip, r.travel / down >= rule.low, r.travel / down <= rule.high, Double(r.first - start.last) * dt <= 4 else { return }
        }
        // A bar keeps the forearm where it is. Reaching for the bar, or a drink, turns it.
        guard g[r.first].angle(to: g[r.last]) <= 40, rot[r.first...r.last].reduce(0, +) / Double(r.last - r.first + 1) <= 1.3 else { return }
        if !rule.down { expected = r.travel }
        // From the last near-stop at the bottom to the first near-stop at the top, then out to where it truly stops.
        let w = r.speed, size = rule.down && expected > 0 ? expected : r.travel
        var from = 0, to = w.count - 1, sum = 0.0
        for q in w.indices {
            sum += w[q] * dt
            if w[q] < 0.2 * r.peak, sum <= 0.12 * size { from = q }
            if sum >= 0.85 * min(size, r.travel), w[q] < 0.2 * r.peak { to = q; break }
        }
        for _ in 0..<12 {
            if from > 0, w[from - 1] > Self.slow { from -= 1 }
            if to + 1 < w.count, w[to + 1] > Self.slow { to += 1 }
        }
        guard to > from else { return }
        let part = w[from...to], total = part.reduce(0, +)
        let rep = FighterRep(meanMps: total / Double(part.count), peakMps: r.peak, travelM: total * dt, endS: Double(r.first + to) * dt)
        guard rep.valid else { return }
        if let n = r.rep { reps[n] = rep } else { r.rep = reps.count; reps.append(rep) }
    }
}
/// Which way is down, as the Watch sees it. Used only to tell a lift from a reach.
struct MotionTilt {
    let x: Double, y: Double, z: Double
    var finite: Bool { x.isFinite && y.isFinite && z.isFinite }
    func angle(to o: MotionTilt) -> Double {
        let n = ((x * x + y * y + z * z) * (o.x * o.x + o.y * o.y + o.z * o.z)).squareRoot()
        guard n > 0 else { return 180 }
        return acos(min(1, max(-1, (x * o.x + y * o.y + z * o.z) / n))) * 180 / .pi
    }
}
/// The phone's exact, one-set request. Kept separate from exercise progression and HealthKit.
struct FighterBarLink: Codable, Equatable {
    let id: UUID
    let workoutId: String
    let exerciseId: String
    let setIndex: Int
    let loadKg: Double
    let lift: FighterLift
    let requestedAt: Double
    var valid: Bool {
        !workoutId.isEmpty && workoutId.count <= 300 && !exerciseId.isEmpty && exerciseId.count <= 200 &&
        (0...100).contains(setIndex) && loadKg.isFinite && loadKg >= 0 && loadKg <= 1000 && requestedAt.isFinite && requestedAt > 0
    }
    var dictionary: [String: Any] {
        ["id":id.uuidString,"workoutId":workoutId,"exerciseId":exerciseId,"setIndex":setIndex,"loadKg":loadKg,
         "lift":lift.rawValue,"requestedAt":requestedAt]
    }
}
/// One finished set, as the Watch counted it.
struct FighterBarSet: Codable, Equatable {
    var id: UUID
    var lift: FighterLift
    var startedAt: Double
    var endedAt: Double
    var reps: [FighterRep]
    var lost: Int
    var link: FighterBarLink? = nil
    var complete: Bool? = nil // nil is a legacy finished set
    var edited: Bool? = nil
    var motionEvidence:FighterMotionEvidence? = nil
    var filteredCandidates:[FighterExperimentalCandidate]? = nil // Separate replay only; never a linked speed result.
    static let maxReps = 40
    var valid: Bool {
        startedAt.isFinite && endedAt.isFinite && endedAt > startedAt && endedAt - startedAt <= 600_000 && reps.count <= Self.maxReps && reps.allSatisfy(\.valid) && lost >= 0 && lost < 1000 &&
        (motionEvidence?.valid ?? true) && (filteredCandidates.map{link==nil && motionEvidence?.sourceComplete != false && $0.count<=Self.maxReps && $0.allSatisfy(\.valid)} ?? true) &&
        (link.map { $0.valid && $0.lift == lift && startedAt >= $0.requestedAt - 2_000 && startedAt <= $0.requestedAt + 120_000 } ?? true)
    }
    /// The programme's number for a set: the mean of its two fastest reps.
    var bestTwo: Double? {
        let s = reps.map(\.meanMps).sorted(by: >)
        guard let one = s.first else { return nil }
        return s.count > 1 ? (one + s[1]) / 2 : one
    }
    var firstTwo: Double? {
        guard complete == true, edited != true, lost == 0, motionEvidence?.sourceComplete != false, (motionEvidence?.sourceGapCount ?? 0)==0, reps.count >= 2, reps.allSatisfy({$0.valid && $0.meanMps >= 0.25}),
              startedAt.isFinite, endedAt.isFinite, startedAt>=0, endedAt>startedAt,
              reps.allSatisfy({$0.endS>0 && $0.endS<=(endedAt-startedAt)/1000+2}),
              zip(reps,reps.dropFirst()).allSatisfy({ $0.0.endS < $0.1.endS }) else { return nil }
        return (reps[0].meanMps + reps[1].meanMps) / 2
    }
    var dictionary: [String: Any] {
        var result: [String: Any] = ["id": id.uuidString, "lift": lift.rawValue, "startedAt": startedAt, "endedAt": endedAt, "lost": lost, "verified": false, "type": "wrist-bar-speed",
         "reps": reps.map(\.dictionary)]
        if let link { result["link"]=link.dictionary }
        if let complete { result["complete"]=complete }
        if let edited { result["edited"]=edited }
        if let motionEvidence {result["motionEvidence"]=motionEvidence.dictionary}
        if let filteredCandidates {result["filteredCandidates"]=filteredCandidates.map(\.dictionary)}
        return result
    }
}
/// Explicit beta test only. This records pre-resample projected callback values,
/// not an independent measurement of bar position. A bounded trace can be
/// incomplete and must never be filled or used to change load.
struct FighterBarSourceTrace: Codable, Equatable {
    var version=1
    static let maxSamples=25_000,rowBytes=24
    let sampleCount:Int
    let invalidCount:Int
    let truncated:Bool
    let data:Data
    var valid:Bool {version==1 && (0...Self.maxSamples).contains(sampleCount) && (0...1000).contains(invalidCount) && data.count==sampleCount*Self.rowBytes}
}

/// The raw wrist readings of one set, so the sums can be put right later without lifting it again.
struct FighterBarRaw: Codable {
    var version = 1
    var set: FighterBarSet
    var rate = FighterRepCounter.rate
    /// Five whole numbers a reading, as Int16: upward acceleration in cm/s², turning in 0.01 rad/s, and which way is down in 0.001.
    var data: Data
    var sourceTrace:FighterBarSourceTrace? = nil
    var valid:Bool {version==1 && set.valid && rate==FighterRepCounter.rate && data.count<=600_000 && data.count%10==0 && (sourceTrace?.valid ?? true)}
    init(set: FighterBarSet, counter: FighterRepCounter) {
        self.set = set
        self.sourceTrace=counter.sourceTrace
        func small(_ x: Double) -> Int16 { Int16(max(-32_000, min(32_000, x.rounded()))) }
        var bytes = Data(capacity: counter.a.count * 10)
        for i in counter.a.indices {
            for n in [small(counter.a[i] * 100), small(counter.rot[i] * 100), small(counter.g[i].x * 1000), small(counter.g[i].y * 1000), small(counter.g[i].z * 1000)] {
                withUnsafeBytes(of: n.littleEndian) { bytes.append(contentsOf: $0) }
            }
        }
        data = bytes
    }
}

/// Candidate segmentation and independently re-integrated phase estimate.
/// Both remain experimental and cannot fill the linked workout benchmark.
struct FighterExperimentalCandidate: Codable, Equatable {
    var filtered:FighterRep
    var refined:FighterRep?
    var valid:Bool{filtered.valid && (refined?.valid ?? true)}
    var dictionary:[String:Any]{var d:[String:Any]=["filtered":filtered.dictionary];if let refined {d["refined"]=refined.dictionary};return d}
}

/// Experimental full-set replay. Separate from the existing first-two reading:
/// filtered velocities are only wrist-motion estimates; never prescribe loads.
/// 100 Hz, fourth-order 0.08–3 Hz Butterworth bandpass, zero phase. The
/// integrated acceleration has slow drift and high-frequency impact removed.
enum FighterFilteredMotion {
    private struct Section { let b0:Double,b1:Double,b2:Double,a1:Double,a2:Double,z0:Double,z1:Double }
    private static let sections=[
        Section(b0:0.0074327715824321766,b1:0.014865543164864353,b2:0.0074327715824321766,a1:-1.7470505413794555,a2:0.77695741896996773,z0:0.98668927408243023,z1:-0.76495772715848365),
        Section(b0:1,b1:-2,b2:1,a1:-1.9929113234994167,a2:0.99293783214886144,z0:-0.99412204566880769,z1:0.99412204566877982)]
    private static func pass(_ input:[Double])->[Double] {
        guard let first=input.first else{return []}
        var state=sections.map{[$0.z0*first,$0.z1*first]}
        return input.map { sample in
            var x=sample
            for (i,s) in sections.enumerated(){let y=s.b0*x+state[i][0];state[i][0]=s.b1*x-s.a1*y+state[i][1];state[i][1]=s.b2*x-s.a2*y;x=y}
            return x
        }
    }
    static func velocity(_ acceleration:[Double])->[Double] {
        let pad=15;guard acceleration.count>pad+1,acceleration.allSatisfy(\.isFinite) else{return []}
        var v=[0.0];for i in 1..<acceleration.count{v.append(v.last!+(acceleration[i-1]+acceleration[i])*0.005)}
        let left=(1...pad).reversed().map{2*v[0]-v[$0]},right=(1...pad).map{2*v.last!-v[v.count-1-$0]}
        let forward=pass(left+v+right),back=Array(pass(Array(forward.reversed())).reversed())
        return Array(back[pad..<(back.count-pad)])
    }
    private struct Lobe {let up:Bool,start:Int,end:Int,travel:Double,peak:Double,duration:Double}
    private struct Cycle {let start:Int,end:Int,candidate:FighterExperimentalCandidate}
    static func candidates(acceleration:[Double], rotation:[Double], gravity:[MotionTilt], lift:FighterLift)->[FighterExperimentalCandidate] {
        guard [FighterLift.bench,.squat,.trapBar].contains(lift), acceleration.count==rotation.count,rotation.count==gravity.count,rotation.allSatisfy(\.isFinite),gravity.allSatisfy(\.finite),acceleration.count<=60_000 else{return []}
        let v=velocity(acceleration);guard !v.isEmpty else{return []};var runs=[Lobe](),i=0
        func sign(_ x:Double)->Int{x>0 ? 1:x<0 ? -1:0}
        while i<v.count {
            let s=sign(v[i]);var j=i+1;while j<v.count,sign(v[j])==s{j+=1}
            let seg=v[i..<j],travel=abs(seg.reduce(0,+))*0.01,peak=seg.map{abs($0)}.max() ?? 0,duration=Double(j-i)*0.01
            if s != 0,travel>=0.045,peak>=0.1,duration>=0.12,duration<=8{runs.append(.init(up:s>0,start:i,end:j,travel:travel,peak:peak,duration:duration))};i=j
        }
        var cycles=[Cycle]();let minimum=lift == .bench ? 0.12:0.22
        for (idx,up) in runs.enumerated() where up.up {
            // Press and squat descend then ascend. Deadlift ascends then returns to floor.
            let downIdx=lift == .trapBar ? idx+1:idx-1
            guard runs.indices.contains(downIdx) else{continue};let down=runs[downIdx];guard !down.up else{continue}
            let gap=lift == .trapBar ? down.start-up.end:up.start-down.end
            let rotationUp=rotation[up.start..<up.end].reduce(0,+)/Double(up.end-up.start),rotationDown=rotation[down.start..<down.end].reduce(0,+)/Double(down.end-down.start)
            let angle=gravity[up.start].angle(to:gravity[up.end-1])
            guard up.travel>=minimum,up.travel<=1.4,up.duration>=0.15,up.duration<=5,down.travel>=minimum*0.75, (0.4...2.5).contains(up.travel/down.travel),gap>=0,gap<=150,up.peak>=0.18,down.peak>=0.12,rotationUp<=1.6,rotationDown<=1.6,angle<=50 else{continue}
            let rep=FighterRep(meanMps:up.travel/up.duration,peakMps:up.peak,travelM:up.travel,endS:Double(up.end-1)*0.01)
            guard rep.valid else{continue}
            // Filter establishes the phase; integrate the original samples within it,
            // with zero velocity endpoints. Allow no doubtful numeric estimate.
            var local=[0.0]
            if up.end-up.start>1 {for q in (up.start+1)..<up.end {local.append(local.last!+(acceleration[q-1]+acceleration[q])*0.005)}}
            let endDrift=local.last!,den=Double(max(1,local.count-1));local=local.enumerated().map{idx,val in val-endDrift*Double(idx)/den}
            let positive=local.filter{$0>0.04},positiveTravel=positive.reduce(0,+)*0.01,negativeTravel=abs(local.filter{$0 < -0.04}.reduce(0,+))*0.01
            var refined:FighterRep?=nil
            if positive.count>=15,positiveTravel>=minimum*0.75,positiveTravel<=1.4,negativeTravel<=0.2*positiveTravel,let peak=positive.max() {
                let estimate=FighterRep(meanMps:positiveTravel/(Double(positive.count)*0.01),peakMps:peak,travelM:positiveTravel,endS:rep.endS)
                if estimate.valid {refined=estimate}
            }
            cycles.append(.init(start:min(up.start,down.start),end:max(up.end,down.end),candidate:.init(filtered:rep,refined:refined)))
        }
        // Report only repeatable sequences, not isolated motions. Multiple groups
        // are retained (a pause between series is allowed). Never fill missing reps.
        var groups=[[Cycle]]()
        for c in cycles {
            if let last=groups.last?.last,(-20...350).contains(c.start-last.end),(0.4...2.5).contains(c.candidate.filtered.travelM/last.candidate.filtered.travelM){groups[groups.count-1].append(c)}else{groups.append([c])}
        }
        return Array(groups.filter{$0.count>=2}.flatMap{$0.map(\.candidate)}.prefix(FighterBarSet.maxReps))
    }
}

/// A separate sensor status, not a repetition or velocity measurement.
struct FighterMotionEvidence: Codable, Equatable {
    var sampleCount:Int
    var movingSamples:Int
    var peakAcceleration:Double
    // Optional to preserve older diagnostic packets. "Complete" is capture
    // integrity only; it does not certify a rep, velocity, or bar position.
    var sourceComplete:Bool? = nil
    var sourceGapCount:Int? = nil
    var anchorLossCount:Int? = nil
    var valid:Bool{(0...60_000).contains(sampleCount) && (0...sampleCount).contains(movingSamples) && peakAcceleration.isFinite && peakAcceleration>=0 && peakAcceleration<=200 && [sourceGapCount,anchorLossCount].allSatisfy{$0.map{(0...1000).contains($0)} ?? true} && (sourceComplete != true || sourceGapCount == 0)}
    var dictionary:[String:Any]{
        var result:[String:Any]=["sampleCount":sampleCount,"movingSamples":movingSamples,"peakAcceleration":peakAcceleration]
        if let sourceComplete {result["sourceComplete"]=sourceComplete}
        if let sourceGapCount {result["sourceGapCount"]=sourceGapCount}
        if let anchorLossCount {result["anchorLossCount"]=anchorLossCount}
        return result
    }
}
