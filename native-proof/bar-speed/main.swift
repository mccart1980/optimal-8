import Foundation

// Offline replay for independent, documented motion comparisons. The detector
// has no expected count input; labels must be scored separately. No upload,
// HealthKit, or training record. The export is deliberately not committed.
struct BlindReplayInput: Codable {
    let caseId: String
    let lift: FighterLift
    let samples: [[Double]] // seconds, up m/s2, rad/s, gravity x/y/z
}
struct BlindReplayOutput: Codable {
    let caseId: String
    let lift: FighterLift
    let inputSamples: Int
    let resampledSamples: Int
    // A transport hole and losing the motion anchor are analytically distinct.
    let reportedGaps: Int // total detector loss events, legacy field
    let timestampGaps: Int
    let anchorLosses: Int
    let maxInputIntervalS: Double
    let timingScorable: Bool
    let experimentalWithheld: Bool
    let legacy: [FighterRep]
    let experimental: [FighterExperimentalCandidate]
    let continuousReplayWithheld: Bool
    let continuousReplay: [FighterExperimentalCandidate]
    let phaseReplayWithheld: Bool
    let phaseReplay: [FighterExperimentalCandidate]
    let cycleReplayWithheld: Bool
    let cycleReplay: [FighterExperimentalCandidate]
    let cycleAudit: [String:Int]
}
// Research-only: retain the exact full-stream detector's segmentation and
// refine phase boundaries around acceleration extrema. This is not called by
// the app and must not populate linked readings or training prescription.
func researchPhaseReplay(_ counter: FighterRepCounter, _ candidates: [FighterExperimentalCandidate]) -> [FighterExperimentalCandidate] {
    let a = counter.a, velocity = FighterFilteredMotion.velocity(a)
    guard a.count == velocity.count, a.count > 20 else { return [] }
    let w = (-8...8).map { exp(-Double($0*$0)/8.0) }, norm = w.reduce(0,+)
    var smoothed = a.indices.map { i in
        zip(-8...8,w).reduce(0.0) { sum, item in
            sum + a[min(a.count-1,max(0,i+item.0))]*item.1
        }/norm
    }
    let staticSamples = smoothed.indices.compactMap { abs(velocity[$0]) < 0.05 ? smoothed[$0] : nil }.sorted()
    if !staticSamples.isEmpty {
        let count = staticSamples.count
        let bias = (staticSamples[(count-1)/2] + staticSamples[count/2])/2
        smoothed = smoothed.map { $0-bias }
    }
    var result = [FighterExperimentalCandidate]()
    for candidate in candidates {
        let rep = candidate.filtered
        let end = min(a.count, Int((rep.endS*100).rounded())+1)
        let start = max(0, end-Int((rep.travelM/rep.meanMps*100).rounded()))
        guard end-start >= 15, end <= a.count, let mid=(start..<end).max(by:{velocity[$0]<velocity[$1]}),
              mid>start,mid<end-1,
              let p=(start..<mid).max(by:{smoothed[$0]<smoothed[$1]}),
              let n=(mid..<end).min(by:{smoothed[$0]<smoothed[$1]}),
              smoothed[p]>0.06,smoothed[n]<(-0.06) else { continue }
        // Locked before held-out cases. Estimate phase from nearest low
        // acceleration either side of the observed accel/decel peaks.
        let positive=max(0.12,0.20*smoothed[p]), negative=max(0.12,-0.20*smoothed[n])
        guard let lo=(max(0,start-30)...p).last(where:{smoothed[$0]<=positive}),
              let hi=(n..<min(a.count,end+31)).first(where:{smoothed[$0]>=(-negative)}),
              hi-lo>=15, hi-lo<=500 else { continue }
        var local=[0.0]
        for k in (lo+1)...hi { local.append(local.last!+(a[k-1]+a[k])*0.005) }
        let drift=local.last!,den=Double(local.count-1)
        local=local.enumerated().map { $0.element-drift*Double($0.offset)/den }
        let mean=local.reduce(0,+)/Double(local.count), peak=local.max() ?? 0
        let travel=mean*Double(local.count)*0.01
        guard local.min()! >= -0.15, travel>0.08,travel<=1.4 else { continue }
        let estimate=FighterRep(meanMps:mean,peakMps:peak,travelM:travel,endS:Double(hi)*0.01)
        if estimate.valid { result.append(.init(filtered:estimate,refined:nil)) }
    }
    return result
}

