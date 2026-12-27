import Foundation

func check(_ condition: @autoclosure () -> Bool, _ name: String) {
    guard condition() else {
        FileHandle.standardError.write(Data("FAIL: \(name)\n".utf8))
        exit(1)
    }
    print("PASS: \(name)")
}
func uuid(_ n: String) -> UUID { UUID(uuidString: "11111111-2222-3333-4444-\(n)")! }

let workoutID = uuid("555555555551")
let otherWorkoutID = uuid("555555555552")
let firstLink = uuid("555555555553")
let secondLink = uuid("555555555554")
var phone = PhoneWatchMirrorGate()
check(!phone.arm(nowMs: 1000, uptimeMs: 100), "manual source cannot arm Watch")
check(phone.select(.strap, atMs: 1000) == nil, "no link to revoke on source choice")
check(!phone.arm(nowMs: 1000, uptimeMs: 100), "strap source cannot arm Watch")
_ = phone.select(.watch, atMs: 1000)
check(phone.arm(nowMs: 1000, uptimeMs: 100), "explicit Watch selection AND consent arm diagnostic")
check(!phone.arm(nowMs: 1001, uptimeMs: 101), "cannot replace active consent silently")
check(phone.attach(mirrorStartMs: 999, nowMs: 2000, uptimeMs: 1100) == nil, "preexisting workout cannot attach")
guard let challenge = phone.attach(mirrorStartMs: 2000, nowMs: 2100, uptimeMs: 1200, newLinkID: firstLink) else { fatalError("challenge") }
check(phone.attach(mirrorStartMs: 2000, nowMs: 2101, uptimeMs: 1201) == nil, "another link cannot overwrite current")
check(WatchMirrorEnvelope.decode(challenge.encoded()!) == challenge, "strict versioned envelope round trip")
check(WatchMirrorEnvelope.decode(Data(repeating: 1, count: 4097)) == nil, "oversized envelope rejected")
check(WatchMirrorEnvelope.decode(Data("not JSON".utf8)) == nil, "malformed envelope rejected")
let wrongVersion = WatchMirrorEnvelope(schemaVersion: 2, kind: .challenge,
                                       consentID: challenge.consentID, linkID: challenge.linkID,
                                       workoutID: nil, issuedAtMs: 2100, packet: nil)
check(wrongVersion.encoded() == nil, "unknown version rejected")

var watch = WatchMirrorSenderGate(workoutID: workoutID)
var sensor = WatchHeartRateGate(sessionID: workoutID, sessionStartMs: 2000)
sensor.beginSegment(atMs: 2000)
func observed(_ sampleStart: Double, _ sampleEnd: Double, _ receipt: Double, _ uptime: Double, bpm: Double = 89) -> WatchHeartRatePacket {
    guard case .accepted(let p) = sensor.record(bpm: bpm, startMs: sampleStart, endMs: sampleEnd,
                                               receivedAtMs: receipt, receivedAtUptimeMs: uptime) else {
        fatalError("Synthetic gate rejected observation")
    }
    return p
}
let beforeConsent = observed(2010, 2040, 2070, 500)
check(watch.observation(beforeConsent, nowMs: 2080) == nil, "Watch cannot send before challenge and grant")
guard let hello = watch.handle(challenge, nowMs: 2110) else { fatalError("hello") }
check(hello.workoutID == workoutID && hello.kind == .hello && !watch.granted, "hello binds actual Watch-owned workout, not yet granted")
check(watch.observation(beforeConsent, nowMs: 2111) == nil, "hello alone cannot transmit HR")
check(phone.receive(hello, onLink: secondLink, nowMs: 2120, uptimeMs: 1220) == .ignored, "actual transport identity must match")
check(phone.receive(hello, onLink: firstLink, nowMs: 2120, uptimeMs: 1220) == .pending(workoutID), "first workout requires separate phone confirmation")
check(phone.boundWorkoutID == nil && phone.latest == nil, "pending does not bind or display")
let substitutedHello = WatchMirrorEnvelope.control(.hello, consentID: challenge.consentID,
    linkID: firstLink, workoutID: otherWorkoutID, nowMs: 2121)
