import SwiftUI
import Foundation
import WatchConnectivity

// An independent paired-device UWB diagnostic, not the HR workout mirror.
// No session or WC token exchange until user explicitly arms both devices.
// No HealthKit calls, no production data, no use of applicationContext or
// transferUserInfo (which can buffer old messages). Interactive only.
@MainActor
final class PairedRangeDiagnostic: NSObject, ObservableObject, WCSessionDelegate {
    @Published private(set) var status="Idle. Select a mode and arm both devices."
    @Published private(set) var reachable=false
    @Published private(set) var phase="idle"
    @Published var mode:RangePairMessage.Mode = .standard
    private var phone=PhoneRangeConsent()
    private var watch=WatchRangeConsent()
    private var diagnostic=NearbyRangeDiagnostic()
    private var wc:WCSession?
    private var generation=0
    private var expiry:DispatchWorkItem?
    private var activeTrial:UUID?
    private var localMode:RangePairMessage.Mode?
    private var now:Double{ProcessInfo.processInfo.systemUptime*1000}
    var supportsStandard:Bool{NearbyRangeDiagnostic.supportsStandard}
    var supportsExtended:Bool{NearbyRangeDiagnostic.supportsExtended}
    var ledger:RangeObservationLedger?{diagnostic.ledger}

    override init(){
        super.init()
        configureDiagnostic()
    }
    private func configureDiagnostic(){
        diagnostic.onChanged={[weak self] in
            guard let self=self else{return}
            self.objectWillChange.send()
            if self.phase != "idle",let ledger=self.diagnostic.ledger,!ledger.active {
                self.stop(reason:"Native range trial ended: "+(ledger.endReason ?? "unavailable"))
            }
        }
    }
    func arm(){
        guard phase=="idle",WCSession.isSupported(),supportsStandard,mode != .extended || supportsExtended else {
            status="Selected ranging mode is unsupported or already active.";return
        }
        let ok:Bool
        #if os(iOS)
        ok=phone.arm(mode:mode,now:now)
        #else
        ok=watch.arm(mode:mode,now:now)
        #endif
        guard ok else{return}
        diagnostic=NearbyRangeDiagnostic();configureDiagnostic()
        generation+=1;localMode=mode;phase="armed";status="Armed for 60 seconds. Open and arm the paired device."
        let session=WCSession.default;wc=session;session.delegate=self
        session.activate()
        reachable=session.activationState == .activated && session.isReachable
        armTimeout(seconds:60)
    }
    private func armTimeout(seconds:Double){
        expiry?.cancel()
        let gen=generation
        let item=DispatchWorkItem{[weak self] in
            guard let self=self,self.generation==gen,self.phase != "idle" else{return}
            self.stop(reason:"Trial or arm time limit.")
        }
        expiry=item;DispatchQueue.main.asyncAfter(deadline:.now()+seconds,execute:item)
    }
    private func request(_ msg:RangePairMessage,then handler:@escaping(RangePairMessage)->Void){
        guard let wc,wc.activationState == .activated,wc.isReachable,let bytes=msg.encoded() else{stop(reason:"Paired device unavailable.");return}
        let gen=generation
        wc.sendMessageData(bytes,replyHandler:{[weak self] data in
            Task{@MainActor in
                guard let self=self,self.generation==gen,self.phase != "idle" else{return}
                guard let response=RangePairMessage.decode(data),response.kind != .reject else{self.stop(reason:"Peer declined or reply invalid. Re-arm both.");return}
                handler(response)
            }
        },errorHandler:{[weak self] _ in
            Task{@MainActor in
                guard let self=self,self.generation==gen else{return}
                self.stop(reason:"Paired interaction interrupted. Re-arm both.")
            }
        })
    }
    #if os(iOS)
    func beginPhoneTrial(){
        guard phase=="armed",reachable,let msg=phone.probe(now:now) else{return}
        guard wc?.isPaired == true,wc?.isWatchAppInstalled == true else{stop(reason:"Paired Watch proof app unavailable.");return}
        activeTrial=msg.trialID;phase="handshake";status="Waiting for explicit Watch approval…"
        request(msg){[weak self] ready in
            guard let self=self,let offer=self.phone.ready(ready,now:self.now) else{self?.stop(reason:"Watch approval did not match this trial.");return}
            self.request(offer){[weak self] accepted in
                guard let self=self,self.phone.accept(accepted,now:self.now),let remoteToken=accepted.token else{self?.stop(reason:"Watch token did not match this trial.");return}
                do {
                    let token=try self.diagnostic.begin(trialID:accepted.trialID,mode:self.localMode == .extended ? .extended : .standard,explicitConsent:true)
                    try self.diagnostic.receivePeerToken(remoteToken,trialID:accepted.trialID,verifiedPeer:true)
                    self.request(accepted.response(.start,token:token)){[weak self] ack in
                        guard let self=self,self.phone.acknowledge(ack,now:self.now) else{self?.stop(reason:"Watch acknowledgement invalid.");return}
                        self.phase="running";self.status="Ranging trial started. Receipt distance only; no physical accuracy established."
                        self.armTimeout(seconds:120)
                    }
                }catch{self.stop(reason:"Nearby Interaction unavailable. Re-arm both in a supported mode.")}
            }
        }
    }
    #endif

