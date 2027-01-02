import Foundation
import SwiftUI
import HealthKit
import WatchConnectivity
import CoreMotion
import WatchKit

/// One set of bar speed at a time: readings in, reps out, a tap on the wrist when a rep is too slow.
@MainActor
final class FighterBarSpeed:ObservableObject {
    @Published var lift:FighterLift=FighterLift(rawValue:UserDefaults.standard.string(forKey:"FighterWatch.lift") ?? "") ?? .squat {
        didSet {UserDefaults.standard.set(lift.rawValue,forKey:"FighterWatch.lift")}
    }
    @Published var slowTap:Bool=UserDefaults.standard.object(forKey:"FighterWatch.diagnosticSlowTapOptIn") as? Bool ?? false {
        didSet {UserDefaults.standard.set(slowTap,forKey:"FighterWatch.diagnosticSlowTapOptIn")}
    }
    @Published private(set) var running=false
    @Published private(set) var ready=false
    @Published private(set) var reps:[FighterRep]=[]
    @Published private(set) var finished:FighterBarSet?
    @Published private(set) var note=""
    @Published private(set) var sensedSamples=0
    @Published private(set) var motionDetected=false
    @Published private(set) var sourceInterrupted=false
    private var lastSignalUpdate=0.0,lastProgressUpdate=0.0,movingSamples=0,peakAcceleration=0.0,validationOnly=false
    private var captureStartUptime=0.0,firstCallbackUptime:Double?,lastCallbackUptime:Double?
    private let manager=CMMotionManager()
    private var counter:FighterRepCounter?
    private var id=UUID(),startedAt=0.0,lastRepAt=0.0,lostSeen=0
    private var deliver:((FighterBarSet,FighterRepCounter?)->Void)?
    private var progress:((FighterBarSet)->Void)?
    private var link:FighterBarLink?
    private var now:Double{Date().timeIntervalSince1970*1000}
    /// How much slower the last rep was than the first, in per cent. Nil until there are two.
    var drop:Double? {
        guard reps.count>1,let first=reps.first,let last=reps.last else{return nil}
        return (1-last.meanMps/first.meanMps)*100
    }
    func start(link:FighterBarLink?=nil, validation:Bool=false, progress:((FighterBarSet)->Void)?=nil, _ deliver:@escaping (FighterBarSet,FighterRepCounter?)->Void) {
        guard !running else{return}
        guard manager.isDeviceMotionAvailable else{note="This Watch can't read movement.";return}
        self.link=link;self.progress=progress;self.deliver=deliver;if let link {lift=link.lift};counter=FighterRepCounter(lift:lift,recordSource:validation);id=UUID();startedAt=now;lastRepAt=now;lostSeen=0
        reps=[];finished=nil;ready=false;note="Get set. Stand still with the bar.";running=true
        validationOnly=validation;sensedSamples=0;motionDetected=false;sourceInterrupted=false;movingSamples=0;peakAcceleration=0;lastSignalUpdate=0;lastProgressUpdate=0
        captureStartUptime=ProcessInfo.processInfo.systemUptime;firstCallbackUptime=nil;lastCallbackUptime=nil
        manager.deviceMotionUpdateInterval=1/FighterRepCounter.rate
        let take:CMDeviceMotionHandler={[weak self] data,error in
            MainActor.assumeIsolated {if let data,error==nil {self?.take(data)} else {self?.invalidSource()}}
        }
        if CMMotionManager.availableAttitudeReferenceFrames().contains(.xArbitraryZVertical) {
            manager.startDeviceMotionUpdates(using:.xArbitraryZVertical,to:.main,withHandler:take)
        } else {manager.startDeviceMotionUpdates(to:.main,withHandler:take)}
    }
    private func take(_ d:CMDeviceMotion) {
        guard running,let counter else{return}
        let g=MotionVector(x:d.gravity.x,y:d.gravity.y,z:d.gravity.z),u=MotionVector(x:d.userAcceleration.x,y:d.userAcceleration.y,z:d.userAcceleration.z)
        let turn=MotionVector(x:d.rotationRate.x,y:d.rotationRate.y,z:d.rotationRate.z)
        guard g.finite,u.finite,turn.finite,g.norm>0.5 else{invalidSource();return}
        let arrival=ProcessInfo.processInfo.systemUptime
        if firstCallbackUptime==nil {firstCallbackUptime=arrival};lastCallbackUptime=arrival
        let vertical = -u.dot(g)/g.norm*9.80665
        counter.feed(t:d.timestamp,acceleration:vertical,rotation:turn.norm,gravity:MotionTilt(x:g.x/g.norm,y:g.y/g.norm,z:g.z/g.norm))
        noteSourceInterruption(counter)
        if validationOnly || link != nil {
            peakAcceleration=max(peakAcceleration,abs(vertical));if abs(vertical)>0.2 || turn.norm>0.5 {movingSamples += 1}
        }
        if validationOnly {
            if now-lastSignalUpdate>=300 {sensedSamples=counter.a.count;motionDetected=movingSamples>5;lastSignalUpdate=now}
        }
        if validationOnly {
            if now-lastProgressUpdate>=1500 {lastProgressUpdate=now;progress?(makeSet(counter,complete:false))}
        }
        if counter.ready != ready {
            // In the standalone validation, the initial READY stays latched
            // while the full stream is recording, even if the old counter loses its anchor.
            if !validationOnly || counter.ready {ready=counter.ready;if ready,reps.isEmpty {note="Ready. Lift.";tap(.start)}}
        }
        if counter.lost>lostSeen {
            lostSeen=counter.lost
            if validationOnly && counter.sourceGapCount==0 && counter.invalidSourceCount==0 {note="Motion recording continues."}
            else {note="Lost the reading. Finish on feel.";tap(.retry)}
        }
        if counter.reps != reps {
            let more=counter.reps.count>reps.count
            reps=counter.reps
            if more {
                lastRepAt=now
                if !validationOnly,!sourceInterrupted,slowTap,let drop,drop>=lift.stopPercent {note="Diagnostic slowdown "+String(Int(drop.rounded()))+"%. Use your own judgement.";strongTap()} else {note="";tap(.click)}
            }
            progress?(makeSet(counter,complete:false))
        }
        // Forgotten sets end themselves, so walking about is never counted for long.
        if now-lastRepAt>(reps.isEmpty ? 180_000:25_000) {end(confirmed:false)}
    }
    private func invalidSource(){
        guard running,let counter else{return}
        counter.noteInvalidSourceSample()
        noteSourceInterruption(counter)
    }
    private func noteSourceInterruption(_ counter:FighterRepCounter){
        guard !sourceInterrupted, counter.sourceGapCount>0 || counter.invalidSourceCount>0 || counter.lost>0 else{return}
        // The legacy anchor can fail with a continuous stream. Keep recording
        // for research, but do not display an athlete-facing speed or tap.
        sourceInterrupted=true
        if link != nil || validationOnly {progress?(makeSet(counter,complete:false))}
    }
    private func tap(_ kind:WKHapticType){WKInterfaceDevice.current().play(kind)}
    private func strongTap() {
        tap(.failure)
        Task{@MainActor in for _ in 0..<2 {try? await Task.sleep(nanoseconds:450_000_000);WKInterfaceDevice.current().play(.failure)}}
    }
    private func makeSet(_ counter:FighterRepCounter,complete:Bool)->FighterBarSet {
        var set=FighterBarSet(id:id,lift:counter.lift,startedAt:startedAt,endedAt:max(startedAt+1,now),reps:Array(counter.reps.prefix(FighterBarSet.maxReps)),lost:counter.lost,link:link,complete:complete)
        if validationOnly || link != nil {
            // Capture integrity applies to linked sets too. Keep only bounded
            // aggregate evidence; never infer a missing beginning or end.
            let sourceComplete:Bool? = complete ? completeSource(counter) : (counter.sourceGapCount>0 || counter.invalidSourceCount>0 ? false:nil)
            set.motionEvidence=FighterMotionEvidence(sampleCount:counter.a.count,movingSamples:min(movingSamples,counter.a.count),peakAcceleration:min(200,peakAcceleration),sourceComplete:sourceComplete,sourceGapCount:counter.sourceGapCount,anchorLossCount:counter.anchorLossCount)
        }
        return set
    }
    private func completeSource(_ counter:FighterRepCounter)->Bool {
        guard counter.continuousSourceComplete, let first=firstCallbackUptime, let last=lastCallbackUptime else{return false}
        let end=ProcessInfo.processInfo.systemUptime
        // Refuse a missing beginning/end, not only holes between samples.
        return first>=captureStartUptime && first-captureStartUptime<=1 && end>=last && end-last<=1
    }
    func end(confirmed:Bool=true) {
        guard running,let counter else{return}
        manager.stopDeviceMotionUpdates();running=false;ready=false
        var set=makeSet(counter,complete:confirmed)
        if validationOnly && link==nil && confirmed && set.motionEvidence?.sourceComplete==true {set.filteredCandidates=FighterFilteredMotion.candidates(acceleration:counter.a,rotation:counter.rot,gravity:counter.g,lift:counter.lift)}
        finished=set;note=confirmed ? (set.reps.isEmpty ? (validationOnly && movingSamples>5 ? "Motion captured; reps not confirmed.":"No reps counted."):"") : "Set was not explicitly ended. No diagnostic mean.";tap(.stop);deliver?(set,counter);self.counter=nil
    }
    /// The Watch counted something that wasn't a rep, such as putting the bar back.
    func removeLast() {
        guard !running,var set=finished,!set.reps.isEmpty else{return}
        set.reps.removeLast();set.edited=true;reps=set.reps;finished=set;deliver?(set,nil)
    }
    func cancel() {
        if running {manager.stopDeviceMotionUpdates()}
        running=false;ready=false;counter=nil;reps=[];finished=nil;note="";link=nil;progress=nil
    }
}

