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
  precondition(interrupted.fitnessFinishAt==nil,"interrupted capture")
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