check(phone.receive(substitutedHello, onLink: firstLink, nowMs: 2122, uptimeMs: 1222) == .ignored, "another workout cannot replace pending identity")
let unsolicited = WatchMirrorEnvelope.observation(beforeConsent, consentID: challenge.consentID,
                                                   linkID: firstLink, nowMs: 2122)
check(phone.receive(unsolicited, onLink: firstLink, nowMs: 2123, uptimeMs: 1223) == .ignored, "before-grant sample rejected by phone")
guard let grant = phone.confirmPending(nowMs: 2130, uptimeMs: 1230) else { fatalError("phone confirmation") }
let wrongGrant = WatchMirrorEnvelope.control(.grant, consentID: challenge.consentID,
    linkID: firstLink, workoutID: otherWorkoutID, nowMs: 2131)
_ = watch.handle(wrongGrant, nowMs: 2133)
check(!watch.granted, "wrong-workout grant rejected")
let oldGrant = WatchMirrorEnvelope.control(.grant, consentID: challenge.consentID, linkID: firstLink, workoutID: workoutID, nowMs: 2099)
_ = watch.handle(oldGrant, nowMs: 2135)
check(!watch.granted, "grant predating challenge rejected")
_ = watch.handle(grant, nowMs: 2140)
check(watch.granted && phone.boundWorkoutID == workoutID, "both approvals bind exact workout")
check(watch.observation(beforeConsent, nowMs: 2141) == nil, "measurement from before grant not shared")
let forgedPreGrant = WatchMirrorEnvelope.observation(beforeConsent, consentID: challenge.consentID, linkID: firstLink, nowMs: 2142)
check(phone.receive(forgedPreGrant, onLink: firstLink, nowMs: 2143, uptimeMs: 1243) == .unavailable,
      "receiver independently rejects a measurement that predated the explicit phone grant")

let first = observed(2150, 2160, 2170, 600)
guard let firstMessage = watch.observation(first, nowMs: 2175) else { fatalError("first message") }
check(watch.observation(first, nowMs: 2176) == nil, "sender deduplicates sample")
check(phone.receive(firstMessage, onLink: firstLink, nowMs: 2180, uptimeMs: 1280) == .accepted, "valid sample accepted")
check(phone.latest?.packet == first && phone.latest?.gapBefore == true, "true observation and initial gap")
check(phone.current(nowMs: 2181, uptimeMs: 1281)?.packet.bpm == first.bpm, "fresh local display")
check(phone.current(nowMs: 12_161, uptimeMs: 1281) == nil, "expired wall clock no current reading")
check(phone.current(nowMs: 2181, uptimeMs: 11_261) == nil, "expired monotonic clock no current reading")
check(phone.receive(firstMessage, onLink: firstLink, nowMs: 2182, uptimeMs: 1282) == .ignored, "receiver rejects duplicate")

let second = observed(2190, 2200, 2210, 640)
guard let secondMessage = watch.observation(second, nowMs: 2220) else { fatalError("second message") }
check(phone.receive(secondMessage, onLink: firstLink, nowMs: 2221, uptimeMs: 1321) == .accepted, "second consecutive valid sample")
check(phone.latest?.gapBefore == false, "continuous segment with consecutive sequence")
sensor.markUnavailable()
let third = observed(2250, 2260, 2270, 700)
guard let thirdMessage = watch.observation(third, nowMs: 2280) else { fatalError("third message") }
check(phone.receive(thirdMessage, onLink: firstLink, nowMs: 2281, uptimeMs: 1381) == .accepted, "post-quality-gap observation")
check(phone.latest?.gapBefore == true, "no interpolation over quality gap")