@MainActor
final class FighterWatchTransport:NSObject,ObservableObject,WCSessionDelegate,WatchDiagnosticMirrorSink {
    @Published private(set) var command:FighterWatchCommand?
    @Published private(set) var status="Start a capture on your iPhone first."
    @Published private(set) var localActive=false
    let bar=FighterBarSpeed()
    @Published private(set) var completedValidationLifts:[FighterLift]=[]
    var isValidation:Bool {FighterBarRawPolicy.watchTest(bundle:Bundle.main.bundleIdentifier,command:command)}
    var nextValidationLift:FighterLift? {[FighterLift.bench,.squat,.trapBar].first{!completedValidationLifts.contains($0)}}
    private var sequence=0
    private var retry:Task<Void,Never>?
    private var segmentBase=0
    private var watchWorkoutId:UUID?
    private var now:Double{Date().timeIntervalSince1970*1000}
    override init(){super.init()
        if WCSession.isSupported(){WCSession.default.delegate=self;WCSession.default.activate();receive(WCSession.default.receivedApplicationContext)}
    }
    private func receive(_ dictionary:[String:Any]){
        if dictionary["fighterWatchClear"] as? Bool==true {
            if let old=command {UserDefaults.standard.set(old.sessionId.uuidString,forKey:"FighterWatch.closedCapture")}
            stopLocal();command=nil;status="Start a capture on your iPhone first.";return
        }
        guard let data=dictionary["fighterWatchCommand"] as? Data,data.count<2048,
              let incoming=try? JSONDecoder().decode(FighterWatchCommand.self,from:data),incoming.valid(now:now) else{return}
        if let current=command,current.sessionId==incoming.sessionId {
            // Delayed active commands cannot restart a stopped session.
            guard current.active else {
                if !incoming.active {resendHRAcknowledgement(incoming)}
                return
            }
            if incoming.active && (incoming.barRevision ?? 0) < (current.barRevision ?? 0) {return}
            if incoming.active && incoming.barRequest != current.barRequest {
                // Superseding an uncancelled in-progress set preserves explicit interruption under its old link.
                // An explicit cancellation (nil request) remains a deliberate discard.
                if incoming.barRequest != nil && bar.running && current.requiresPacketReceipt {bar.end(confirmed:false)}
                bar.cancel()
                if let request=incoming.barRequest {bar.lift=request.lift;status="Linked set requested on iPhone."}
            }
            // Before ending a linked wrist command, emit an explicit interrupted set if one was in progress.
            // Its post-stop packet becomes a withheld receipt, never a completed training set.
            if !incoming.active && current.requiresPacketReceipt && current.barRequest != nil && bar.running {bar.end(confirmed:false)}
            command=incoming
            if !incoming.active {
                if bar.running {bar.cancel()}
                UserDefaults.standard.set(incoming.sessionId.uuidString,forKey:"FighterWatch.closedCapture")
                if localActive && FighterFitnessExport.mayFinish(bundle:Bundle.main.bundleIdentifier,command:incoming,original:current,now:now),
                   let identity=incoming.fitnessSyncId, WatchWorkoutDiagnostic.shared.finishAuthorizedWorkout(identity) {
                    localActive=false;watchWorkoutId=nil;status="Completed workout: finishing on Watch. See result below."
                } else {stopLocal();status="Capture stopped on iPhone. No new Fitness export."}
                // The command is inactive and local HR generation has ended. Include the final sequence,
                // so the phone can wait for queued packets instead of guessing from silence.
                if incoming.requiresPacketReceipt {
                    let defaults=UserDefaults.standard
                    defaults.set(incoming.sessionId.uuidString,forKey:"FighterWatch.hrAckSession")
                    defaults.set(sequence,forKey:"FighterWatch.hrAckSequence")
                    resendHRAcknowledgement(incoming)
                }
            }
            return
        }
        if !incoming.active {
            // A restarted companion may retry only an acknowledgement it already persisted.
            resendHRAcknowledgement(incoming);return
        }
        guard !localActive,!bar.running,WatchWorkoutDiagnostic.shared.phase.permitsStart else{
            status="End the previous capture before accepting another."
            // The last one may only be closing down. Look again shortly rather than leave the athlete to restart the app.
            retry?.cancel();retry=Task{@MainActor [weak self] in
                try? await Task.sleep(nanoseconds:2_000_000_000)
                guard !Task.isCancelled,let self,!self.localActive else{return}
                self.receive(WCSession.default.receivedApplicationContext)
            }
            return
        }
        guard incoming.active, UserDefaults.standard.string(forKey:"FighterWatch.closedCapture") != incoming.sessionId.uuidString else{return}
        command=incoming
        let defaultsForValidation=UserDefaults.standard
        if defaultsForValidation.string(forKey:"FighterWatch.validationSession") != incoming.sessionId.uuidString {
            defaultsForValidation.set(incoming.sessionId.uuidString,forKey:"FighterWatch.validationSession");defaultsForValidation.removeObject(forKey:"FighterWatch.validationLifts");bar.cancel()
        }
        completedValidationLifts=(defaultsForValidation.stringArray(forKey:"FighterWatch.validationLifts") ?? []).compactMap{FighterLift(rawValue:$0)}
        if let request=incoming.barRequest {bar.lift=request.lift}
        let defaults=UserDefaults.standard
        let saved=defaults.string(forKey:"FighterWatch.capture")
        sequence=saved==incoming.sessionId.uuidString ? defaults.integer(forKey:"FighterWatch.sequence"):0
        defaults.set(incoming.sessionId.uuidString,forKey:"FighterWatch.capture")
        defaults.set(sequence,forKey:"FighterWatch.sequence")
        segmentBase=sequence+1
        status="Capture requested. Start it explicitly on this Watch."
    }
    private func resendHRAcknowledgement(_ incoming:FighterWatchCommand){
        let defaults=UserDefaults.standard
        guard incoming.requiresPacketReceipt,!incoming.active,
              defaults.string(forKey:"FighterWatch.hrAckSession")==incoming.sessionId.uuidString,
              WCSession.isSupported(),
              let data=try? JSONEncoder().encode(FighterWatchHRTransferAck(sessionId:incoming.sessionId,finalSequence:defaults.integer(forKey:"FighterWatch.hrAckSequence"))) else{return}
        let w=WCSession.default,packet=["fighterWatchHRTransferAck":data]
        guard w.activationState == .activated else{return}
        if w.isReachable {w.sendMessage(packet,replyHandler:nil,errorHandler:nil)}
        if w.outstandingUserInfoTransfers.count<512 {w.transferUserInfo(packet)}
    }
    private func send(_ kind:FighterWatchPacket.Kind,at:Double,bpm:Int?=nil,segment:Int?=nil,state:String?=nil,barSet:FighterBarSet?=nil){
        guard let c=command,c.active,at>=c.startedAt,sequence<120_000,WCSession.isSupported() else{return}
        sequence+=1;UserDefaults.standard.set(sequence,forKey:"FighterWatch.sequence")
        let p=FighterWatchPacket(sessionId:c.sessionId,sequence:sequence,measuredAt:at,kind:kind,bpm:bpm,segment:segment,state:state,barSet:barSet)
        guard let data=try? JSONEncoder().encode(p) else{return}
        let w=WCSession.default,packet=["fighterWatchPacket":data]
        guard w.activationState == .activated else{return}
        if w.isReachable {w.sendMessage(packet,replyHandler:nil,errorHandler:nil)}
        // Same receipt may arrive twice; iPhone rejects duplicate sequence IDs.
        // If queue is full, timestamps/coverage reveal missing data.
        if w.outstandingUserInfoTransfers.count<512 {w.transferUserInfo(packet)}
    }
    func begin(){
        guard let c=command,c.active,c.valid(now:now),!localActive,UserDefaults.standard.string(forKey:"FighterWatch.closedCapture") != c.sessionId.uuidString else{return}
        localActive=true;segmentBase=sequence+1
        if c.mode == .heartRate {
            WatchWorkoutDiagnostic.shared.configureMirror(self)
            WatchWorkoutDiagnostic.shared.configureFitness(c.fitnessSyncId)
            send(.state,at:now,state:"starting")
            WatchWorkoutDiagnostic.shared.start()
            status=c.fitnessSyncId != nil ? "Starting live workout. Fitness save only after you finish on iPhone.":"Starting Watch HR capture. Allow Health access."
        } else {
            // A workout session keeps the readings coming with the wrist down. It is thrown away at the end, and its heart
            // rate stays on the Watch: the strap or nothing records heart rate on the phone.
            WatchWorkoutDiagnostic.shared.configureMirror(nil)
            WatchWorkoutDiagnostic.shared.configureFitness(nil)
            WatchWorkoutDiagnostic.shared.start()
            status="Starting Watch motion session…";send(.state,at:now,state:"starting")
        }
    }
    func motionPhaseChanged(_ phase:WatchWorkoutDiagnostic.Phase){
        guard localActive,command?.mode == .wristMotion else{return}
        if phase == .running {send(.state,at:now,state:"motion-ready");status="Ready. Pick the lift and start the set."}
        else if phase == .error || phase == .unavailable {if bar.running {bar.end(confirmed:false)};send(.state,at:now,state:"error");localActive=false;status="Motion session could not start. End the interrupted test and retry."}
        else if phase == .paused {if bar.running {bar.end(confirmed:false)};send(.state,at:now,state:"paused");status="Watch session paused. Set interrupted."}
    }
    func stopLocal(){
        if bar.running {bar.end(confirmed:false)}
        if localActive {
            if command?.mode != .heartRate {send(.state,at:now,state:"ended")}
            WatchWorkoutDiagnostic.shared.stop()
        }
        if let c=command{UserDefaults.standard.set(c.sessionId.uuidString,forKey:"FighterWatch.closedCapture")}
        localActive=false;watchWorkoutId=nil
    }
    func attach(session:HKWorkoutSession,workoutID:UUID){
        guard localActive,command?.mode == .heartRate,watchWorkoutId==nil else{return}
        watchWorkoutId=workoutID;send(.state,at:now,state:"running")
    }
    func observe(_ packet:WatchHeartRatePacket,session:HKWorkoutSession){
        guard localActive,command?.mode == .heartRate,watchWorkoutId==packet.sessionID else{return}
        let bpm=Int(packet.bpm.rounded())
        guard (25...250).contains(bpm) else{return}
        send(.heartRate,at:packet.endMs,bpm:bpm,segment:segmentBase+packet.segment)
    }
    func received(_ messages:[Data],from session:HKWorkoutSession){}
    func transportDisconnected(session:HKWorkoutSession){}
    func detach(){
        if bar.running {bar.end(confirmed:false)}
        if localActive,command?.mode == .heartRate {send(.state,at:now,state:"ended")}
        if let c=command{UserDefaults.standard.set(c.sessionId.uuidString,forKey:"FighterWatch.closedCapture")}
        localActive=false;watchWorkoutId=nil
    }
    func startSet(){
        guard localActive,command?.active==true else{return}
        guard WatchWorkoutDiagnostic.shared.phase == .running else{status="Wait for Watch to be ready before starting the set.";return}
        let request=command?.barRequest
        if let request {
            guard request.valid, now-request.requestedAt<=120_000, now>=request.requestedAt-2_000, bar.finished?.link != request else {
                status="Set request expired or completed. Start a new linked set on iPhone.";return
            }
        }
        if isValidation {guard let lift=nextValidationLift else{return};bar.lift=lift;bar.slowTap=false}
        bar.start(link:request,validation:isValidation,progress:{[weak self] set in self?.send(.barSet,at:min(self?.now ?? set.endedAt,set.endedAt),barSet:set)}) {[weak self] set,counter in self?.deliver(set,counter)}
    }
    private func deliver(_ set:FighterBarSet,_ counter:FighterRepCounter?){
        if isValidation,set.complete==true,set.lift==nextValidationLift {completedValidationLifts.append(set.lift);UserDefaults.standard.set(completedValidationLifts.map(\.rawValue),forKey:"FighterWatch.validationLifts")}
        send(.barSet,at:min(now,set.endedAt),barSet:set)
        // The raw readings go as a file, once, so the sums can be checked and put right without lifting the set again.
        guard isValidation,set.link==nil,let counter,let c=command,WCSession.default.activationState == .activated,
              let data=try? JSONEncoder().encode(FighterBarRaw(set:set,counter:counter)) else{return}
        let file=FileManager.default.temporaryDirectory.appendingPathComponent("bar-"+set.id.uuidString+".json")
        guard (try? data.write(to:file,options:.atomic)) != nil else{return}
        WCSession.default.transferFile(file,metadata:["fighterBarSet":true,"sessionId":c.sessionId.uuidString])
    }
    nonisolated func session(_ session:WCSession,didFinish fileTransfer:WCSessionFileTransfer,error:Error?){
        if error==nil {try? FileManager.default.removeItem(at:fileTransfer.file.fileURL)}
    }
    nonisolated func session(_ session:WCSession,activationDidCompleteWith activationState:WCSessionActivationState,error:Error?){Task{@MainActor in self.receive(session.receivedApplicationContext)}}
    nonisolated func session(_ session:WCSession,didReceiveApplicationContext applicationContext:[String:Any]){Task{@MainActor in self.receive(applicationContext)}}
    nonisolated func session(_ session:WCSession,didReceiveMessage message:[String:Any]){Task{@MainActor in self.receive(message)}}
}
/// Big enough to read with a bar on your back.
struct FighterSetView:View{
    @ObservedObject var bar:FighterBarSpeed
    var body:some View{
        VStack(spacing:4){
            Text(bar.lift.name).font(.body)
            if bar.sourceInterrupted {Text("NO USABLE SPEED").font(.headline);Text("\(bar.reps.count) detected").font(.caption)}
            else if let last=bar.reps.last {
                Text("WRIST ESTIMATE · TEST").font(.caption2)
                Text(String(format:"%.2f",last.meanMps)).font(.system(size:52,weight:.bold,design:.rounded)).minimumScaleFactor(0.7)
                Text("Rep \(bar.reps.count)"+(bar.drop.map{d in d>=0.5 ? " · \(Int(d.rounded()))% slower":" · holding"} ?? " · m/s")).font(.body)
            } else {Text(bar.ready ? "READY":"HOLD STILL").font(.system(size:28,weight:.bold,design:.rounded))}
            if bar.sensedSamples>0 {Text(bar.motionDetected ? "MOTION DETECTED":"Receiving motion data").font(.caption).foregroundColor(bar.motionDetected ? Color.green:Color.secondary);Text("\(bar.sensedSamples) samples").font(.caption2)}
            if !bar.note.isEmpty {Text(bar.note).font(.body).multilineTextAlignment(.center)}
            Button("END SET"){bar.end()}.tint(.red)
        }.padding(3)
    }
}
struct FighterSetPicker:View{
    @ObservedObject var bar:FighterBarSpeed
    let link:FighterBarLink?
    let validation:Bool
    let nextValidationLift:FighterLift?
    let start:()->Void
    var body:some View{
        VStack(spacing:8){
            if let set=bar.finished {
                Text(set.lift.name+": \(set.reps.count) "+(set.reps.count==1 ? "rep":"reps")).font(.headline)
                if validation,let evidence=set.motionEvidence {Text("\(evidence.sampleCount) motion samples").font(.caption2)}
                if validation,let candidates=set.filteredCandidates {Text("\(candidates.count) experimental reps").font(.caption2)}
                if set.complete != true || set.motionEvidence?.sourceComplete == false || (set.motionEvidence?.sourceGapCount ?? 0)>0 || set.lost>0 {
                    Text("No usable speed reading").font(.body)
                } else {
                    if let first=set.firstTwo {Text(String(format:"%.2f m/s, first two detected · test",first)).font(.body)}
                    // The historical two-fastest benchmark stays in iPhone history only. New Watch sets show first two detected.
                }
                if !validation && !set.reps.isEmpty {Button("TAKE OFF LAST REP"){bar.removeLast()}}
            }
            if let link {
                let setNumber = link.setIndex + 1
                let loadText = String(format:"%g",link.loadKg)
                let title = "\(link.lift.name) · Set \(setNumber) · \(loadText) kg"
                Text(title).font(.headline)
                if bar.finished?.link == link {Text("Set sent to your iPhone").font(.caption2)}
                else {Button("START LINKED SET"){start()}.tint(.green)}
            } else if validation {
                if let lift=nextValidationLift {Button("START "+lift.name.uppercased()){start()}.tint(.green)}
                else {Text("All three tests recorded. Export on your iPhone.").font(.headline)}
            } else {
                Picker("Lift",selection:$bar.lift){ForEach(FighterLift.allCases){Text($0.name).tag($0)}}.pickerStyle(.navigationLink)
                Button("START SET"){start()}.tint(.green)
            }
            if !validation {Toggle("Diagnostic slowdown tap (optional)",isOn:$bar.slowTap).font(.body)}
            Text("Pause for a moment at the top of each rep. Test reading from your wrist.").font(.footnote)
            if !bar.note.isEmpty {Text(bar.note).font(.footnote)}
        }
    }
}
struct FighterWatchDashboard:View{
    @StateObject private var transport=FighterWatchTransport()
    @ObservedObject private var diagnostic=WatchWorkoutDiagnostic.shared
    var body:some View{FighterWatchHome(transport:transport,bar:transport.bar).onChange(of:diagnostic.phase){_,phase in transport.motionPhaseChanged(phase)}}
}
struct FighterWatchHome:View{
    @ObservedObject var transport:FighterWatchTransport
    @ObservedObject var bar:FighterBarSpeed
    @ObservedObject private var diagnostic=WatchWorkoutDiagnostic.shared
    var body:some View{
        if bar.running {FighterSetView(bar:bar)} else {
        NavigationStack{ScrollView {
            VStack(spacing:8){
                Text("Fighter").font(.headline)
                Text(transport.status).font(.footnote)
                Text(diagnostic.message).font(.caption2)
                if let command=transport.command,command.active {
                    if command.mode == .heartRate {
                        Text(diagnostic.phase.title).font(.footnote)
                        if let p=diagnostic.gate?.latest,Date().timeIntervalSince1970*1000-p.endMs<10_000,diagnostic.phase == .running {Text("\(Int(p.bpm.rounded())) bpm").font(.title2)}
                        else {Text("No fresh HR").font(.footnote)}
                    }
                    if !transport.localActive {
                        Button(command.mode == .heartRate ? (command.fitnessSyncId != nil ? "START LIVE WORKOUT":"START WATCH HR"):"START BAR SPEED"){transport.begin()}
                        if command.fitnessSyncId != nil {Text("Finish the real session on iPhone to save it. STOP here discards the Fitness export.").font(.caption2)}
                    } else if diagnostic.phase == .running {
                        FighterSetPicker(bar:bar,link:command.barRequest,validation:transport.isValidation,nextValidationLift:transport.nextValidationLift){transport.startSet()}
                    } else {Text(diagnostic.phase.title).font(.body)}
                    Button("STOP"){transport.stopLocal()}
                }
                if diagnostic.phase.permitsStart,!transport.localActive {Button("END INTERRUPTED TEST"){diagnostic.recoverInterruptedDiagnostic()}}
            }.padding(3)
        }}
        }
    }
}
@main struct FighterWatchApp:App{var body:some Scene{WindowGroup{FighterWatchDashboard()}}}