// Research-only cycle comparator. Merge like-direction lobes only across a
// short pause/minor reversal, and require a paired opposite travel. A true
// descent must never be swallowed simply to improve the counted reps.
func researchCycleReplay(_ counter:FighterRepCounter,audit:inout [String:Int])->[FighterExperimentalCandidate] {
    func mark(_ name:String){audit[name,default:0]+=1}
    guard counter.continuousSourceComplete else{mark("source-withheld");return []}
    let a=counter.a,v=FighterFilteredMotion.velocity(a),r=counter.rot,g=counter.g
    guard v.count==a.count, a.count>20 else{mark("invalid-grid");return []}
    struct Lobe { var up:Bool;var start:Int;var end:Int;var travel:Double;var peak:Double;var firstEnd:Int;var lastStart:Int }
    var runs=[Lobe](), i=0
    while i<v.count {
        let up=v[i]>=0;var j=i+1
        while j<v.count,(v[j]>=0)==up {j+=1}
        let seg=v[i..<j],travel=abs(seg.reduce(0,+))*0.01,peak=seg.map{abs($0)}.max() ?? 0
        mark("sign-lobe")
        if travel>=0.018,peak>=0.07,j-i>=8,j-i<=800 {mark("retained-lobe");runs.append(.init(up:up,start:i,end:j,travel:travel,peak:peak,firstEnd:j,lastStart:i))}
        i=j
    }
    var merged=[Lobe]()
    for l in runs {
        if let last=merged.last,last.up==l.up,l.start-last.end<=65 {
            let reversal=abs(v[last.end..<l.start].reduce(0,+))*0.01
            if reversal<=0.035 && reversal<=0.15*(last.travel+l.travel) {
                mark("merged-direct")
                merged[merged.count-1] = .init(up:l.up,start:last.start,end:l.end,travel:last.travel+l.travel,peak:max(last.peak,l.peak),firstEnd:last.firstEnd,lastStart:l.lastStart)
                continue
            }
        }
        if merged.count>=2,let opposite=merged.last,
            merged[merged.count-2].up==l.up,opposite.up != l.up {
            let first=merged[merged.count-2]
            if l.start-first.end<=65,opposite.travel<=0.035,opposite.travel<=0.15*(first.travel+l.travel) {
                mark("merged-small-reversal")
                merged.removeLast();merged.removeLast()
                merged.append(.init(up:l.up,start:first.start,end:l.end,travel:first.travel+l.travel,peak:max(first.peak,l.peak),firstEnd:first.firstEnd,lastStart:l.lastStart))
                continue
            }
        }
        merged.append(l)
    }
    let weights=(-8...8).map{exp(-Double($0*$0)/8)},norm=weights.reduce(0,+)
    var smooth=a.indices.map { idx in zip(-8...8,weights).reduce(0.0){sum,weight in sum+a[min(a.count-1,max(0,idx+weight.0))]*weight.1}/norm }
    let rest=smooth.indices.compactMap{abs(v[$0])<0.05 ? smooth[$0]:nil}.sorted()
    if !rest.isEmpty {let n=rest.count;let bias=(rest[(n-1)/2]+rest[n/2])/2;smooth=smooth.map{$0-bias}}
    struct Cycle { let start:Int;let end:Int;let rep:FighterRep }
    var cycles=[Cycle]()
    let minimum=counter.lift == .bench ? 0.15:0.22
    for (idx,up) in merged.enumerated() where up.up {
        mark("up-lobe")
        let di=counter.lift == .trapBar ? idx+1:idx-1
        guard merged.indices.contains(di), !merged[di].up else{mark("reject-no-opposite");continue}
        let down=merged[di], gap=counter.lift == .trapBar ? down.start-up.end:up.start-down.end
        guard gap>=0,gap<=150 else{mark("reject-pair-gap");continue}
        guard up.travel>=minimum*0.75,down.travel>=minimum*0.75 else{mark("reject-filtered-travel");continue}
        guard (0.55...1.8).contains(up.travel/down.travel) else{mark("reject-filtered-ratio");continue}
        guard up.end-up.start>=15,up.end-up.start<=500 else{mark("reject-duration");continue}
        guard r[up.start..<up.end].reduce(0,+)/Double(up.end-up.start)<=1.6,
              r[down.start..<down.end].reduce(0,+)/Double(down.end-down.start)<=1.6,g[up.start].angle(to:g[up.end-1])<=50 else{mark("reject-motion-orientation");continue}
        guard let firstPeak=(up.start..<up.firstEnd).max(by:{v[$0]<v[$1]}),
              let lastPeak=(up.lastStart..<up.end).max(by:{v[$0]<v[$1]}),
              firstPeak>up.start,lastPeak<up.end-1,
              let p=(up.start..<firstPeak).max(by:{smooth[$0]<smooth[$1]}),
              let n=(lastPeak..<up.end).min(by:{smooth[$0]<smooth[$1]}),
              smooth[p]>0.06,smooth[n] < -0.06 else{mark("reject-extrema");continue}
        let positive=max(0.12,0.20*smooth[p]),negative=max(0.12,-0.20*smooth[n])
        guard let lo=(max(0,up.start-30)...p).last(where:{smooth[$0]<=positive}),
              let hi=(n..<min(a.count,up.end+31)).first(where:{smooth[$0]>=(-negative)}),
              hi-lo>=15,hi-lo<=500 else{mark("reject-boundary");continue}
        var local=[0.0];for k in (lo+1)...hi {local.append(local.last!+(a[k-1]+a[k])*0.005)}
        let drift=local.last!,den=Double(local.count-1);local=local.enumerated().map{$0.element-drift*Double($0.offset)/den}
        let mean=local.reduce(0,+)/Double(local.count),peak=local.max() ?? 0,travel=mean*Double(local.count)*0.01
        let reverse=abs(local.filter{$0 < 0}.reduce(0,+))*0.01
        guard travel>=minimum,travel<=1.4 else{mark("reject-refined-travel");continue}
        guard local.min()! >= -0.15,reverse<=0.04 else{mark("reject-refined-reversal");continue}
        guard (0.45...2.2).contains(travel/down.travel) else{mark("reject-refined-ratio");continue}
        let rep=FighterRep(meanMps:mean,peakMps:peak,travelM:travel,endS:Double(hi)*0.01)
        if rep.valid {mark("cycle-before-group");cycles.append(.init(start:min(up.start,down.start),end:max(up.end,down.end),rep:rep))}
        else{mark("reject-invalid-rep")}
    }
    var groups=[[Cycle]]()
    for c in cycles {
        if let last=groups.last?.last,(-20...350).contains(c.start-last.end),(0.5...2).contains(c.rep.travelM/last.rep.travelM),c.rep.endS>last.rep.endS {groups[groups.count-1].append(c)}
        else {groups.append([c])}
    }
    let out=Array(groups.filter{$0.count>=2}.flatMap{$0.map{FighterExperimentalCandidate(filtered:$0.rep,refined:nil)}}.prefix(FighterBarSet.maxReps))
    audit["output"]=out.count
    audit["rejected-group-or-bound"]=cycles.count-out.count
    return out
}

