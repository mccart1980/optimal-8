import Foundation
import Capacitor
import CryptoKit
import WatchConnectivity

// One app-owned private receipt ledger. Persistence happens before the bridge
// resolves success; no sample is automatically used for readiness, load or HealthKit.
final class FighterWatchPhone: NSObject, WCSessionDelegate {
    static let shared=FighterWatchPhone()
    private var capture:FighterWatchCapture?
    private var storageFault=false
    private var message=""
    private var pairChanged=false
    private var supportsFitness:Bool { Bundle.main.bundleIdentifier==FighterFitnessExport.phoneBundle }
    private let queue=DispatchQueue(label:"FighterWatch.receipts")
    private var wc:WCSession?=nil
    private var now:Double {Date().timeIntervalSince1970*1000}
    override init(){
        super.init()
        load()
        if WCSession.isSupported(){wc=WCSession.default;wc?.delegate=self;wc?.activate()}
    }
    private func load(){
        do {
            let f=try fileURL()
            guard FileManager.default.fileExists(atPath:f.path) else{storageFault=false;return}
            let data=try Data(contentsOf:f)
            do {
                var saved=try JSONDecoder().decode(FighterWatchCapture.self,from:data)
                let wasActive=saved.active
                saved.phoneRelaunched(at:now);capture=saved
                if wasActive{try persist()}
            } catch is DecodingError {
                // Readable but not a capture this version understands. Keep it, out of the way: a leftover file must
                // never stop the athlete restoring a backup or taking a new reading.
                let aside=f.deletingLastPathComponent().appendingPathComponent("capture-unreadable.json")
                try? FileManager.default.removeItem(at:aside)
                try FileManager.default.moveItem(at:f,to:aside)
                message="An earlier unsaved Watch reading could not be opened."
            }
            storageFault=false
        } catch {storageFault=true}
    }
    private func fileURL()throws->URL {
        let root=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
        var folder=root.appendingPathComponent("FighterWatchPersonalReceipts",isDirectory:true)
        try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        var res=URLResourceValues();res.isExcludedFromBackup=true;try folder.setResourceValues(res)
        return folder.appendingPathComponent("capture-v1.json")
    }
    private func persist()throws {
        let file=try fileURL()
        if let capture {try JSONEncoder().encode(capture).write(to:file,options:[.atomic,.completeFileProtectionUntilFirstUserAuthentication])}
        else if FileManager.default.fileExists(atPath:file.path){try FileManager.default.removeItem(at:file)}
    }
    private func write(_ value:FighterWatchCapture?)->Bool {
        let old=capture;capture=value
        do{try persist();storageFault=false;return true}
        catch{capture=old;storageFault=true;message="Private capture could not be written.";return false}
    }
    private func sendCommand(){
        guard let w=wc,w.activationState == .activated else{return}
        if let capture,let data=try? JSONEncoder().encode(capture.command) {
            do{try w.updateApplicationContext(["fighterWatchCommand":data])}catch{message="Open Fighter on Watch to reconnect."}
            if w.isReachable {w.sendMessage(["fighterWatchCommand":data],replyHandler:nil,errorHandler:nil)}
        } else {try? w.updateApplicationContext(["fighterWatchClear":true])}
    }
    private func expire(){
        if capture?.active==true,now-(capture?.startedAt ?? now)>=14_400_000 {
            var c=capture!;c.stop(at:now,why:"time-limit");if write(c){sendCommand()}
        }
    }
    private func snapshot()->[String:Any] {
        // A launch before the phone's first unlock cannot read the file. Try again instead of staying stuck.
        if storageFault,capture==nil {load()}
        expire()
        let w=wc
        return ["supported":WCSession.isSupported(),"activated":w?.activationState == .activated,
                "paired":w?.isPaired == true,"watchInstalled":w?.isWatchAppInstalled == true,"reachable":w?.isReachable == true,
                "fitnessAvailable":supportsFitness, "storageFault":storageFault,"message":message,"capture":capture.map{$0.dictionary(now:now) as Any} ?? NSNull()]
    }
    func status(_ call:CAPPluginCall){queue.async {call.resolve(self.snapshot())}}
    func begin(_ call:CAPPluginCall){queue.async {
        guard self.capture==nil,!self.storageFault,let wc=self.wc,wc.activationState == .activated,wc.isPaired,wc.isWatchAppInstalled,
              let rawMode=call.getString("mode"),let mode=FighterWatchMode(rawValue:rawMode) else{call.reject("Watch unavailable or previous capture pending.");return}
        let workout=call.getString("workoutId"),gen=call.getString("profileGeneration")
        let ex=mode == .wristMotion ? call.getString("exerciseId"):nil
        let index=mode == .wristMotion ? call.getInt("setIndex"):nil
        let maxBpm=mode == .heartRate ? call.getInt("confirmedMaxBpm"):nil
        guard (ex==nil)==(index==nil),ex==nil||workout != nil,
              index.map({(0...100).contains($0)}) ?? true,maxBpm.map({(40...250).contains($0)}) ?? true else{call.reject("Invalid capture input.");return}
        let optedIn=call.getBool("fitnessOptIn")==true
        guard !optedIn || (self.supportsFitness && mode == .heartRate && workout.map{!$0.isEmpty && $0.count<=300}==true && wc.isReachable) else {
            call.reject("Fitness export is available only for a live linked personal workout with a reachable Watch.");return
        }
        let fitnessId=optedIn ? "com.optimalfighter.training.fitness."+SHA256.hash(data:Data(workout!.utf8)).map{String(format:"%02x",$0)}.joined():nil
        let c=FighterWatchCapture(sessionId:UUID(),mode:mode,workoutId:workout,profileGeneration:gen,exerciseId:ex,setIndex:index,confirmedMaxBpm:maxBpm,startedAt:self.now,fitnessSyncId:fitnessId)
        guard self.write(c) else{call.reject("Could not persist capture.");return};self.pairChanged=false;self.message="Open Fighter on the Watch and explicitly start capture.";self.sendCommand();call.resolve(self.snapshot())
    }}
    func requestBarSet(_ call:CAPPluginCall){queue.async{
        guard var c=self.capture,c.active,!self.storageFault,c.sessionId.uuidString.caseInsensitiveCompare(call.getString("sessionId") ?? "") == .orderedSame,
              let workout=call.getString("workoutId"),workout==c.workoutId,
              let exercise=call.getString("exerciseId"),let i=call.getInt("setIndex"),let kg=call.getDouble("loadKg"),
              let rawLift=call.getString("lift"),let lift=FighterLift(rawValue:rawLift),self.wc?.isReachable==true else{call.reject("Open Fighter on your Watch during this workout.");return}
        let link=FighterBarLink(id:UUID(),workoutId:workout,exerciseId:exercise,setIndex:i,loadKg:kg,lift:lift,requestedAt:self.now)
        guard link.valid else{call.reject("Invalid set or load.");return}
        // A new explicit request supersedes a pending one; old receipts cannot be attached to this request.
        if let old=c.barRequest, !c.barSets.contains(where:{$0.link==old}), self.now-old.requestedAt < 120_000 {
            call.reject("Cancel the previous linked set first.");return
        }
        guard c.issueBarRequest(link) else{call.reject("Too many pending linked requests or an invalid identity. Finish and save this capture before another set.");return}
        guard self.write(c) else{call.reject("Could not save linked request.");return}
        self.sendCommand();call.resolve(self.snapshot())
    }}
    func cancelBarSet(_ call:CAPPluginCall){queue.async{
        guard var c=self.capture,c.active,c.sessionId.uuidString.caseInsensitiveCompare(call.getString("sessionId") ?? "") == .orderedSame,
              let request=c.barRequest,request.id.uuidString.caseInsensitiveCompare(call.getString("requestId") ?? "") == .orderedSame else {call.reject("Linked request changed.");return}
        // No cancellation can alter a completed set already received. It only invalidates future packets.
        guard !c.barSets.contains(where:{$0.link==request}) else{call.reject("This set has already been received.");return}
        guard c.cancelBarRequest(request.id,at:self.now) else{call.reject("The linked request could not be cancelled without changing its recorded identity.");return}
        guard self.write(c) else{call.reject("Could not cancel linked request.");return};self.sendCommand();call.resolve(self.snapshot())
    }}
    func stop(_ call:CAPPluginCall){queue.async{
        guard var c=self.capture,c.sessionId.uuidString.caseInsensitiveCompare(call.getString("sessionId") ?? "") == .orderedSame else{call.reject("Capture changed.");return}
        let completed=call.getBool("workoutCompleted")==true && self.supportsFitness &&
           self.wc?.isReachable==true && c.workoutId != nil && c.workoutId==call.getString("workoutId")
        c.stop(at:self.now,why:completed ? "workout-completed":"ended-by-athlete",fitnessCompleted:completed)
        if c.fitnessFinishAt != nil {self.message="Fitness finish requested on Watch. Confirm the saved workout in Fitness; do not retry."}
        else if c.fitnessSyncId != nil {self.message="No Fitness export authorised. The Watch diagnostic will be discarded."}
        guard self.write(c) else{call.reject("Could not stop capture.");return};self.sendCommand();call.resolve(self.snapshot())
    }}
    func retryTransfer(_ call:CAPPluginCall){queue.async{
        guard let c=self.capture,!c.active,c.requiresPacketReceipt,c.sessionId.uuidString.caseInsensitiveCompare(call.getString("sessionId") ?? "") == .orderedSame else{call.reject("Stop the matching linked capture first.");return}
        self.sendCommand();call.resolve(self.snapshot())
    }}
    func seal(_ call:CAPPluginCall){queue.async{
        guard var c=self.capture,!c.active,c.sessionId.uuidString.caseInsensitiveCompare(call.getString("sessionId") ?? "") == .orderedSame else{call.reject("Stop the matching capture first.");return}
        if call.getBool("requireTransferComplete")==true && !c.transferComplete {call.reject("Watch transfer is not confirmed complete.");return}
        if c.fitnessFinishAt != nil && c.transferFinalSequence==nil {call.reject("Fitness finish is still awaiting Watch confirmation. Reconnect the Watch and retry.");return}
        c.sealedAt=c.sealedAt ?? self.now
        guard self.write(c) else{call.reject("Could not seal capture.");return};call.resolve(self.snapshot())
    }}
    func discard(_ call:CAPPluginCall){queue.async{
        guard let c=self.capture,!c.active,c.sessionId.uuidString.caseInsensitiveCompare(call.getString("sessionId") ?? "") == .orderedSame else{call.reject("Stop the matching capture first.");return}
        if call.getBool("requireTransferComplete")==true && !c.transferComplete {call.reject("Watch transfer is not confirmed complete.");return}
        guard self.write(nil) else{call.reject("Could not clear capture.");return};self.sendCommand();call.resolve(self.snapshot())
    }}
    func clear(_ call:CAPPluginCall){queue.async{
        if var c=self.capture,c.active {c.stop(at:self.now,why:"profile-replaced");guard self.write(c)else{call.reject("Could not stop capture.");return};self.sendCommand()}
        guard self.write(nil),self.clearRaw() else{call.reject("Could not clear capture.");return};self.sendCommand();call.resolve(self.snapshot())
    }}
    private func receive(_ dict:[String:Any]) {
        if let data=dict["fighterWatchHRTransferAck"] as? Data,data.count<=1024,let ack=try? JSONDecoder().decode(FighterWatchHRTransferAck.self,from:data) {
            queue.async {
                if self.storageFault,self.capture==nil {self.load()}
                guard var c=self.capture,!self.pairChanged,!self.storageFault,c.acknowledgeHRTransfer(ack) else{return}
                _=self.write(c)
            };return
        }
        guard let data=dict["fighterWatchPacket"] as? Data,data.count<=16_384,let p=try? JSONDecoder().decode(FighterWatchPacket.self,from:data) else{return}
        queue.async {
            if self.storageFault,self.capture==nil {self.load()}
            self.expire();guard var c=self.capture,!self.pairChanged,!self.storageFault else{return}
            if c.notePostStopReceipt(p,now:self.now){if self.write(c),c.transferFinalSequence==nil{self.sendCommand()};return}
            if c.ingest(p,now:self.now){if p.kind == .state,p.state == "ended",c.active {c.stop(at:p.measuredAt,why:"watch-ended")};if self.write(c),!c.active,c.transferFinalSequence==nil{self.sendCommand()}}
            else if c.noteDiscardedBarReceipt(p,now:self.now){_=self.write(c)}
            else if c.unresolvedBarReceiptOverflow==true { _=self.write(c) }
        }
    }
    func session(_ session:WCSession,activationDidCompleteWith activationState:WCSessionActivationState,error:Error?){queue.async{self.sendCommand()}}
    func sessionDidBecomeInactive(_ session:WCSession){queue.async{
        self.pairChanged=true
        if var c=self.capture,c.active{c.stop(at:self.now,why:"watch-pair-changed");_ = self.write(c)}
    }}
    func sessionDidDeactivate(_ session:WCSession){session.activate()}
    func sessionReachabilityDidChange(_ session:WCSession){queue.async{self.sendCommand()}}
    func session(_ session:WCSession,didReceiveMessage message:[String:Any]){receive(message)}
    func session(_ session:WCSession,didReceiveUserInfo userInfo:[String:Any]){receive(userInfo)}
    // MARK: raw wrist readings, one file a set
    private static let rawLimit=60
    private func rawFolder()throws->URL {
        let folder=try fileURL().deletingLastPathComponent().appendingPathComponent("bar-sets",isDirectory:true)
        try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true);return folder
    }
    private func rawFiles()->[URL] {
        guard let folder=try? rawFolder(),let all=try? FileManager.default.contentsOfDirectory(at:folder,includingPropertiesForKeys:[.creationDateKey]) else{return []}
        func made(_ u:URL)->Date {(try? u.resourceValues(forKeys:[.creationDateKey]))?.creationDate ?? .distantPast}
        return all.filter{$0.pathExtension=="json"}.sorted{made($0)<made($1)}
    }
    func session(_ session:WCSession,didReceive file:WCSessionFile) {
        // iOS deletes the file as soon as this returns, so read it here.
        guard Bundle.main.bundleIdentifier==FighterBarRawPolicy.phoneBundle,
              file.metadata?["fighterBarSet"] as? Bool==true,let owner=file.metadata?["sessionId"] as? String,
              let size=try? file.fileURL.resourceValues(forKeys:[.fileSizeKey]).fileSize,(1...2_000_000).contains(size),
              let data=try? Data(contentsOf:file.fileURL),data.count==size,let raw=try? JSONDecoder().decode(FighterBarRaw.self,from:data),raw.valid else{return}
        queue.async {
            // Only the current standalone beta test can receive raw data, even
            // if finished. Deleted/replaced, linked and personal sessions fail closed.
            guard !self.pairChanged,!self.storageFault,FighterBarRawPolicy.receipt(bundle:Bundle.main.bundleIdentifier,capture:self.capture,owner:owner,set:raw.set),
                  let folder=try? self.rawFolder() else{return}
            try? data.write(to:folder.appendingPathComponent(raw.set.id.uuidString+".json"),options:[.atomic,.completeFileProtectionUntilFirstUserAuthentication])
            for old in self.rawFiles().dropLast(Self.rawLimit) {try? FileManager.default.removeItem(at:old)}
        }
    }
    func barSetFiles(_ call:CAPPluginCall){queue.async {
        guard FighterBarRawPolicy.phoneTest(bundle:Bundle.main.bundleIdentifier,capture:self.capture),let c=self.capture,!self.pairChanged,!self.storageFault else{call.resolve(["count":0,"json":"{\"kind\":\"fighter-bar-speed-raw\",\"version\":1,\"sets\":[]}"]);return}
        let ids=Set((c.barSets+c.barProgress).filter{$0.link==nil}.map{$0.id.uuidString})
        let sets=self.rawFiles().filter{ids.contains($0.deletingPathExtension().lastPathComponent)}.compactMap{try? String(contentsOf:$0,encoding:.utf8)}
        call.resolve(["count":sets.count,"json":"{\"kind\":\"fighter-bar-speed-raw\",\"version\":1,\"sets\":["+sets.joined(separator:",")+"]}"])
    }}
    private func clearRaw()->Bool {
        UserDefaults.standard.removeObject(forKey:"FighterWatch.barSessions")
        for f in rawFiles() {try? FileManager.default.removeItem(at:f)}
        return rawFiles().isEmpty
    }
}
@objc(FighterWatchBridgePlugin)
public class FighterWatchBridgePlugin:CAPPlugin,CAPBridgedPlugin {
    public let identifier="FighterWatchBridgePlugin"
    public let jsName="FighterWatch"
    public let pluginMethods:[CAPPluginMethod]=[
        CAPPluginMethod(name:"status",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"beginSession",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"stopSession",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"sealSession",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"retryTransfer",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"discardSession",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"clearCapture",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"barSetFiles",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"requestBarSet",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"cancelBarSet",returnType:CAPPluginReturnPromise)]
    @objc public func status(_ call:CAPPluginCall){FighterWatchPhone.shared.status(call)}
    @objc public func beginSession(_ call:CAPPluginCall){FighterWatchPhone.shared.begin(call)}
    @objc public func stopSession(_ call:CAPPluginCall){FighterWatchPhone.shared.stop(call)}
    @objc public func retryTransfer(_ call:CAPPluginCall){FighterWatchPhone.shared.retryTransfer(call)}
    @objc public func sealSession(_ call:CAPPluginCall){FighterWatchPhone.shared.seal(call)}
    @objc public func discardSession(_ call:CAPPluginCall){FighterWatchPhone.shared.discard(call)}
    @objc public func clearCapture(_ call:CAPPluginCall){FighterWatchPhone.shared.clear(call)}
    @objc public func requestBarSet(_ call:CAPPluginCall){FighterWatchPhone.shared.requestBarSet(call)}
    @objc public func cancelBarSet(_ call:CAPPluginCall){FighterWatchPhone.shared.cancelBarSet(call)}
    @objc public func barSetFiles(_ call:CAPPluginCall){FighterWatchPhone.shared.barSetFiles(call)}
}
