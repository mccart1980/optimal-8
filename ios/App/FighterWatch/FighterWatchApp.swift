import Foundation
import SwiftUI
import HealthKit
import WatchConnectivity
import CoreMotion

@MainActor
final class FighterWatchTransport:NSObject,ObservableObject,WCSessionDelegate,WatchDiagnosticMirrorSink {
    @Published private(set) var command:FighterWatchCommand?
    @Published private(set) var status="Start a capture on your iPhone first."
    @Published private(set) var motionRunning=false
    @Published private(set) var motionResult:FighterWristResult?
    private let manager=CMMotionManager()
    private var samples:[FighterMotionSample]=[]
    private var trialId:UUID?
    private var sampleEpoch:Double?
    private var sequence=0
    private var localActive=false
    private var motionDeadline:Task<Void,Never>?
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
            guard current.active else { return }
            command=incoming
            if !incoming.active {
                UserDefaults.standard.set(incoming.sessionId.uuidString,forKey:"FighterWatch.closedCapture")
                if localActive && FighterFitnessExport.mayFinish(bundle:Bundle.main.bundleIdentifier,command:incoming,original:current,now:now),
                   let identity=incoming.fitnessSyncId, WatchWorkoutDiagnostic.shared.finishAuthorizedWorkout(identity) {
                    localActive=false;watchWorkoutId=nil;status="Completed workout: finishing on Watch. See result below."
                } else {stopLocal();status="Capture stopped on iPhone. No new Fitness export."}
            }
            return
        }
        guard !localActive,!motionRunning,(incoming.mode == .wristMotion || WatchWorkoutDiagnostic.shared.phase.permitsStart) else{
            status="End the previous capture before accepting another.";return
        }
        guard incoming.active, UserDefaults.standard.string(forKey:"FighterWatch.closedCapture") != incoming.sessionId.uuidString else{return}
        command=incoming
        let defaults=UserDefaults.standard
        let saved=defaults.string(forKey:"FighterWatch.capture")
        sequence=saved==incoming.sessionId.uuidString ? defaults.integer(forKey:"FighterWatch.sequence"):0
        defaults.set(incoming.sessionId.uuidString,forKey:"FighterWatch.capture")
        defaults.set(sequence,forKey:"FighterWatch.sequence")
        segmentBase=sequence+1
        status="Capture requested. Start it explicitly on this Watch."
    }
    private func send(_ kind:FighterWatchPacket.Kind,at:Double,bpm:Int?=nil,segment:Int?=nil,wrist:FighterWristResult?=nil,state:String?=nil){
        guard let c=command,c.active,at>=c.startedAt,sequence<120_000,WCSession.isSupported() else{return}
        sequence+=1;UserDefaults.standard.set(sequence,forKey:"FighterWatch.sequence")
        let p=FighterWatchPacket(sessionId:c.sessionId,sequence:sequence,measuredAt:at,kind:kind,bpm:bpm,segment:segment,wrist:wrist,state:state)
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
            send(.state,at:now,state:"motion-ready");status="Motion-only diagnostic. No heart-rate recording started."
        }
    }
    func stopLocal(){
        motionDeadline?.cancel();motionDeadline=nil
        if motionRunning {manager.stopDeviceMotionUpdates();motionRunning=false;trialId=nil;samples=[]}
        if localActive {
            if command?.mode == .heartRate {WatchWorkoutDiagnostic.shared.stop()}
            else {send(.state,at:now,state:"ended")}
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
        if localActive,command?.mode == .heartRate {send(.state,at:now,state:"ended")}
        if let c=command{UserDefaults.standard.set(c.sessionId.uuidString,forKey:"FighterWatch.closedCapture")}
        localActive=false;watchWorkoutId=nil
    }
    func startMotion(){
        guard localActive,command?.active==true,!motionRunning else{return}
        let id=UUID();trialId=id;samples=[];sampleEpoch=nil;motionResult=nil
        guard manager.isDeviceMotionAvailable,CMMotionManager.availableAttitudeReferenceFrames().contains(.xArbitraryZVertical) else{
            let rejected=FighterWristTrial.estimate([],id:id,measuredAt:now);motionResult=rejected;send(.wrist,at:rejected.measuredAt,wrist:rejected);return
        }
        motionRunning=true;manager.deviceMotionUpdateInterval=0.02
        status="Hold still at bottom, then lift once, then hold at top. Trial ends in 6 seconds."
        manager.startDeviceMotionUpdates(using:.xArbitraryZVertical,to:.main){[weak self] data,error in
            Task{@MainActor in
                guard let self,self.motionRunning,self.trialId==id else{return}
                guard error==nil,let d=data else{self.finishMotion(forceReject:true);return}
                let gravity=MotionVector(x:d.gravity.x,y:d.gravity.y,z:d.gravity.z)
                let a=MotionVector(x:d.userAcceleration.x,y:d.userAcceleration.y,z:d.userAcceleration.z)
                let rot=MotionVector(x:d.rotationRate.x,y:d.rotationRate.y,z:d.rotationRate.z)
                guard gravity.finite,a.finite,rot.finite,(0.85...1.15).contains(gravity.norm),self.samples.count<1000 else{self.finishMotion(forceReject:true);return}
                let vertical = -a.dot(gravity)/gravity.norm*9.80665
                let lateral=sqrt(max(0,pow(a.norm*9.80665,2)-pow(vertical,2)))
                if self.sampleEpoch==nil {self.sampleEpoch=self.now-(ProcessInfo.processInfo.systemUptime-d.timestamp)*1000}
                self.samples.append(.init(t:d.timestamp,vertical:vertical,lateral:lateral,rotation:rot.norm))
            }
        }
        motionDeadline=Task{@MainActor [weak self] in
            try? await Task.sleep(nanoseconds:6_000_000_000)
            guard !Task.isCancelled,let self,self.trialId==id else{return};self.finishMotion()
        }
    }
    private func finishMotion(forceReject:Bool=false){
        guard let id=trialId,motionRunning else{return}
        motionRunning=false;trialId=nil;manager.stopDeviceMotionUpdates();motionDeadline?.cancel();motionDeadline=nil
        let timestamp=sampleEpoch ?? now
        let result=FighterWristTrial.estimate(forceReject ? []:samples,id:id,measuredAt:timestamp)
        samples=[];motionResult=result
        status=result.reason
        send(.wrist,at:timestamp,wrist:result)
    }
    nonisolated func session(_ session:WCSession,activationDidCompleteWith activationState:WCSessionActivationState,error:Error?){Task{@MainActor in self.receive(session.receivedApplicationContext)}}
    nonisolated func session(_ session:WCSession,didReceiveApplicationContext applicationContext:[String:Any]){Task{@MainActor in self.receive(applicationContext)}}
    nonisolated func session(_ session:WCSession,didReceiveMessage message:[String:Any]){Task{@MainActor in self.receive(message)}}
}
struct FighterWatchDashboard:View{
    @StateObject private var transport=FighterWatchTransport()
    @ObservedObject private var diagnostic=WatchWorkoutDiagnostic.shared
    var body:some View{
        ScrollView {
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
                    Button(command.mode == .heartRate ? (command.fitnessSyncId != nil ? "START LIVE WORKOUT":"START WATCH HR"):"START MOTION"){transport.begin()}
                    if command.fitnessSyncId != nil {Text("Finish the real session on iPhone to save it. STOP here discards the Fitness export.").font(.caption2)}
                    Button("WRIST TRIAL"){transport.startMotion()}.disabled(transport.motionRunning)
                    Text("Wrist estimate, not measured bar speed.").font(.caption2)
                    if let r=transport.motionResult {
                        if r.accepted,let m=r.meanMps{Text(String(format:"Wrist mean %.2f m/s",m))}
                        else{Text(r.reason)}
                    }
                    Button("STOP"){transport.stopLocal()}
                }
                if diagnostic.phase.permitsStart {Button("END INTERRUPTED TEST"){diagnostic.recoverInterruptedDiagnostic()}}
            }
        }.padding(3)
    }
}
@main struct FighterWatchApp:App{var body:some Scene{WindowGroup{FighterWatchDashboard()}}}
