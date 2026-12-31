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

    init(lift: FighterLift) { self.lift = lift }
    var seconds: Double { Double(a.count) * dt }

    /// Readings arrive with their own clock. Put them on an even grid so a late one does not bend the sum.
    func feed(t: Double, acceleration: Double, rotation: Double, gravity: MotionTilt) {
        guard t.isFinite, acceleration.isFinite, rotation.isFinite, gravity.finite else { return }
        guard let old = lastFeed else { lastFeed = (t, acceleration, rotation, gravity); nextT = t; push(acceleration, rotation, gravity); nextT += dt; return }
        guard t > old.t else { return }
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
            lost += 1; ready = false; anchor = i; v = 0; runs = []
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
    static let maxReps = 40
    var valid: Bool {
        startedAt.isFinite && endedAt.isFinite && endedAt > startedAt && endedAt - startedAt <= 600_000 && reps.count <= Self.maxReps && reps.allSatisfy(\.valid) && lost >= 0 && lost < 1000 &&
        (link.map { $0.valid && $0.lift == lift && startedAt >= $0.requestedAt - 2_000 && startedAt <= $0.requestedAt + 120_000 } ?? true)
    }
    /// The programme's number for a set: the mean of its two fastest reps.
    var bestTwo: Double? {
        let s = reps.map(\.meanMps).sorted(by: >)
        guard let one = s.first else { return nil }
        return s.count > 1 ? (one + s[1]) / 2 : one
    }
    var firstTwo: Double? {
        guard complete == true, edited != true, lost == 0, reps.count >= 2, reps.allSatisfy({$0.valid && $0.meanMps >= 0.25}),
              zip(reps,reps.dropFirst()).allSatisfy({ $0.0.endS < $0.1.endS }) else { return nil }
        return (reps[0].meanMps + reps[1].meanMps) / 2
    }
    var dictionary: [String: Any] {
        var result: [String: Any] = ["id": id.uuidString, "lift": lift.rawValue, "startedAt": startedAt, "endedAt": endedAt, "lost": lost, "verified": false, "type": "wrist-bar-speed",
         "reps": reps.map(\.dictionary)]
        if let link { result["link"]=link.dictionary }
        if let complete { result["complete"]=complete }
        if let edited { result["edited"]=edited }
        return result
    }
}
/// The raw wrist readings of one set, so the sums can be put right later without lifting it again.
struct FighterBarRaw: Codable {
    var version = 1
    var set: FighterBarSet
    var rate = FighterRepCounter.rate
    /// Five whole numbers a reading, as Int16: upward acceleration in cm/s², turning in 0.01 rad/s, and which way is down in 0.001.
    var data: Data
    init(set: FighterBarSet, counter: FighterRepCounter) {
        self.set = set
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