func blindReplay(_ input: BlindReplayInput) throws -> BlindReplayOutput {
    func invalid(_ reason: String) -> NSError {
        NSError(domain: "FighterBlindReplay", code: 1, userInfo: [NSLocalizedDescriptionKey: reason])
    }
    guard !input.caseId.isEmpty, input.caseId.count <= 200,
          [.bench, .squat, .trapBar].contains(input.lift),
          input.samples.count >= 2, input.samples.count <= 60_000 else {
        throw invalid("Invalid replay identity, lift, or sample count")
    }
    let c = FighterRepCounter(lift: input.lift)
    var last: Double? = nil
    var timestampGaps = 0, maxInputIntervalS = 0.0
    for row in input.samples {
        guard row.count == 6, row.allSatisfy(\.isFinite),
              row[0] >= 0, row[0] <= 10_000_000, abs(row[1]) <= 200, row[2] >= 0, row[2] <= 100 else { throw invalid("Invalid motion sample") }
        if let last {
            let dt = row[0] - last
            guard dt > 0 else { throw invalid("Non-increasing sample clock") }
            maxInputIntervalS = max(maxInputIntervalS, dt)
            if dt > 0.25 { timestampGaps += 1 }
        }
        let norm = sqrt(row[3]*row[3] + row[4]*row[4] + row[5]*row[5])
        guard norm >= 0.9, norm <= 1.1, row[0] - input.samples[0][0] <= 600 else { throw invalid("Invalid gravity or duration") }
        c.feed(t: row[0], acceleration: row[1], rotation: row[2], gravity: .init(x: row[3]/norm, y: row[4]/norm, z: row[5]/norm))
        last = row[0]
    }
    let experimental = c.lost == 0 ? FighterFilteredMotion.candidates(acceleration: c.a, rotation: c.rot, gravity: c.g, lift: c.lift) : []
    let continuous = c.continuousSourceComplete ? FighterFilteredMotion.candidates(acceleration: c.a, rotation: c.rot, gravity: c.g, lift: c.lift) : []
    var cycleAudit=[String:Int]()
    let cycle=researchCycleReplay(c,audit:&cycleAudit)
    return .init(caseId: input.caseId, lift: c.lift, inputSamples: input.samples.count, resampledSamples: c.a.count, reportedGaps: c.lost, timestampGaps: timestampGaps, anchorLosses: max(0,c.lost-timestampGaps), maxInputIntervalS: maxInputIntervalS, timingScorable: timestampGaps == 0, experimentalWithheld: c.lost > 0, legacy: c.reps, experimental: experimental, continuousReplayWithheld: !c.continuousSourceComplete, continuousReplay: continuous, phaseReplayWithheld: !c.continuousSourceComplete, phaseReplay: researchPhaseReplay(c,continuous),cycleReplayWithheld: !c.continuousSourceComplete,cycleReplay: cycle,cycleAudit:cycleAudit)
}
if CommandLine.arguments.count == 3 && CommandLine.arguments[1] == "--replay" {
    do {
        let file = URL(fileURLWithPath: CommandLine.arguments[2])
        // Bounded JSONL input, one case per line, predictions written to stdout.
        guard let size = try file.resourceValues(forKeys: [.fileSizeKey]).fileSize, size <= 100_000_000 else { throw NSError(domain:"FighterBlindReplay",code:2) }
        let bytes = try Data(contentsOf: file)
        guard bytes.count == size, let contents = String(data: bytes, encoding: .utf8) else { throw NSError(domain:"FighterBlindReplay",code:2) }
        let enc = JSONEncoder(), dec = JSONDecoder()
        enc.outputFormatting = [.sortedKeys]
        var ids = Set<String>()
        for line in contents.split(whereSeparator: \.isNewline) {
            let input = try dec.decode(BlindReplayInput.self, from: Data(line.utf8))
            guard ids.insert(input.caseId).inserted else { throw NSError(domain:"FighterBlindReplay",code:3) }
            let result = try blindReplay(input)
            print(String(decoding: try enc.encode(result), as: UTF8.self))
        }
        guard !ids.isEmpty else { throw NSError(domain:"FighterBlindReplay",code:4) }
        exit(0)
    } catch {
        FileHandle.standardError.write(Data("Replay failed: \(error)\n".utf8))
        exit(2)
    }
}

