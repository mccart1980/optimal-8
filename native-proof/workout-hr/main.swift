import Foundation

func check(_ b: @autoclosure () -> Bool, _ name: String) {
    if !b() { fatalError("FAILED: \(name)") }
}
func near(_ n: Any?, _ target: Double) -> Bool { (n as? Double).map { abs($0-target)<0.00001 } ?? false }

// Fixtures only: no sensor data, HealthKit, or actual workout record.
check(FighterWorkoutHeartRateProof.observedBpm([0, 80]) == 80, "8bit")
check(FighterWorkoutHeartRateProof.observedBpm([1, 190, 0]) == 190, "16bit")
check(FighterWorkoutHeartRateProof.observedBpm([0x16, 81, 0, 4]) == 81, "contact and RR")
// A strap that does not report skin contact sends that pair of bits as 01. Reserved bits are ignored. Both are ordinary readings.
for (bytes, bpm) in [([2, 80], 80), ([18, 81, 0, 4], 81), ([32, 82], 82), ([224, 83], 83), ([54, 84, 0, 4], 84)] as [([UInt8], Int)] {
    check(FighterWorkoutHeartRateProof.observedBpm(bytes) == bpm, "standard strap reading \(bytes)")
}
check(FighterWorkoutHeartRateProof.classify([52, 80, 0, 4]).rejection == .contactNotDetected, "reserved bit never hides lost contact")
for invalid in [[0], [4, 81], [16, 80], [16, 80, 0, 0], [0, 0], [0, 255], [0, 80, 1], [32, 80, 1], [32, 0]] as [[UInt8]] {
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

check(p.result(now:13001)?["trace"] != nil,"ended trace exists")
var q=FighterWorkoutHeartRateProof(sessionID:"linked",deviceID:"test",startMs:1000,durationMs:12000,workoutID:"planned",startedAtEpochMs:2000,confirmedMaxBpm:180,profileGeneration:"profile")
q.accept(device:"test",connection:"same",sequence:1,bytes:[0,165],now:2000)
q.accept(device:"test",connection:"same",sequence:2,bytes:[0,170],now:3000)
check(q.result(now:3000)==nil,"active cannot export")
let block=q.timerWindow(start:2900,end:3500,now:3000,wallNow:4000)
check(block?["sessionId"] as? String == "linked" && block?["workoutId"] as? String == "planned" && block?["profileGeneration"] as? String == "profile","timer window identifies exact linked native receipt and profile")
check((block?["trace"] as? [[String:Double]])?.count==1,"timer window excludes outside samples")
check((block?["trace"] as? [[String:Double]])?.first?["bpm"]==165,"only block sample")
check(q.timerWindow(start:2900,end:3500,now:3000,wallNow:9000)==nil,"wall clock jump invalidates window")
q.finish(now:4000,reason:"ended-by-athlete")
let linked=q.result(now:4000)!
check(linked["workoutId"] as? String == "planned","exact workout")
check(near(linked["atOrAbove90Ms"],1000),"confirmed maximum observed time")
check((linked["trace"] as? [[String:Double]])?.count==2,"actual sample count")


// Source-free rejection reasons for the diagnostic panel; only valid
// measurements may affect the observation count, coverage, mean or peak.
var r = FighterWorkoutHeartRateProof(sessionID:"synthetic",deviceID:"test",startMs:1000,durationMs:30000)
r.accept(device:"test",connection:"a",sequence:1,bytes:[0,80],now:2000)
r.accept(device:"test",connection:"a",sequence:2,bytes:[20,200,0,4],now:3000)
r.accept(device:"test",connection:"a",sequence:3,bytes:[0,0],now:4000)
r.accept(device:"test",connection:"a",sequence:4,bytes:[16,200,0,0],now:5000)
r.accept(device:"test",connection:"a",sequence:4,bytes:[0,220],now:6000)
r.accept(device:"other",connection:"a",sequence:5,bytes:[0,230],now:7000)
let rejected = r.snapshot(now:7000)
let counters = rejected["rejectionCounts"] as? [String:Int]
check(counters == ["contact-not-detected":1,"invalid-bpm":1,"malformed-layout-rr":1,"timestamp-sequence":1,"unknown":1],"fixed rejection counters")
check(rejected["invalidCount"] as? Int == 5,"reason aggregate")
check(rejected["observedCount"] as? Int == 1,"invalid readings never counted")
check(rejected["currentBpm"] is NSNull,"old valid BPM not shown after loss")
check(rejected["observedPeakBpm"] as? Int == 80,"invalid high values never counted")
r.accept(device:"test",connection:"a",sequence:5,bytes:[0,90],now:8000)
r.accept(device:"test",connection:"a",sequence:6,bytes:[0,100],now:9000)
check(near(r.snapshot(now:9000)["sampledCoverageMs"],1000),"rejection gap not bridged")
check(near(r.snapshot(now:9000)["meanSampledBpm"],95),"mean resumes from valid points")
check(r.snapshot(now:9000)["currentBpm"] as? Int == 100,"fresh valid BPM resumes")

// Bounded linked recovery fixtures. No real data and no plugin disk wiring.
var recovery=FighterWorkoutHeartRateProof(sessionID:"fictional-recovery",deviceID:"private-device-not-in-checkpoint",startMs:1000,workoutID:"fixed:2027-01-04:mSw1-mon",startedAtEpochMs:1_800_000_000_000,confirmedMaxBpm:180,profileGeneration:"fictional-profile")
recovery.accept(device:"private-device-not-in-checkpoint",connection:"private-connection",sequence:1,bytes:[0,140],now:2000)
recovery.accept(device:"private-device-not-in-checkpoint",connection:"private-connection",sequence:2,bytes:[0,170],now:3000)
recovery.interrupt()
recovery.accept(device:"private-device-not-in-checkpoint",connection:"next-connection",sequence:1,bytes:[0,180],now:13000)
recovery.accept(device:"private-device-not-in-checkpoint",connection:"next-connection",sequence:2,bytes:[0,160],now:14000)
let liveCheckpoint=recovery.checkpoint(now:15000)!
let encoded=try! JSONEncoder().encode(liveCheckpoint)
let serialized=String(decoding:encoded,as:UTF8.self)
check(!serialized.contains("private-device") && !serialized.contains("private-connection") && !serialized.contains("startMs"),"checkpoint contains no device/connection identity or original continuous clock")
let roundTrip=try! JSONDecoder().decode(FighterStrapCheckpoint.self,from:encoded)
check(roundTrip==liveCheckpoint && roundTrip.valid,"bounded checkpoint roundtrip")
var restored=FighterWorkoutHeartRateProof.recover(roundTrip)!
let recoveredResult=restored.result(now:900000)!
check(!restored.active && recoveredResult["reason"] as? String=="phone-relaunched","old active receipt becomes interrupted stopped capture")
check(near(recoveredResult["elapsedMs"],14000) && near(recoveredResult["sampledCoverageMs"],2000),"no unobserved time extended or gaps bridged")
check(near(recoveredResult["meanSampledBpm"],162.5) && recoveredResult["observedPeakBpm"] as? Int==180,"recomputed direct observations")
check(near(recoveredResult["uncertainTransitionMs"],2000),"threshold crossing remains uncertain")
check(recoveredResult["currentBpm"] is NSNull && restored.timerWindow(start:1_800_000_001_000,end:1_800_000_003_000,now:15000,wallNow:1_800_000_014_000)==nil,"no stale live or old timer authority")
restored.accept(device:"",connection:"new",sequence:1,bytes:[0,240],now:901000)
check((restored.result(now:901000)?["observedCount"] as? Int)==4,"recovered capture refuses new packets")
recovery.finish(now:15000,reason:"ended-by-athlete")
let completed=FighterWorkoutHeartRateProof.recover(recovery.checkpoint(now:19000)!)!.result(now:999999)!
check(completed["reason"] as? String=="ended-by-athlete" && completed["interruptions"] as? Int==1,"finished checkpoint preserves original stop status")
check(p.checkpoint(now:15000)==nil,"standalone proof never checkpointed")
let invalid=FighterStrapCheckpoint(sessionId:"s",workoutId:"workout",profileGeneration:nil,startedAtMs:10,elapsedMs:1000,wasActive:true,reason:nil,invalidCount:0,interruptions:0,confirmedMaxBpm:nil,trace:[.init(offsetMs:100,bpm:80,segment:0),.init(offsetMs:100,bpm:90,segment:0)])
check(!invalid.valid && FighterWorkoutHeartRateProof.recover(invalid)==nil,"duplicate timestamps fail closed")
print("PASS: private linked strap checkpoint recovery proof; no live resumption, no device identity, no real athlete data.")

let temp=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
try! FileManager.default.createDirectory(at:temp,withIntermediateDirectories:true)
defer{try? FileManager.default.removeItem(at:temp)}
let pendingDisk=FighterStrapCheckpointDisk(file:temp.appendingPathComponent("private-test.json"))
check((try! pendingDisk.load())==nil,"new checkpoint store empty")
try! pendingDisk.save(liveCheckpoint)
check((try! pendingDisk.load())==liveCheckpoint,"atomic private checkpoint roundtrip")
try! pendingDisk.save(recovery.checkpoint(now:19000)!)
check((try! pendingDisk.load())?.wasActive==false,"completed checkpoint replaces active receipt")
try! Data("not-a-valid-record".utf8).write(to:pendingDisk.file)
do{_ = try pendingDisk.load();fatalError("corrupt receipt was accepted")}catch{}
check(FileManager.default.fileExists(atPath:pendingDisk.file.path),"corrupt pending receipt not silently deleted")
try! pendingDisk.clear()
check((try! pendingDisk.load())==nil,"explicit clear removes only receipt")
print("PASS: atomic checkpoint disk proof with synthetic data, corrupt retention and explicit clear.")
