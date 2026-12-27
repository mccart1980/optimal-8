import Foundation
func require(_ p: @autoclosure () -> Bool, _ message: String) {
    if !p() { fatalError(message) }
}
let id = UUID()
let zero = MotionVector(x:0,y:0,z:0)
let upZ = MotionVector(x:0,y:0,z:1)
let downZ = MotionVector(x:0,y:0,z:-1)
let upX = MotionVector(x:1,y:0,z:0)
let downX = MotionVector(x:-1,y:0,z:0)
var ledger = WristMotionReceiptLedger(trial:id,wrist:.left,workingHand:.left,startUptime:100)
func packet(_ t: Double, _ receipt: Double, _ g: MotionVector=downZ, _ a: MotionVector=upZ, _ r: MotionVector=upZ, _ trial:UUID=id) -> MotionReceipt {
    MotionReceipt(trial:trial,sensorSeconds:t,receivedUptime:receipt,gravityG:g,userAccelerationG:a,rotationRadiansPerSecond:r)
}
require(ledger.current(at:100)==nil,"No invented initial data")
require(ledger.ingest(packet(5,100.01)),"Valid")
require(abs(ledger.last!.upwardAccelerationMps2-9.80665)<0.0001,"Gravity Z projection")
require(ledger.ingest(packet(5.02,100.03,downX,upX,upX)),"Rotated")
require(abs(ledger.last!.upwardAccelerationMps2-9.80665)<0.0001,"Same upward component after rotation")
require(abs(ledger.last!.upwardRotationRadiansPerSecond-1)<0.0001,"Up-axis rotation")
require(ledger.ingest(packet(5.04,100.05,downZ,zero,zero)),"Stationary")
require(ledger.last!.upwardAccelerationMps2==0,"Zero is genuine observation")
require(!ledger.ingest(packet(5.04,100.06)),"Duplicate sensor")
require(!ledger.ingest(packet(5.03,100.07)),"Backwards sensor")
require(!ledger.ingest(packet(5.06,100.02)),"Backwards receipt")
require(!ledger.ingest(packet(5.06,100.08,zero)),"Invalid gravity")
require(!ledger.ingest(packet(5.06,100.09,downZ,MotionVector(x:.nan,y:0,z:0))),"Invalid acceleration")
require(!ledger.ingest(packet(5.06,100.10,downZ,upZ,upZ,UUID())),"Other trial")
require(ledger.ingest(packet(5.11,100.12)),"Gap valid as a new segment")
require(ledger.gaps==1 && abs(ledger.observedSeconds-0.04)<0.001,"Gap excluded")
require(!ledger.ingest(packet(5.13,100.50)),"Growing receipt backlog")
require(ledger.current(at:100.13) != nil && ledger.current(at:100.5)==nil,"Fresh then stale")
require(!ledger.ingest(packet(25,120)),"Bounded expiry")
ledger.end()
require(ledger.current(at:100.13)==nil && !ledger.ingest(packet(5.13,100.14)),"End rejects delayed receipt")
print("PASS: wrist motion receipt, vertical projection, gap, stale, invalid, expiry and trial isolation fixtures; no velocity calculation.")

var clean = WristMotionReceiptLedger(trial:id,wrist:.left,workingHand:.left,startUptime:100)
for i in 0..<100 {
    let t = Double(i)*0.02
    require(clean.ingest(packet(5+t,100.01+t,downZ,zero,zero)), "Full bounded sample")
}
require(clean.traceForReference()==nil, "No trace while recording")
clean.end()
let trace = clean.traceForReference()
require(trace?.count==100 && trace?.first?.sensorSeconds==5 && trace?.last?.trial==id, "Exact retained same-trial raw samples, not bar readings")
require(ledger.traceForReference()==nil, "Rejected/gapped trace cannot be reference ready")
var slow = WristMotionReceiptLedger(trial:id,wrist:.left,workingHand:.left,startUptime:100)
for i in 0..<30 {
    let t = Double(i)*0.03
    require(slow.ingest(packet(5+t,100.01+t,downZ,zero,zero)), "Receipt accepted for diagnostic even if too slow for replay")
}
slow.end()
require(slow.traceForReference()==nil,"Boundary replay rejects 30 ms gaps even with clean receipt ledger")
var flood = WristMotionReceiptLedger(trial:id,wrist:.left,workingHand:.left,startUptime:100)
for i in 0..<flood.maxSamples {
    let t = Double(i)*0.001
    require(flood.ingest(packet(5+t,100.01+t,downZ,zero,zero)), "Bounded accepted samples")
}
require(!flood.ingest(packet(7.5,102.51,downZ,zero,zero)), "Buffer refuses overflow")
flood.end()
require(flood.traceForReference()==nil,"Overflow trace withheld")
var wrongHand = WristMotionReceiptLedger(trial:id,wrist:.left,workingHand:.right,startUptime:100)
require(!wrongHand.ingest(packet(5,100.01)), "Wrong hand rejected at ledger boundary")
print("PASS: bounded in-memory trace, completed trial only, strict reference coverage and overflow withholding.")
var failedCapture = WristMotionReceiptLedger(trial:id,wrist:.left,workingHand:.left,startUptime:100)
for i in 0..<30 {
    let t = Double(i)*0.02
    require(failedCapture.ingest(packet(5+t,100.01+t,downZ,zero,zero)), "Previously valid receipt")
}
failedCapture.end(referenceEligible:false)
failedCapture.end(referenceEligible:true)
require(failedCapture.traceForReference()==nil,"Sensor failure cannot turn into eligible trace by ending twice")