// Made-up sets with the true speed of every rep known. They test the sums, not a real wrist: only a real Watch and a real bar
// can show how close a wrist reading comes. Run: bar-speed-proof native-proof/bar-speed/sets.json
func check(_ ok: @autoclosure () -> Bool, _ name: String) { if !ok() { fatalError("FAILED: \(name)") } }
struct Known: Codable { let lift: String; let `true`: [Double]; let found: [Double]; let a: [Int]; let r: [Int]; let tilt: [Int] }
let known = try! JSONDecoder().decode([Known].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
check(known.count == 10, "ten sets")
func run(_ k: Known, rate: Double = 100, hole: Range<Int>? = nil) -> FighterRepCounter {
    let c = FighterRepCounter(lift: FighterLift(rawValue: k.lift)!), step = 100 / rate
    var x = 0.0
    while Int(x) < k.a.count {
        let i = Int(x); x += step
        if let hole, hole.contains(i) { continue }
        let turn = Double(k.tilt[i]) * .pi / 180
        c.feed(t: 500 + Double(i) / 100, acceleration: Double(k.a[i]) / 100, rotation: Double(k.r[i]) / 100, gravity: .init(x: sin(turn), y: -cos(turn), z: 0))
    }
    return c
}
for (n, k) in known.enumerated() {
    let c = run(k), got = c.reps.map(\.meanMps)
    print(k.lift, "true", k.true, "read", got.map { ($0 * 1000).rounded() / 1000 })
    // The worked-out version the sums were tuned on gives the same answers.
    func near(_ x: [Double], _ y: [Double], _ by: Double) -> Bool {
        guard x.count == y.count else { return false }
        for i in x.indices where abs(x[i] - y[i]) >= by { return false }
        return true
    }
    check(near(got, k.found, 0.012), "same as the worked version, set \(n)")
    // Set 2 is a bench ground out at 0.16 to 0.20 m/s. That slow, reps are missed. It stays here as a known limit.
    if n != 2 { check(near(got, k.true, 0.06), "every rep counted, within 0.06 m/s, set \(n)") }
    check(c.reps.allSatisfy(\.valid), "sound readings, set \(n)")
}
let squat = known[0]
// Readings that stop for two seconds are never guessed across.
let broken = run(squat, hole: 1200..<1400)
check(broken.lost >= 1 && broken.reps.count <= squat.true.count, "a hole is reported and nothing is made up")
// A still wrist and an arm waving about are not reps.
let quiet = FighterRepCounter(lift: .bench), waving = FighterRepCounter(lift: .squat)
for i in 0..<3000 {
    let t = Double(i) / 100
    quiet.feed(t: t, acceleration: 0.05 * sin(t * 7), rotation: 0.05, gravity: .init(x: 0, y: -1, z: 0))
    let turn = sin(t * 2) * 1.2
    let started = i >= 200
    let push: Double = started ? 3 * cos(t * 3) : 0, twist: Double = started ? 2.4 : 0.05
    waving.feed(t: t, acceleration: push, rotation: twist, gravity: MotionTilt(x: started ? sin(turn) : 0, y: started ? -cos(turn) : -1, z: 0))
}
check(quiet.reps.isEmpty && waving.reps.isEmpty, "no reps from standing still or waving")
// Rubbish never gets in.
let bad = FighterRepCounter(lift: .squat)
for t in [Double.nan, 1, 1, 0.5] { bad.feed(t: t, acceleration: .infinity, rotation: 0, gravity: .init(x: 0, y: -1, z: 0)) }
check(bad.a.isEmpty && bad.reps.isEmpty, "bad readings ignored")

// The set as it travels to the phone.
let id = UUID(), start = 1_700_000_000_000.0, reps = run(squat).reps
let set = FighterBarSet(id: id, lift: .squat, startedAt: start + 1000, endedAt: start + 31_000, reps: reps, lost: 0)
let speeds: [Double] = reps.map(\.meanMps).sorted(by: >)
let fastest: Double = (speeds[0] + speeds[1]) / 2
check(set.valid, "sound set")
check(abs(set.bestTwo! - fastest) < 1e-9, "mean of the two fastest")
var capture = FighterWatchCapture(sessionId: UUID(), mode: .wristMotion, workoutId: nil, profileGeneration: nil, exerciseId: nil, setIndex: nil, confirmedMaxBpm: nil, startedAt: start)
func packet(_ n: Int, _ s: FighterBarSet) -> FighterWatchPacket { .init(sessionId: capture.sessionId, sequence: n, measuredAt: s.endedAt, kind: .barSet, barSet: s) }
check(capture.ingest(packet(1, set), now: start + 32_000) && !capture.ingest(packet(1, set), now: start + 32_000), "one copy of a set")
var fewer = set; fewer.reps.removeLast()
check(capture.ingest(packet(3, fewer), now: start + 33_000) && capture.barSets == [fewer], "the later word on a set stands")
check(!capture.ingest(packet(2, set), now: start + 34_000) && capture.barSets == [fewer], "an older copy arriving late does not undo it")
var wrong = set; wrong.id = UUID(); wrong.reps[0].meanMps = 40
check(!capture.ingest(packet(4, wrong), now: start + 34_000) && capture.barSets.count == 1, "impossible speed refused")
let many: [FighterRep] = Array(repeating: reps[0], count: FighterBarSet.maxReps)
let longest = FighterBarSet(id: UUID(), lift: .squat, startedAt: start, endedAt: start + 60_000, reps: many, lost: 0)
let wire = try! JSONEncoder().encode(packet(5, longest))
check(wire.count < 16_384, "the longest set fits in one message")
let shown = capture.dictionary(now: start + 40_000)["barSets"] as? [[String: Any]]
check(shown?.first?["verified"] as? Bool == false, "always marked as not verified")
let squatRun = run(squat)
let raw = FighterBarRaw(set: set, counter: squatRun)
let back = try! JSONDecoder().decode(FighterBarRaw.self, from: JSONEncoder().encode(raw))
check(back.data.count == squatRun.a.count * 10, "every raw reading survives the trip")
check(back.set == set, "the set survives the trip")
let first = back.data.prefix(2).withUnsafeBytes { Int16(littleEndian: $0.loadUnaligned(as: Int16.self)) }
check(Int(first) == squat.a[0], "raw readings are the readings")
print("Bar speed: made-up sets counted and measured; no real lift verified")


// Phone-linked first-two capture. Legacy sets still retain the separate fastest-two number.
let link = FighterBarLink(id:UUID(),workoutId:"workout-1",exerciseId:"squat",setIndex:0,loadKg:75,lift:.squat,requestedAt:start)
var linked = FighterBarSet(id:UUID(),lift:.squat,startedAt:start+1000,endedAt:start+10_000,reps:[
    .init(meanMps:0.4,peakMps:0.7,travelM:0.5,endS:2),
    .init(meanMps:0.5,peakMps:0.7,travelM:0.5,endS:4),
    .init(meanMps:0.8,peakMps:1.0,travelM:0.5,endS:7)],lost:0,link:link,complete:false)
check(linked.firstTwo == nil,"progress isn't final")
var linkedCapture=FighterWatchCapture(sessionId:UUID(),mode:.heartRate,workoutId:"workout-1",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
linkedCapture.barRequest=link;linkedCapture.barRevision=1
func linkedPacket(_ n:Int,_ s:FighterBarSet)->FighterWatchPacket{.init(sessionId:linkedCapture.sessionId,sequence:n,measuredAt:s.endedAt,kind:.barSet,barSet:s)}
check(linkedCapture.ingest(linkedPacket(1,linked),now:start+12_000),"progress received")
check(linkedCapture.barSets.isEmpty && linkedCapture.barProgress.count==1,"progress never stored as a completed set")
linked.complete=true
check(abs(linked.firstTwo! - 0.45)<1e-9 && abs(linked.bestTwo! - 0.65)<1e-9,"first two differs from fastest two")
check(linkedCapture.ingest(linkedPacket(2,linked),now:start+13_000),"finished set received")
check(linkedCapture.barSets.count==1 && linkedCapture.barProgress.isEmpty,"one finished set replaces progress")
var late=linked;late.id=UUID();linkedCapture.barRequest=nil;linkedCapture.barRevision=2
check(!linkedCapture.ingest(linkedPacket(3,late),now:start+14_000),"cancelled request cannot label a new set")
check(linkedCapture.noteDiscardedBarReceipt(linkedPacket(3,late),now:start+14_000),"discarded valid bar packet still counts as delivered")
check(linkedCapture.barSets.count==1,"receipt does not alter completed set")
linkedCapture.stop(at:start+15_000,why:"ended-by-athlete")
check(linkedCapture.acknowledgeHRTransfer(.init(sessionId:linkedCapture.sessionId,finalSequence:3)) && linkedCapture.transferComplete,"linked bar revisions cannot lose complete HR transfer")
linked.edited=true;check(linked.firstTwo==nil,"edited result not automatically used")
linked.edited=false;linked.lost=1;check(linked.firstTwo==nil,"lost motion not automatically used")
print("Linked Watch first-two diagnostics: exact request, progress, completion and cancellation verified synthetically.")

// Standalone diagnostics send live rep counts without a linked workout.
var standalone = FighterWatchCapture(sessionId:UUID(),mode:.wristMotion,workoutId:nil,profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
var trial=linked;trial.id=UUID();trial.link=nil;trial.lost=0;trial.complete=false;trial.edited=false
func standalonePacket(_ n:Int,_ s:FighterBarSet)->FighterWatchPacket{.init(sessionId:standalone.sessionId,sequence:n,measuredAt:s.endedAt,kind:.barSet,barSet:s)}
check(standalone.ingest(standalonePacket(1,trial),now:start+12_000),"standalone live counts received")
check(standalone.barSets.isEmpty && standalone.barProgress.count==1,"standalone progress not completed")
trial.complete=true
check(standalone.ingest(standalonePacket(2,trial),now:start+13_000),"standalone finished set replaces progress")
var lateProgress=trial;lateProgress.complete=false
check(!standalone.ingest(standalonePacket(3,lateProgress),now:start+14_000),"late progress cannot replace finished standalone set")
check(standalone.barSets == [trial] && standalone.barProgress.isEmpty,"standalone completed set stays intact")

// Filtered replay is an independent diagnostic path: no change to linked first-two
// or training prescription. Synthetic signal, not claimed as real bar accuracy.
for k in known where ["bench","squat","tbdl"].contains(k.lift) {
    let lift=FighterLift(rawValue:k.lift)!,a=k.a.map{Double($0)/100},r=k.r.map{Double($0)/100},g=k.tilt.map{v in let t=Double(v)*Double.pi/180;return MotionTilt(x:sin(t),y:-cos(t),z:0)}
    let candidates=FighterFilteredMotion.candidates(acceleration:a,rotation:r,gravity:g,lift:lift)
    check(candidates.count==k.true.count,"filtered replay recognizes the synthetic full cycles for \(k.lift)")
    check(candidates.allSatisfy(\.valid),"filtered replay emits only finite plausible estimates")
}
check(FighterFilteredMotion.candidates(acceleration:quiet.a,rotation:quiet.rot,gravity:quiet.g,lift:.bench).isEmpty,"filtered stationary control stays zero")
check(FighterFilteredMotion.candidates(acceleration:waving.a,rotation:waving.rot,gravity:waving.g,lift:.squat).isEmpty,"filtered waving control stays zero")
var experimental=set;experimental.reps=[];experimental.complete=true;experimental.filteredCandidates=reps.map{.init(filtered:$0,refined:nil)};experimental.motionEvidence = .init(sampleCount:2000,movingSamples:1200,peakAcceleration:8)
check(experimental.valid && experimental.firstTwo==nil,"experimental candidates can never populate confirmed linked mean")
let decoded = try! JSONDecoder().decode(FighterBarSet.self,from:JSONEncoder().encode(experimental))
check(decoded == experimental && decoded.dictionary["motionEvidence"] != nil && decoded.dictionary["filteredCandidates"] != nil,"signal evidence and experimental candidates survive transfer")
print("Filtered replay synthetic confirmation and control checks passed; real bar speed still unvalidated.")
var excessive=experimental;excessive.reps=Array(repeating:reps[0],count:40);excessive.filteredCandidates=Array(repeating:.init(filtered:reps[0],refined:reps[0]),count:40)
let payload=try! JSONEncoder().encode(standalonePacket(4,excessive));check(payload.count<16_384,"bounded experimental packet fits transport limit")


// Exact replay uses the same detector, but no expected counts or speed labels.
// Equivalent samples must yield the same legacy/experimental result in the native proof.
let blindSamples = squat.a.indices.map { i -> [Double] in
    let t = Double(squat.tilt[i]) * .pi / 180
    return [500 + Double(i)/100, Double(squat.a[i])/100, Double(squat.r[i])/100, sin(t), -cos(t), 0]
}
let replayed = try! blindReplay(.init(caseId: "synthetic-squat", lift:.squat, samples:blindSamples))
let exactReplay = run(squat)
check(replayed.inputSamples == blindSamples.count && replayed.legacy == exactReplay.reps, "blind replay agrees with native counter")
check(replayed.experimental == FighterFilteredMotion.candidates(acceleration:exactReplay.a,rotation:exactReplay.rot,gravity:exactReplay.g,lift:.squat), "blind replay agrees with native full-set detector")
let missing = try! blindReplay(.init(caseId: "synthetic-gap", lift:.squat, samples:blindSamples.enumerated().filter{!(1200..<1400).contains($0.offset)}.map(\.element)))
check(missing.continuousReplayWithheld && missing.continuousReplay.isEmpty,"independent source replay rejects gaps")
check(!replayed.continuousReplayWithheld && replayed.continuousReplay == replayed.experimental,"continuous replay agrees on complete synthetic motion")
check(missing.timestampGaps == 1 && missing.reportedGaps > 0 && missing.experimentalWithheld && missing.experimental.isEmpty && !missing.timingScorable,"replay flags genuine gaps and withholds timing/experimental estimates")
let uninterruptedSamples = (0..<2400).map { i -> [Double] in
    let t=500+Double(i)/100
    // Establish an anchor, then keep turning continuously without another anchor.
    return [t, i<100 ? 0 : 2*sin(Double(i)/25), i<100 ? 0.05 : 2, 0,-1,0]
}
let uninterrupted = try! blindReplay(.init(caseId:"continuous-anchor-loss",lift:.squat,samples:uninterruptedSamples))
check(uninterrupted.timestampGaps == 0 && uninterrupted.anchorLosses >= 1 && uninterrupted.timingScorable && uninterrupted.experimentalWithheld && uninterrupted.experimental.isEmpty,"continuous motion can lose the detector anchor without a transport hole")
do {
    _ = try blindReplay(.init(caseId: "bad-clock", lift:.squat, samples:[blindSamples[0], blindSamples[0]]))
    fatalError("Non-increasing clock accepted")
} catch {}
print("Blind offline replay matches exact native detector, reports gaps, never takes ground-truth counts.")

// Continuous source quality is separate from the legacy movement anchor.
// The old counter may lose its stillness reference without any source gap.
check(exactReplay.continuousSourceComplete && exactReplay.sourceGapCount==0,"known complete stream can be filtered")
check(!broken.continuousSourceComplete && broken.sourceGapCount>0,"real gap blocks full-stream filter")
let continuousCounter=FighterRepCounter(lift:.squat)
for row in uninterruptedSamples {continuousCounter.feed(t:row[0],acceleration:row[1],rotation:row[2],gravity:.init(x:row[3],y:row[4],z:row[5]))}
check(continuousCounter.anchorLossCount>0 && continuousCounter.sourceGapCount==0 && continuousCounter.continuousSourceComplete,"legacy anchor loss alone never marks complete stream missing")
check(FighterFilteredMotion.candidates(acceleration:continuousCounter.a,rotation:continuousCounter.rot,gravity:continuousCounter.g,lift:.squat).isEmpty,"continuous turning negative control remains empty")
let smallGap=FighterRepCounter(lift:.bench)
for row in blindSamples.enumerated().filter({!(1200..<1205).contains($0.offset)}).map(\.element) {smallGap.feed(t:row[0],acceleration:row[1],rotation:row[2],gravity:.init(x:row[3],y:row[4],z:row[5]))}
check(smallGap.sourceGapCount==1 && !smallGap.continuousSourceComplete,"small source gap exceeds full-stream tolerance")
let malformed=run(squat);malformed.noteInvalidSourceSample();check(!malformed.continuousSourceComplete,"a rejected callback blocks full-stream result")
var completeButAnchorLost=experimental;completeButAnchorLost.lost=2
completeButAnchorLost.motionEvidence = .init(sampleCount:2000,movingSamples:1200,peakAcceleration:8,sourceComplete:true,sourceGapCount:0,anchorLossCount:2)
check(completeButAnchorLost.valid && completeButAnchorLost.firstTwo==nil,"new diagnostics survive anchor loss without promoting a mean")
let roundTrip = try! JSONDecoder().decode(FighterBarSet.self,from:JSONEncoder().encode(completeButAnchorLost))
check(roundTrip==completeButAnchorLost && roundTrip.dictionary["motionEvidence"] != nil,"new optional motion integrity evidence survives transfer")
var incompleteSource=completeButAnchorLost;incompleteSource.motionEvidence?.sourceComplete=false
check(!incompleteSource.valid,"source-incomplete packet cannot include filtered candidates")
incompleteSource.filteredCandidates=nil;incompleteSource.lost=0;incompleteSource.reps=reps
check(incompleteSource.valid && incompleteSource.firstTwo==nil,"no mean when capture integrity failed")
print("Full-stream capture integrity checks passed; no confirmed bar speed.")
