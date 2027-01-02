import Foundation
@main enum WatchPacketProof{
 static func main(){
  let id=UUID(),other=UUID(),start=1_700_000_000_000.0
  var c=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"test",profileGeneration:"profile",exerciseId:nil,setIndex:nil,confirmedMaxBpm:180,startedAt:start)
  func p(_ seq:Int,_ sec:Double,_ bpm:Int,_ capture:UUID?=nil)->FighterWatchPacket{.init(sessionId:capture ?? id,sequence:seq,measuredAt:start+sec*1000,kind:.heartRate,bpm:bpm,segment:1)}
  precondition(c.ingest(p(1,1,100),now:start+20_000))
  precondition(!c.ingest(p(1,1,100),now:start+20_000),"duplicate")
  precondition(!c.ingest(p(2,2,120,other),now:start+20_000),"foreign")
  precondition(!c.ingest(p(3,3,999),now:start+20_000),"invalid")
  precondition(c.ingest(p(4,16,130),now:start+20_000))
  precondition(c.ingest(p(2,2,120),now:start+20_000),"out of order")
  precondition(c.trace().count==3)
  precondition((c.trace()[2]["segment"] as? Int)==1,"gap")
  c.stop(at:start+9_000,why:"test")
  precondition(c.trace().count==2,"trim over stop")
  precondition(c.ingest(p(5,5,125),now:start+20_000),"queued observation before stop")
  precondition(!c.ingest(p(6,10,135),now:start+20_000),"after stop")
  c.sealedAt=start+20_000
  precondition(!c.ingest(p(7,4,140),now:start+20_000),"sealed")
  // HR transfer completion is positive proof from the matching stopped Watch, not silence.
  var transfer=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"linked",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(!transfer.acknowledgeHRTransfer(.init(sessionId:id,finalSequence:2)), "active capture cannot acknowledge transfer")
  precondition(transfer.ingest(p(1,1,100),now:start+20_000))
  transfer.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(!transfer.acknowledgeHRTransfer(.init(sessionId:other,finalSequence:2)), "foreign ACK")
  precondition(transfer.acknowledgeHRTransfer(.init(sessionId:id,finalSequence:2)), "matching ACK")
  precondition(!transfer.transferComplete, "queued packet missing")
  precondition(transfer.ingest(p(2,6,115),now:start+20_000), "late queued packet accepted")
  precondition(transfer.transferComplete, "all acknowledged sequence IDs arrived")
  precondition(!transfer.ingest(p(3,7,118),now:start+20_000), "no packets beyond acknowledged end")
  precondition(!transfer.acknowledgeHRTransfer(.init(sessionId:id,finalSequence:3)), "cannot replace final sequence")
  // The phone stops now, but the inactive WCSession command can arrive later.
  // Those valid tail packets are receipts, never observations inside the workout.
  func phoneReceipt(_ p:FighterWatchPacket,_ capture:inout FighterWatchCapture)->Bool {
    if capture.notePostStopReceipt(p,now:start+20_000){return true}
    if capture.ingest(p,now:start+20_000){return true}
    return capture.noteDiscardedBarReceipt(p,now:start+20_000)
  }
  var tail=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"linked",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(tail.ingest(p(1,1,100),now:start+20_000))
  tail.stop(at:start+2_000,why:"ended-by-athlete")
  precondition(tail.acknowledgeHRTransfer(.init(sessionId:id,finalSequence:3)))
  precondition(!tail.transferComplete)
  precondition(phoneReceipt(p(2,4,145),&tail),"valid Watch HR packet produced during stop-command delay must count as receipt, not observation")
  let lateEnded=FighterWatchPacket(sessionId:id,sequence:3,measuredAt:start+5_000,kind:.state,state:"ended")
  precondition(phoneReceipt(lateEnded,&tail),"valid delayed state receipt")
  precondition(tail.transferComplete,"all exact acknowledged packet sequences delivered; late ones stay excluded")
  precondition(tail.trace().count==1 && tail.hr.count==1 && tail.hr[0].bpm==100,"no out-of-window BPM included")
  precondition(tail.stoppedAt==start+2_000 && tail.reason=="ended-by-athlete" && tail.invalidCount==0,"no extended workout or false invalid data")
  var delayed=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"linked",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(delayed.ingest(p(1,1,100),now:start+20_000))
  delayed.stop(at:start+2_000,why:"ended-by-athlete")
  precondition(!delayed.notePostStopReceipt(p(2,3,999),now:start+20_000),"bad BPM never becomes receipt proof")
  precondition(!delayed.notePostStopReceipt(p(2,3,120,other),now:start+20_000),"foreign session not counted")
  precondition(!delayed.notePostStopReceipt(p(2,1.5,120),now:start+20_000),"in-window packet must use normal ingest, not receipt-only path")
  precondition(!delayed.notePostStopReceipt(p(2,30,120),now:start+20_000),"future packet rejected")
  precondition(!delayed.notePostStopReceipt(p(120_001,3,120),now:start+20_000),"bounded sequence")
  precondition(delayed.notePostStopReceipt(p(2,3,120),now:start+20_000),"tail may arrive before final ACK")
  precondition(!delayed.notePostStopReceipt(p(2,3,120),now:start+20_000),"duplicate tail")
  precondition(delayed.acknowledgeHRTransfer(.init(sessionId:id,finalSequence:2)) && delayed.transferComplete)
  precondition(!delayed.notePostStopReceipt(p(3,4,120),now:start+20_000),"past acknowledged final sequence")
  precondition(delayed.hr.count==1 && delayed.watchState != "ended")
  delayed.sealedAt=start+20_000
  precondition(!delayed.notePostStopReceipt(p(2,3,120),now:start+20_000),"sealed receipt immutable")
  // Already delivered observations beyond a stop boundary are trimmed, but
  // their received sequence identities remain for exact transfer proof.
  var trim=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"linked",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(trim.ingest(p(1,1,100),now:start+20_000))
  precondition(trim.ingest(p(2,4,145),now:start+20_000))
  let encoded=try! JSONEncoder().encode(trim)
  var legacy=try! JSONSerialization.jsonObject(with:encoded) as! [String:Any];legacy["transferReceivedSequences"]=nil
  var restored=try! JSONDecoder().decode(FighterWatchCapture.self,from:try! JSONSerialization.data(withJSONObject:legacy))
  restored.stop(at:start+2_000,why:"ended-by-athlete")
  precondition(restored.hr.count==1 && restored.acknowledgeHRTransfer(.init(sessionId:id,finalSequence:2)) && restored.transferComplete,"legacy delivered tail identity survives stop trimming")
  var noReadings=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"linked",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  noReadings.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(!noReadings.transferComplete, "silent empty capture retained")
  precondition(noReadings.acknowledgeHRTransfer(.init(sessionId:id,finalSequence:0)) && noReadings.transferComplete, "confirmed empty capture")
  // Linked wrist-only uses the exact final sequence fence without recording a second HR source.
  let wristID=UUID(),setID=UUID()
  let request=FighterBarLink(id:UUID(),workoutId:"linked-wrist",exerciseId:"bench",setIndex:0,loadKg:30,lift:.bench,requestedAt:start)
  var wrist=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  wrist.barRequest=request
  precondition(wrist.requiresPacketReceipt && wrist.command.requiresPacketReceipt && wrist.command.standaloneBarValidation==false)
  var zero=FighterBarSet(id:setID,lift:.bench,startedAt:start+1_000,endedAt:start+5_000,reps:[],lost:0,link:request,complete:true)
  zero.motionEvidence = .init(sampleCount:400,movingSamples:150,peakAcceleration:5,sourceComplete:true,sourceGapCount:0,anchorLossCount:0)
  var incomplete=zero;incomplete.complete=false
  func wristPacket(_ seq:Int,_ set:FighterBarSet,_ capture:UUID?=nil)->FighterWatchPacket{.init(sessionId:capture ?? wristID,sequence:seq,measuredAt:set.endedAt,kind:.barSet,barSet:set)}
  precondition(wrist.ingest(wristPacket(1,incomplete),now:start+6_000))
  precondition(wrist.barSets.isEmpty && wrist.unresolvedBarAttempts==1)
  wrist.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(!wrist.transferComplete)
  precondition(!wrist.acknowledgeHRTransfer(.init(sessionId:other,finalSequence:2)))
  precondition(wrist.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:2)) && !wrist.transferComplete)
  precondition(phoneReceipt(wristPacket(2,zero),&wrist))
  precondition(wrist.transferComplete && wrist.unresolvedBarAttempts==0 && wrist.barSets.first?.reps.isEmpty==true && wrist.barSets.first?.firstTwo==nil && wrist.hr.isEmpty)
  precondition(!phoneReceipt(wristPacket(2,zero),&wrist),"duplicate receipt cannot change result")
  var interruptedWrist=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  interruptedWrist.barRequest=request
  interruptedWrist.stop(at:start+3_000,why:"ended-by-athlete")
  precondition(interruptedWrist.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:1)) && !interruptedWrist.transferComplete)
  precondition(phoneReceipt(wristPacket(1,incomplete),&interruptedWrist),"delayed interrupted end is a receipt, not a completed set")
  precondition(interruptedWrist.transferComplete && interruptedWrist.unresolvedBarAttempts==1 && interruptedWrist.barSets.isEmpty)
  let reopenedWrist=try! JSONDecoder().decode(FighterWatchCapture.self,from:JSONEncoder().encode(interruptedWrist))
  precondition(reopenedWrist.transferComplete && reopenedWrist.unresolvedBarAttempts==1 && reopenedWrist.barSets.isEmpty)
  var cancelledWrist=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(cancelledWrist.issueBarRequest(request))
  precondition(cancelledWrist.ingest(wristPacket(1,incomplete),now:start+6_000))
  precondition(cancelledWrist.cancelBarRequest(request.id,at:start+6_000)) // explicit cancel by athlete
  precondition(cancelledWrist.unresolvedBarAttempts==0)
  precondition(phoneReceipt(wristPacket(2,incomplete),&cancelledWrist),"a delayed interrupted cancelled set is a receipt, never completed")
  precondition(cancelledWrist.barSets.isEmpty)
  cancelledWrist.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(cancelledWrist.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:2)) && cancelledWrist.transferComplete && cancelledWrist.unresolvedBarAttempts==0)
  // Expired request A remains issued after B, survives phone re-open, and late delivery cannot become B.
  let requestB=FighterBarLink(id:UUID(),workoutId:"linked-wrist",exerciseId:"squat",setIndex:1,loadKg:40,lift:.squat,requestedAt:start+130_000)
  var lateA=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(lateA.issueBarRequest(request))
  precondition(lateA.issueBarRequest(requestB))
  lateA=try! JSONDecoder().decode(FighterWatchCapture.self,from:JSONEncoder().encode(lateA))
  let finishB=FighterBarSet(id:UUID(),lift:.squat,startedAt:start+131_000,endedAt:start+140_000,reps:[],lost:0,link:requestB,complete:true)
  func lateReceipt(_ packet:FighterWatchPacket,_ capture:inout FighterWatchCapture)->Bool {
    if capture.notePostStopReceipt(packet,now:start+160_000){return true}
    if capture.ingest(packet,now:start+160_000){return true}
    return capture.noteDiscardedBarReceipt(packet,now:start+160_000)
  }
  precondition(lateA.ingest(wristPacket(3,finishB),now:start+160_000),"B delivered first")
  precondition(lateA.ingest(wristPacket(2,zero),now:start+160_000),"A delivered late but linked to exact issued A")
  precondition(lateReceipt(wristPacket(1,incomplete),&lateA),"out-of-order earlier progress is a receipt")
  precondition(lateA.barSets.map(\.link)==[request,requestB] && lateA.unresolvedBarAttempts==0)
  precondition(!lateReceipt(wristPacket(2,zero),&lateA),"same packet cannot duplicate A")
  precondition(!lateReceipt(wristPacket(4,zero,other),&lateA),"foreign capture cannot attach A")
  lateA.stop(at:start+150_000,why:"ended-by-athlete")
  precondition(lateA.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:3)) && lateA.transferComplete && lateA.unresolvedBarAttempts==0)
  // A request that was genuinely unstarted has no unfinished observation after the exact final receipt.
  var unstarted=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(unstarted.issueBarRequest(request))
  unstarted.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(unstarted.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:0)) && unstarted.transferComplete && unstarted.unresolvedBarAttempts==0 && unstarted.barSets.isEmpty)
  // Explicit cancellation cannot discard evidence of a set completed before cancellation.
  var cancelledFinished=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(cancelledFinished.issueBarRequest(request))
  precondition(cancelledFinished.cancelBarRequest(request.id,at:start+6_000))
  precondition(!cancelledFinished.ingest(wristPacket(1,zero),now:start+10_000),"Watch clock cannot prove ordering against phone cancellation")
  precondition(lateReceipt(wristPacket(1,zero),&cancelledFinished))
  precondition(cancelledFinished.barSets.isEmpty && cancelledFinished.unresolvedBarAttempts==1)
  precondition(cancelledFinished.retainedPendingBarReceipts.first?.set==zero && cancelledFinished.retainedPendingBarReceipts.first?.reason=="cancellation-order-unproven")
  cancelledFinished.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(cancelledFinished.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:1)))
  let restoredCancelled=try! JSONDecoder().decode(FighterWatchCapture.self,from:JSONEncoder().encode(cancelledFinished))
  precondition(restoredCancelled.transferComplete && restoredCancelled.unresolvedBarAttempts==1 && restoredCancelled.retainedPendingBarReceipts.first?.set==zero)
  var cancelledAfter=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(cancelledAfter.issueBarRequest(request))
  precondition(cancelledAfter.cancelBarRequest(request.id,at:start+3_000))
  precondition(lateReceipt(wristPacket(1,zero),&cancelledAfter),"completed-after-cancel becomes explicitly unresolved receipt")
  precondition(cancelledAfter.barSets.isEmpty && cancelledAfter.unresolvedBarAttempts==1 && cancelledAfter.retainedPendingBarReceipts.first?.set==zero)
  // Unknown payloads cannot be counted once bounded quarantine fills.
  var overflow=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  for i in 1...FighterWatchCapture.maxUnresolvedBarReceipts {
   var unissued=zero;unissued.id=UUID()
   precondition(lateReceipt(wristPacket(i,unissued),&overflow))
  }
  var extra=zero;extra.id=UUID()
  precondition(!lateReceipt(wristPacket(FighterWatchCapture.maxUnresolvedBarReceipts+1,extra),&overflow))
  overflow.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(overflow.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:FighterWatchCapture.maxUnresolvedBarReceipts+1)))
  precondition(!overflow.transferComplete && overflow.retainedPendingBarReceipts.count==FighterWatchCapture.maxUnresolvedBarReceipts && overflow.unresolvedBarAttempts==FighterWatchCapture.maxUnresolvedBarReceipts+1)
  // Different data claiming the same request UUID cannot become a completed set or disappear silently.
  var mismatch=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(mismatch.issueBarRequest(request))
  var wrong=zero
  wrong.link=FighterBarLink(id:request.id,workoutId:request.workoutId,exerciseId:request.exerciseId,setIndex:request.setIndex,loadKg:99,lift:request.lift,requestedAt:request.requestedAt)
  precondition(lateReceipt(wristPacket(1,wrong),&mismatch) && mismatch.barSets.isEmpty && mismatch.unresolvedBarAttempts==1)
  precondition(mismatch.ingest(wristPacket(2,zero),now:start+10_000),"valid A may still arrive")
  precondition(mismatch.barSets.count==1 && mismatch.unresolvedBarAttempts==1,"accepted A does not silently clear mismatched data")
  var second=zero;second.id=UUID()
  precondition(lateReceipt(wristPacket(3,second),&mismatch) && mismatch.barSets.count==1 && mismatch.unresolvedBarAttempts==2,"one completed observation per request identity")
  mismatch.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(mismatch.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:3)) && mismatch.transferComplete && mismatch.unresolvedBarAttempts==2)
  // F4: a delayed older unfinished revision of the exact retained unfinished set
  // is not a distinct attempt. A completed revision arriving later remains trusted.
  var progressOrder=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(progressOrder.issueBarRequest(request))
  var olderProgress=zero;olderProgress.complete=false
  var newerProgress=olderProgress;newerProgress.endedAt=olderProgress.endedAt+100
  precondition(progressOrder.ingest(wristPacket(2,newerProgress),now:start+160_000))
  precondition(!lateReceipt(wristPacket(1,olderProgress,other),&progressOrder),"foreign capture is not a superseded receipt")
  precondition(lateReceipt(wristPacket(1,olderProgress),&progressOrder))
  precondition(progressOrder.retainedPendingBarReceipts.count==1 && progressOrder.retainedPendingBarReceipts.first?.set==newerProgress)
  precondition(!lateReceipt(wristPacket(1,olderProgress),&progressOrder),"duplicate sequence is not another receipt")
  precondition(progressOrder.ingest(wristPacket(3,zero),now:start+160_000))
  progressOrder.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(progressOrder.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:3)) && progressOrder.transferComplete && progressOrder.unresolvedBarAttempts==0 && progressOrder.barSets.first==zero)
  // Unknown link with a matching set ID cannot use the unfinished-revision exception.
  var wrongProgress=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(wrongProgress.issueBarRequest(request))
  precondition(wrongProgress.ingest(wristPacket(2,newerProgress),now:start+160_000))
  var conflictingProgress=olderProgress;conflictingProgress.link=wrong.link
  precondition(lateReceipt(wristPacket(1,conflictingProgress),&wrongProgress))
  precondition(wrongProgress.retainedPendingBarReceipts.contains(where:{$0.set==conflictingProgress && $0.reason=="unissued-or-mismatched-link"}))
  // Finished lower sequence cannot use the unfinished-revision exception.
  var lowerFinished=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(lowerFinished.issueBarRequest(request))
  precondition(lowerFinished.ingest(wristPacket(2,newerProgress),now:start+160_000))
  precondition(lateReceipt(wristPacket(1,zero),&lowerFinished))
  precondition(lowerFinished.barSets.isEmpty && lowerFinished.retainedPendingBarReceipts.contains(where:{$0.set==zero && $0.reason=="conflicting-or-unaccepted-set"}))
  // Old persisted capture with only current request can remember it before moving to B; no retroactive unknown permission.
  var legacyWrist=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  legacyWrist.barRequest=request
  precondition(legacyWrist.issueBarRequest(requestB))
  precondition(legacyWrist.ingest(wristPacket(1,zero),now:start+160_000))
  let unknown=FighterBarLink(id:UUID(),workoutId:request.workoutId,exerciseId:request.exerciseId,setIndex:request.setIndex,loadKg:30,lift:request.lift,requestedAt:request.requestedAt)
  var unknownSet=zero;unknownSet.id=UUID();unknownSet.link=unknown
  precondition(lateReceipt(wristPacket(2,unknownSet),&legacyWrist) && legacyWrist.unresolvedBarAttempts==1)
  // No silent history eviction at the explicit bound.
  var bounded=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:"linked-wrist",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  precondition(bounded.issueBarRequest(request))
  for _ in 1..<FighterWatchCapture.maxIssuedBarLinks {
   precondition(bounded.issueBarRequest(.init(id:UUID(),workoutId:"linked-wrist",exerciseId:"bench",setIndex:1,loadKg:30,lift:.bench,requestedAt:start+3_000)))
  }
  precondition(!bounded.issueBarRequest(requestB),"explicit cap rejects new request rather than evicting A")
  precondition(bounded.ingest(wristPacket(1,zero),now:start+10_000),"oldest issued request survives bound")
  print("Issued-link receipt continuity, no-lift acknowledgement, cancellation and identity bound tests passed.")
  var standaloneWrist=FighterWatchCapture(sessionId:wristID,mode:.wristMotion,workoutId:nil,profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start)
  standaloneWrist.stop(at:start+10_000,why:"ended-by-athlete")
  precondition(!standaloneWrist.requiresPacketReceipt && !standaloneWrist.command.requiresPacketReceipt && !standaloneWrist.acknowledgeHRTransfer(.init(sessionId:wristID,finalSequence:0)))
  // Native first-two display follows the same strict chronology as the phone.
  var measured=zero
  measured.reps=[.init(meanMps:0.4,peakMps:0.6,travelM:0.3,endS:1),.init(meanMps:0.5,peakMps:0.7,travelM:0.3,endS:2),.init(meanMps:0.9,peakMps:1.0,travelM:0.3,endS:3)]
  precondition(abs(measured.firstTwo!-0.45)<1e-9)
  measured.reps[0].endS=0;precondition(measured.firstTwo==nil)
  measured.reps[0].endS=1;measured.reps[2].endS=20;precondition(measured.firstTwo==nil)
  print("Linked wrist exact receipt, interrupted/empty distinction, restore and cancelled/standalone isolation passed.")
  // Ordinary Watch spacing is one unbroken stretch; a real absence is a gap.
  var steady=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"test",profileGeneration:"profile",exerciseId:nil,setIndex:nil,confirmedMaxBpm:180,startedAt:start)
  for (i,sec) in [1.0,6.2,11.3,16.9,29.5].enumerated(){precondition(steady.ingest(p(i+1,sec,120+i),now:start+40_000))}
  precondition(steady.trace().compactMap{$0["segment"] as? Int}==[0,0,0,0,1],"five-second readings are not gaps")
  // The phone app closed and reopened mid-workout: same capture, break counted, readings still accepted.
  steady.phoneRelaunched(at:start+45_000)
  precondition(steady.active && steady.interruptions==1 && steady.ingest(p(6,46,130),now:start+47_000),"a relaunch must not end the workout")
  steady.phoneRelaunched(at:start+FighterWatchCapture.maxDurationMs)
  precondition(!steady.active && steady.reason=="time-limit","the four-hour limit still ends it")
  // Live Fitness export is a separate one-time explicit completion, not ordinary HR capture.
  let fitnessID="com.optimalfighter.training.fitness."+String(repeating:"a",count:64)
  let finish=start+90_000.0
  var live=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"real",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start,fitnessSyncId:fitnessID)
  live.watchState="running"
  let original=live.command
  live.stop(at:finish,why:"workout-completed",fitnessCompleted:true)
  let closed=live.command
  precondition(closed.fitnessFinishAt==finish)
  precondition(FighterFitnessExport.mayFinish(bundle:FighterFitnessExport.watchBundle,command:closed,original:original,now:finish+1000),"explicit complete")
  precondition(!FighterFitnessExport.mayFinish(bundle:"com.optimalfighter.training.beta.watchkitapp",command:closed,original:original,now:finish+1000),"hard block beta")
  precondition(!FighterFitnessExport.mayFinish(bundle:FighterFitnessExport.watchBundle,command:closed,original:original,now:finish+30_000),"stale/disconnected completion")
  precondition(!FighterFitnessExport.mayFinish(bundle:FighterFitnessExport.watchBundle,command:closed,original:closed,now:finish+1000),"resend")
  var denied=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"real",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start,fitnessSyncId:fitnessID)
  denied.watchState="permission-error"
  denied.stop(at:finish,why:"workout-completed",fitnessCompleted:true)
  precondition(denied.fitnessFinishAt==nil,"permission denied")
  var early=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"real",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start,fitnessSyncId:fitnessID)
  early.watchState="running";early.stop(at:finish,why:"ended-by-athlete")
  precondition(early.fitnessFinishAt==nil,"early stop")
  var interrupted=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"real",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start,fitnessSyncId:fitnessID)
  interrupted.watchState="running";interrupted.phoneRelaunched(at:start+1000)
  interrupted.stop(at:finish,why:"workout-completed",fitnessCompleted:true)
  precondition(interrupted.interruptions==1 && interrupted.fitnessFinishAt==finish,"iOS closing the phone app does not break the Watch's own workout")
  var paused=FighterWatchCapture(sessionId:id,mode:.heartRate,workoutId:"real",profileGeneration:nil,exerciseId:nil,setIndex:nil,confirmedMaxBpm:nil,startedAt:start,fitnessSyncId:fitnessID)
  paused.phoneRelaunched(at:start+500)
  precondition(paused.ingest(FighterWatchPacket(sessionId:id,sequence:1,measuredAt:start+1000,kind:.state,state:"paused"),now:start+1000),"pause received")
  precondition(paused.ingest(FighterWatchPacket(sessionId:id,sequence:2,measuredAt:start+1100,kind:.state,state:"running"),now:start+1100),"resume received")
  paused.stop(at:finish,why:"workout-completed",fitnessCompleted:true)
  precondition(paused.fitnessFinishAt==nil,"a break on the Watch itself still blocks the save")
  let oldFile=try! JSONEncoder().encode(paused)
  var asOld=try! JSONSerialization.jsonObject(with:oldFile) as! [String:Any];asOld["phoneBreaks"]=nil
  precondition((try? JSONDecoder().decode(FighterWatchCapture.self,from:try! JSONSerialization.data(withJSONObject:asOld))) != nil,"a capture saved by build 6 still opens")
  // The gate opens even when HealthKit's running date lands a fraction before the start it was given.
  var gate=WatchHeartRateGate(sessionID:id,sessionStartMs:start)
  gate.beginSegment(atMs:start-0.4)
  if case .accepted(let first)=gate.record(bpm:91,startMs:start+4000,endMs:start+4000,receivedAtMs:start+4500,receivedAtUptimeMs:1000) {precondition(first.bpm==91 && first.segment==1,"first reading")} else {preconditionFailure("Watch gate stayed shut")}
  precondition(gate.record(bpm:90,startMs:start-2000,endMs:start-1000,receivedAtMs:start+4600,receivedAtUptimeMs:1100) == .ignoredDuplicateOrOld,"nothing from before the workout")
  let folder=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer{try? FileManager.default.removeItem(at:folder)}
  precondition(FighterFitnessExport.reserve(fitnessID,in:folder),"first durable reservation")
  precondition(!FighterFitnessExport.reserve(fitnessID,in:folder),"never retry same identity")
  precondition(!FighterFitnessExport.reserve("../bad",in:folder),"invalid identity")
  let rejected=FighterWristTrial.estimate([],id:UUID(),measuredAt:start)
  precondition(!rejected.accepted && rejected.valid,"missing motion must not generate estimate")
  print("Watch receipt guardrails and missing-motion rejection passed")
 }
}