    func stop(reason:String="Stopped by user.",notify:Bool=true){
        expiry?.cancel();expiry=nil;generation+=1
        #if os(iOS)
        let end=phone.stopMessage();phone.reset()
        #else
        let end=watch.stopMessage();watch.reset()
        #endif
        // Try interactive stop only. If peer unreachable, both scopes expire
        // independently. Do not enqueue a delayed stop for a future trial.
        if notify,let end,let data=end.encoded(),let wc,wc.activationState == .activated,wc.isReachable {
            wc.sendMessageData(data,replyHandler:nil,errorHandler:nil)
        }
        activeTrial=nil;localMode=nil;phase="idle";diagnostic.stop(reason:"paired-trial-ended");status=reason
    }
    private func handle(_ data:Data,reply:@escaping(Data)->Void){
        guard let m=RangePairMessage.decode(data) else{reply(Data());return}
        let reject={reply(m.response(.reject).encoded() ?? Data())}
        guard let wc,wc.activationState == .activated,phase != "idle" else{reject();return}
        if m.kind == .stop {
            #if os(iOS)
            let matches=phone.matches(m)
            #else
            let matches=watch.matches(m)
            #endif
            guard matches else{reject();return}
            reply(m.response(.ack).encoded() ?? Data())
            stop(reason:"Paired device ended the trial.",notify:false);return
        }
        #if os(watchOS)
        switch m.kind {
        case .probe:
            guard phase=="armed",let ready=watch.probe(m,now:now) else{reject();return}
            activeTrial=m.trialID;phase="handshake";reply(ready.encoded() ?? Data())
        case .offer:
            guard phase=="handshake",watch.offer(m,now:now) else{reject();return}
            do {
                let token=try diagnostic.begin(trialID:m.trialID,mode:localMode == .extended ? .extended:.standard,explicitConsent:true)
                reply(m.response(.accepted,token:token).encoded() ?? Data())
            }catch{reject();stop(reason:"Watch ranging setup failed.",notify:false)}
        case .start:
            guard phase=="handshake",watch.start(m,now:now),let token=m.token else{reject();return}
            do {
                try diagnostic.receivePeerToken(token,trialID:m.trialID,verifiedPeer:true)
                phase="running";status="Ranging trial started. No fitness or precision claim."
                armTimeout(seconds:120);reply(m.response(.ack).encoded() ?? Data())
            }catch{reject();stop(reason:"Phone token or ranging mode not accepted.",notify:false)}
        default:reject()
        }
        #else
        // iPhone initiates a trial; it does not accept unsolicited offers.
        reject()
        #endif
    }

