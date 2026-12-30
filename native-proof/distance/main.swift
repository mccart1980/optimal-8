import Foundation
func require(_ ok: @autoclosure () -> Bool, _ message: String) { if !ok() { fatalError(message) } }
let now = 1000.0
require(!FighterDistanceProof.validFix(time: now - 3, receipt: now, accuracy: 3), "stale fix")
require(!FighterDistanceProof.validFix(time: now, receipt: now, accuracy: -1), "negative accuracy")
require(!FighterDistanceProof.validFix(time: now + 1, receipt: now, accuracy: 3), "future fix")
require(!FighterDistanceProof.validFix(time: now, receipt: now, accuracy: 25), "bad GPS")
func complete(_ segment: Double) -> FighterDistanceProof {
    var proof = FighterDistanceProof(time: now, accuracy: 3)
    for i in 1...20 { let t = now + Double(i); require(proof.add(time: t, receipt: t, accuracy: 3, segment: segment), "valid segment") }
    return proof
}
let qualified = complete(6).result(now: now+20.2, net: 119)
require(qualified["qualified"] as? Bool == true, "continuous long trial")
require(qualified["straightLineM"] as? Double == 119, "retained diagnostic")
let short = complete(0.5).result(now: now+20, net: 10)
require(short["qualified"] as? Bool == false && short["straightLineM"] == nil, "short throw rejected")
let poorFinish = complete(6).result(now: now+24, net: 119)
require(poorFinish["qualified"] as? Bool == false, "stale finish rejected")
let bent = complete(10).result(now: now+20, net: 105)
require(bent["qualified"] as? Bool == false, "disagreement rejected")
var dropped = FighterDistanceProof(time: now, accuracy: 3)
require(!dropped.add(time: now+1, receipt: now+1, accuracy: 3, segment: 200), "impossible segment")
require(dropped.add(time: now+4, receipt: now+4, accuracy: 3, segment: 15), "valid subsequent fix")
require(dropped.gaps == 1 && dropped.rejected == 1, "gap tracked; no invented distance")
require(dropped.result(now: now+4, net: 100)["qualified"] as? Bool == false, "gap cannot qualify")
print("Distance diagnostic contract passed")