phone.disconnect(link: firstLink)
check(phone.attach(mirrorStartMs: 2000, nowMs: 2399, uptimeMs: 1499, newLinkID: firstLink) == nil, "transport identity cannot be reused within consent")
watch.invalidateLink()
check(phone.latest == nil && phone.boundWorkoutID == workoutID, "disconnect hides data but preserves approved workout identity")
guard let reconnect = phone.attach(mirrorStartMs: 2000, nowMs: 2400, uptimeMs: 1500, newLinkID: secondLink),
      let reconnectHello = watch.handle(reconnect, nowMs: 2410) else { fatalError("reconnect") }
check(phone.receive(thirdMessage, onLink: firstLink, nowMs: 2415, uptimeMs: 1515) == .ignored, "old transport cannot replay after reconnect")
let other = WatchMirrorEnvelope.control(.hello, consentID: reconnect.consentID,
                                        linkID: secondLink, workoutID: otherWorkoutID, nowMs: 2416)
check(phone.receive(other, onLink: secondLink, nowMs: 2417, uptimeMs: 1517) == .ignored, "new link with different workout refused")
guard case .reply(let regrant) = phone.receive(reconnectHello, onLink: secondLink,
    nowMs: 2420, uptimeMs: 1520) else { fatalError("same-workout regrant") }
_ = watch.handle(regrant, nowMs: 2430)
let replayWithNewLink = WatchMirrorEnvelope.observation(third, consentID: reconnect.consentID,
                                                        linkID: secondLink, nowMs: 2431)
check(phone.receive(replayWithNewLink, onLink: secondLink, nowMs: 2432, uptimeMs: 1532) == .unavailable, "new link cannot replay earlier workout sample")
let fourth = observed(2440, 2450, 2460, 900)
guard let fourthMessage = watch.observation(fourth, nowMs: 2470) else { fatalError("fourth message") }
check(phone.receive(fourthMessage, onLink: secondLink, nowMs: 2471, uptimeMs: 1571) == .accepted &&
      phone.latest?.gapBefore == true, "fresh same-workout reconnect accepted and gap preserved")

let wrongSource = WatchHeartRatePacket(schemaVersion: 1, sessionID: workoutID,
    segment: third.segment, sequence: fourth.sequence + 1, source: "strap",
    physicalSensor: "unknown", startMs: 2480, endMs: 2490,
    receivedAtMs: 2500, receivedAtUptimeMs: 920, bpm: 90)
let wrongSourceMessage = WatchMirrorEnvelope.observation(wrongSource, consentID: reconnect.consentID,
                                                         linkID: secondLink, nowMs: 2501)
check(phone.receive(wrongSourceMessage, onLink: secondLink, nowMs: 2502, uptimeMs: 1602) == .unavailable,
      "different sensor cannot substitute for selected Watch route")
check(phone.latest == nil, "wrong-source packet does not produce current reading")
let staleMsg = WatchMirrorEnvelope.observation(fourth, consentID: reconnect.consentID,
                                               linkID: secondLink, nowMs: 20_000)
check(phone.receive(staleMsg, onLink: secondLink, nowMs: 20_001, uptimeMs: 19001) == .unavailable,
      "buffered old measurement cannot become current even with recent envelope")
guard let revoke = phone.select(.strap, atMs: 20_002) else { fatalError("revoke") }
_ = watch.handle(revoke, nowMs: 20_003)
check(!phone.isArmed && phone.source == .strap && phone.latest == nil && !watch.granted, "changing source revokes and clears both ends")
check(phone.receive(fourthMessage, onLink: secondLink, nowMs: 20_004, uptimeMs: 19004) == .ignored, "Watch data cannot enter strap choice")
check(watch.handle(challenge, nowMs: 20_004) == nil, "old challenge cannot restore revoked grant")
_ = phone.select(.watch, atMs: 21_000)
check(phone.arm(nowMs: 21_000, uptimeMs: 20000), "new explicit consent")
check(!phone.active(uptimeMs: 320_000), "diagnostic permission expires")
print("Watch mirror synthetic checks passed. No physical data or workout used.")