    nonisolated func session(_ session:WCSession,activationDidCompleteWith activationState:WCSessionActivationState,error:Error?){
        Task{@MainActor in
            guard session===self.wc else{return}
            self.reachable=activationState == .activated && error==nil && session.isReachable
            if error != nil && self.phase != "idle"{self.stop(reason:"Paired connection did not activate.")}
        }
    }
    nonisolated func sessionReachabilityDidChange(_ session:WCSession){
        Task{@MainActor in guard session===self.wc else{return};self.reachable=session.activationState == .activated && session.isReachable}
    }
    nonisolated func session(_ session:WCSession,didReceiveMessageData messageData:Data,replyHandler:@escaping(Data)->Void){
        Task{@MainActor in
            guard session===self.wc else{replyHandler(Data());return}
            self.handle(messageData,reply:replyHandler)
        }
    }
    nonisolated func session(_ session:WCSession,didReceiveMessageData messageData:Data){
        Task{@MainActor in
            guard session===self.wc,RangePairMessage.decode(messageData)?.kind == .stop else{return}
            self.handle(messageData,reply:{_ in})
        }
    }
    #if os(iOS)
    nonisolated func sessionDidBecomeInactive(_ session:WCSession){
        Task{@MainActor in guard session===self.wc else{return};self.reachable=false;self.stop(reason:"Paired device changed.",notify:false)}
    }
    nonisolated func sessionDidDeactivate(_ session:WCSession){
        Task{@MainActor in guard session===self.wc else{return};self.reachable=false;self.stop(reason:"Paired device deactivated.",notify:false)}
    }
    #endif
}

@MainActor
struct PairedRangePanel:View{
    @StateObject private var model=PairedRangeDiagnostic()
    var body:some View{
        VStack(alignment:.leading,spacing:8){
            Divider()
            Text("UWB range diagnostic").font(.headline)
            Text("Separate two-device test. Protect the phone beside the marked lane. Never use this reading as a finish cue or verified throw distance. No HR or workout starts.").font(.footnote)
            Text(model.supportsStandard ? "Precise distance supported" : "Precise distance unavailable").font(.caption)
            Text(model.supportsExtended ? "Extended capability supported" : "Extended capability unavailable").font(.caption)
            Picker("Mode",selection:$model.mode){
                Text("Standard").tag(RangePairMessage.Mode.standard)
                Text("Extended").tag(RangePairMessage.Mode.extended)
            }.disabled(model.phase != "idle")
            if model.phase == "idle"{
                Button("Arm range test"){model.arm()}
                    .disabled(!model.supportsStandard || (model.mode == .extended && !model.supportsExtended))
            }else{
                Text(model.reachable ? "Paired device reachable" : "Peer not reachable")
                    .font(.caption)
                #if os(iOS)
                if model.phase=="armed"{Button("Start paired range test"){model.beginPhoneTrial()}.disabled(!model.reachable)}
                #endif
                Button("Stop range test",role:.destructive){model.stop()}
            }
            Text(model.status).font(.footnote)
            TimelineView(.periodic(from:.now,by:0.5)){_ in
                let l=model.ledger
                if model.phase=="running",let d=l?.freshRadial(at:ProcessInfo.processInfo.systemUptime*1000,maxReceiptAgeMs:1000){
                    Text(String(format:"%.2f m radial",d)).font(.title3.monospacedDigit())
                }else{Text("— no fresh range").font(.headline)}
                if let l{
                    Text("\(l.radialCount) radial · \(l.unavailableCount) unavailable · \(l.suspensionCount) suspensions").font(.caption)
                    if let gap=l.meanValidReceiptGapMs{Text(String(format:"Mean valid callback separation %.0f ms",gap)).font(.caption)}
                    if let reason=l.endReason{Text("Trial ended: "+reason).font(.caption)}
                }
            }
        }
    }
}
