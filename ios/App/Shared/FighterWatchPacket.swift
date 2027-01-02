import Foundation

// Versioned app-owned transport. Identifiers are capture/session IDs, never
// athlete IDs or Watch hardware identifiers.
enum FighterWatchMode: String, Codable { case heartRate = "heart-rate", wristMotion = "wrist-motion" }
struct FighterWatchCommand: Codable, Equatable {
    let sessionId: UUID
    let mode: FighterWatchMode
    let startedAt: Double
    let active: Bool
    var fitnessSyncId: String? = nil
    var fitnessFinishAt: Double? = nil
    var barRequest: FighterBarLink? = nil
    var barRevision: Int? = nil
    var standaloneBarValidation: Bool? = nil
    // Existing versioned final sequence receipt also fences linked wrist packets, never standalone raw transfers.
    var requiresPacketReceipt:Bool {mode == .heartRate || (mode == .wristMotion && standaloneBarValidation == false)}
    func valid(now: Double) -> Bool {
        startedAt.isFinite && startedAt > 0 && startedAt <= now + 2_000 && now - startedAt < 14_405_000
    }
}
// Raw motion is a temporary opt-in test artifact, not ordinary workout logging.
enum FighterBarRawPolicy {
    static let phoneBundle="com.optimalfighter.training.beta"
    static let watchBundle="com.optimalfighter.training.beta.watchkitapp"
    static func watchTest(bundle:String?,command:FighterWatchCommand?)->Bool {
        guard bundle==watchBundle,let command else{return false}
        return command.active && command.mode == .wristMotion && command.standaloneBarValidation==true && command.barRequest==nil
    }
    static func phoneTest(bundle:String?,capture:FighterWatchCapture?)->Bool {
        guard bundle==phoneBundle,let capture else{return false}
        return capture.mode == .wristMotion && capture.workoutId==nil && capture.exerciseId==nil && capture.setIndex==nil && capture.barRequest==nil
    }
    static func receipt(bundle:String?,capture:FighterWatchCapture?,owner:String,set:FighterBarSet)->Bool {
        guard phoneTest(bundle:bundle,capture:capture),let capture,set.link==nil,set.valid,
              UUID(uuidString:owner)==capture.sessionId else{return false}
        return set.startedAt>=capture.startedAt-2_000 && set.endedAt<=(capture.stoppedAt ?? (capture.startedAt+FighterWatchCapture.maxDurationMs))+2_000
    }
}
// A separate, explicitly opted-in HealthKit export. Never inferred from a diagnostic.
// The same identity is used on both devices and in HealthKit's metadata.
enum FighterFitnessExport {
    static let phoneBundle = "com.optimalfighter.training"
    static let watchBundle = "com.optimalfighter.training.watchkitapp"
    static func validID(_ value:String?) -> Bool {
        guard let value, value.hasPrefix("com.optimalfighter.training.fitness.") else { return false }
        let suffix=value.dropFirst("com.optimalfighter.training.fitness.".count)
        return suffix.count==64 && suffix.allSatisfy { "0123456789abcdef".contains($0) }
    }
    static func mayFinish(bundle:String?, command:FighterWatchCommand, original:FighterWatchCommand, now:Double) -> Bool {
        guard bundle==watchBundle, original.active, !command.active,
              command.mode == .heartRate, original.mode == .heartRate,
              command.sessionId==original.sessionId, command.startedAt==original.startedAt,
              validID(command.fitnessSyncId), command.fitnessSyncId==original.fitnessSyncId,
              let ended=command.fitnessFinishAt, ended.isFinite,
              ended>=command.startedAt, ended<=now+2_000, now-ended<=15_000 else { return false }
        return command.valid(now:now)
    }
    // Before calling HealthKit, create an exclusive durable reservation. A crash
    // or ambiguous result is never retried automatically; HealthKit also deduplicates
    // the stable sync identifier across device reinstalls.
    static func reserve(_ identity:String, in folder:URL) -> Bool {
        guard validID(identity) else { return false }
        do {
            try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
            let marker=folder.appendingPathComponent(identity+".attempt")
            try Data("attempted".utf8).write(to:marker,options:[.withoutOverwriting])
            return true
        } catch { return false }
    }
}
struct FighterWristResult: Codable, Equatable {
    let id: UUID
    let measuredAt: Double
    let accepted: Bool
    let reason: String
    let meanMps: Double?
    let peakMps: Double?
    let travelM: Double?
    let durationS: Double?
    var dictionary: [String:Any] {
        ["id":id.uuidString,"measuredAt":measuredAt,"accepted":accepted,"reason":reason,
         "type":"wrist-vertical-estimate","verified":false,
         "meanMps":meanMps.map{$0 as Any} ?? NSNull(),"peakMps":peakMps.map{$0 as Any} ?? NSNull(),
         "travelM":travelM.map{$0 as Any} ?? NSNull(),"durationS":durationS.map{$0 as Any} ?? NSNull()]
    }
    var valid: Bool {
        guard measuredAt.isFinite, !reason.isEmpty, reason.count <= 300 else { return false }
        if !accepted {return meanMps == nil && peakMps == nil && travelM == nil && durationS == nil}
        guard let meanMps, let peakMps, let travelM, let durationS else {return false}
        return [meanMps,peakMps,travelM,durationS].allSatisfy{$0.isFinite && $0>0} &&
        meanMps <= peakMps && peakMps < 8 && travelM < 2.5 && durationS < 10
    }
}
struct FighterWatchPacket: Codable, Equatable {
    enum Kind: String, Codable {case heartRate, wrist, state, barSet}
    var sessionId: UUID
    var sequence: Int
    var measuredAt: Double
    var kind: Kind
    var bpm: Int? = nil
    var segment: Int? = nil
    var wrist: FighterWristResult? = nil
    var state: String? = nil
    var barSet: FighterBarSet? = nil
}
// Explicit acknowledgement that the HR Watch accepted the inactive command and
// will generate no more packets for this capture. A quiet link is not an acknowledgement.
struct FighterWatchHRTransferAck: Codable {
    let sessionId: UUID
    let finalSequence: Int
}
struct FighterUnresolvedBarReceipt: Codable, Equatable {
    let set:FighterBarSet
    let reason:String
    var dictionary:[String:Any] {["set":set.dictionary,"reason":reason]}
}
struct FighterWatchCapture: Codable {
    // Apple Watch publishes workout heart rate about every five seconds, so consecutive readings are often a little
    // over five seconds apart. Two missed readings in a row are a gap; one ordinary interval is not.
    static let maxGapMs = 12_000.0
    static let maxDurationMs = 14_400_000.0
    let sessionId: UUID
    let mode: FighterWatchMode
    let workoutId: String?
    let profileGeneration: String?
    let exerciseId: String?
    let setIndex: Int?
    let confirmedMaxBpm: Int?
    let startedAt: Double
    var stoppedAt: Double?
    var reason: String?
    var sealedAt: Double?
    var fitnessSyncId: String?
    var fitnessFinishAt: Double?
    var invalidCount = 0
    var interruptions = 0
    // Breaks on the phone's side only. The Watch owns the workout and it carries on through these. Optional so a capture
    // written by an earlier build still opens.
    var phoneBreaks: Int?
    var watchState = "waiting"
    var barRequest: FighterBarLink? = nil
    var barRevision: Int? = nil
    private(set) var packets: [FighterWatchPacket] = []
    private(set) var transferFinalSequence: Int?
    // Optional for older stored captures. Retain accepted sequence IDs even when a bar-set revision supersedes its old packet.
    private(set) var transferReceivedSequences: Set<Int>?
    private(set) var postStopUnresolvedBarIDs: Set<UUID>?
    // Optional for captures restored from older builds. Never evict issued links while the capture is pending.
    private(set) var issuedBarLinks: [FighterBarLink]?
    private(set) var cancelledBarLinks: [UUID:Double]?
    private(set) var discardedUnresolvedBarIDs: Set<UUID>?
    private(set) var unresolvedBarReceiptOverflow: Bool?
    private(set) var unresolvedBarReceipts:[FighterUnresolvedBarReceipt]?
    static let maxUnresolvedBarReceipts=128
    static let maxIssuedBarLinks = 256
    init(sessionId:UUID,mode:FighterWatchMode,workoutId:String?,profileGeneration:String?,exerciseId:String?,setIndex:Int?,confirmedMaxBpm:Int?,startedAt:Double,fitnessSyncId:String?=nil){
        self.sessionId=sessionId;self.mode=mode;self.workoutId=workoutId;self.profileGeneration=profileGeneration
        self.exerciseId=exerciseId;self.setIndex=setIndex;self.confirmedMaxBpm=confirmedMaxBpm;self.startedAt=startedAt
        self.fitnessSyncId=fitnessSyncId
    }
    var active: Bool {stoppedAt == nil}
    var requiresPacketReceipt:Bool {mode == .heartRate || (mode == .wristMotion && workoutId != nil)}
    private var linkedBarCapture:Bool {workoutId != nil}
    private enum LinkDisposition:Equatable {case unlinked,issued,cancelled,unknown}
    private func linkDisposition(_ link:FighterBarLink?)->LinkDisposition {
        guard let link else{return .unlinked}
        guard link.workoutId==workoutId else{return .unknown}
        if let saved=issuedBarLinks?.first(where:{$0.id==link.id}) {
            guard saved==link else{return .unknown}
            return cancelledBarLinks?[link.id] != nil ? .cancelled:.issued
        }
        if let current=barRequest,current.id==link.id {
            guard current==link else{return .unknown}
            return cancelledBarLinks?[link.id] != nil ? .cancelled:.issued
        }
        // Old builds retained accepted packet links but no issue ledger. An existing exact saved link can only
        // receive a revision for that same set below; it cannot authorise a new completed set.
        if packets.contains(where:{$0.barSet?.link==link}) {return .issued}
        return .unknown
    }
    private mutating func rememberCurrentBarRequest()->Bool {
        guard let old=barRequest else{return true}
        var issued=issuedBarLinks ?? []
        if let saved=issued.first(where:{$0.id==old.id}) {return saved==old}
        guard issued.count<Self.maxIssuedBarLinks else{return false}
        issued.append(old);issuedBarLinks=issued;return true
    }
    @discardableResult mutating func issueBarRequest(_ link:FighterBarLink)->Bool {
        guard active,linkedBarCapture,link.valid,link.workoutId==workoutId,rememberCurrentBarRequest() else{return false}
        var issued=issuedBarLinks ?? []
        guard issued.count<Self.maxIssuedBarLinks,!issued.contains(where:{$0.id==link.id}),!packets.contains(where:{$0.barSet?.link?.id==link.id}) else{return false}
        issued.append(link);issuedBarLinks=issued
        barRequest=link;barRevision=(barRevision ?? 0)+1;return true
    }
    @discardableResult mutating func cancelBarRequest(_ id:UUID,at:Double)->Bool {
        guard active,at.isFinite,let current=barRequest,current.id==id,at>=current.requestedAt,!barSets.contains(where:{$0.link==current}),rememberCurrentBarRequest() else{return false}
        var cancelled=cancelledBarLinks ?? [:];cancelled[id]=at;cancelledBarLinks=cancelled
        barRequest=nil;barRevision=(barRevision ?? 0)+1;return true
    }
    var retainedPendingBarReceipts:[FighterUnresolvedBarReceipt] {
        var result=unresolvedBarReceipts ?? []
        for packet in packets where packet.kind == .barSet {
            guard let set=packet.barSet else{continue}
            if let stoppedAt,packet.measuredAt>stoppedAt {
                result.append(.init(set:set,reason:"outside-workout-boundary"))
            } else if set.complete==false && (linkDisposition(set.link) == .issued || set.link==nil) {
                result.append(.init(set:set,reason:"unfinished-set"))
            }
        }
        return result
    }
    var unresolvedBarAttempts:Int {
        guard linkedBarCapture else{return 0}
        let completed=Set(barSets.map(\.id))
        return Set(retainedPendingBarReceipts.map{$0.set.id}).union((postStopUnresolvedBarIDs ?? []).subtracting(completed)).union(discardedUnresolvedBarIDs ?? []).count + (unresolvedBarReceiptOverflow == true ? 1:0)
    }
    @discardableResult private mutating func retainUnresolved(_ set:FighterBarSet,reason:String)->Bool {
        guard linkedBarCapture else{return true}
        let receipt=FighterUnresolvedBarReceipt(set:set,reason:reason)
        var saved=unresolvedBarReceipts ?? []
        if saved.contains(receipt) {return true}
        guard saved.count<Self.maxUnresolvedBarReceipts else{unresolvedBarReceiptOverflow=true;return false}
        saved.append(receipt);unresolvedBarReceipts=saved;return true
    }
    @discardableResult private mutating func noteWithheldBarSet(_ set:FighterBarSet)->Bool {
        guard linkedBarCapture else{return true}
        switch linkDisposition(set.link) {
        case .cancelled:
            // Phone cancellation and Watch completion clocks are not proven aligned.
            if set.complete==false || barSets.contains(where:{$0==set}) {return true}
            return retainUnresolved(set,reason:"cancellation-order-unproven")
        case .unknown:return retainUnresolved(set,reason:"unissued-or-mismatched-link")
        case .issued,.unlinked:
            if let prior=barSets.first(where:{$0.id==set.id && $0.link==set.link}) {
                return set.complete==false || prior==set || retainUnresolved(set,reason:"conflicting-completed-revision")
            }
            return retainUnresolved(set,reason:"outside-workout-boundary")
        }
    }
    var transferComplete: Bool {
        guard requiresPacketReceipt,!active,unresolvedBarReceiptOverflow != true,let final=transferFinalSequence else{return false}
        let received=(transferReceivedSequences ?? Set(packets.map(\.sequence)))
        return received.count==final && received.allSatisfy{(1...max(1,final)).contains($0)}
    }
    @discardableResult mutating func acknowledgeHRTransfer(_ ack:FighterWatchHRTransferAck)->Bool {
        guard requiresPacketReceipt,!active,sealedAt==nil,ack.sessionId==sessionId,
              (0...120_000).contains(ack.finalSequence),
              transferFinalSequence==nil || transferFinalSequence==ack.finalSequence else{return false}
        let received=transferReceivedSequences ?? Set(packets.map(\.sequence))
        guard received.allSatisfy({$0<=ack.finalSequence}) else{return false}
        transferFinalSequence=ack.finalSequence;return true
    }
    // The phone's requested stop is the workout boundary. The inactive
    // command may reach the Watch later, so its final ACK can legitimately
    // include additional generated sequence IDs. Count only structurally
    // valid exact-session tail receipts without retaining their observations,
    // extending the workout, changing state, or treating them as bad signal.
    @discardableResult mutating func notePostStopReceipt(_ p:FighterWatchPacket,now:Double)->Bool {
        guard requiresPacketReceipt,let stopped=stoppedAt,sealedAt==nil,p.sessionId==sessionId,
              p.sequence>0,p.sequence<=120_000,p.measuredAt.isFinite,now.isFinite,
              p.measuredAt>stopped,p.measuredAt<=now+2_000,
              transferFinalSequence.map({p.sequence<=$0}) ?? true else{return false}
        var seen=transferReceivedSequences ?? Set(packets.map(\.sequence))
        guard !seen.contains(p.sequence) else{return false}
        switch p.kind {
        case .heartRate:
            guard mode == .heartRate,let bpm=p.bpm,(25...250).contains(bpm),let segment=p.segment,segment>=0 else{return false}
        case .wrist:
            guard let wrist=p.wrist,wrist.valid,wrist.measuredAt==p.measuredAt else{return false}
        case .barSet:
            guard let set=p.barSet,set.valid,set.startedAt>=startedAt-2_000,set.endedAt<=p.measuredAt+2_000,
                  (linkedBarCapture || (set.link.map({$0.workoutId==workoutId}) ?? true)) else{return false}
            guard noteWithheldBarSet(set) else{return false}
        case .state:
            guard let state=p.state,["starting","running","paused","ended","permission-error","error","motion-ready"].contains(state) else{return false}
        }
        seen.insert(p.sequence);transferReceivedSequences=seen;return true
    }
    @discardableResult mutating func noteDiscardedBarReceipt(_ p:FighterWatchPacket,now:Double)->Bool {
        guard requiresPacketReceipt,sealedAt==nil,p.sessionId==sessionId,p.kind == .barSet,
              let set=p.barSet,set.valid,p.sequence>0,p.sequence<=120_000,p.measuredAt.isFinite,
              p.measuredAt>=startedAt,p.measuredAt<=(stoppedAt ?? min(now+2_000,startedAt+Self.maxDurationMs)),
              p.measuredAt<=now+2_000,transferFinalSequence.map({p.sequence<=$0}) ?? true else{return false}
        var seen=transferReceivedSequences ?? Set(packets.map(\.sequence))
        guard seen.insert(p.sequence).inserted else{return false}
        if linkedBarCapture {
            let status=linkDisposition(set.link)
            let superseded=packets.contains{old in
                guard let prior=old.barSet,prior.id==set.id,prior.link==set.link else{return false}
                return prior==set || (prior.complete==true && set.complete==false) ||
                    (status == .issued && prior.complete==false && set.complete==false && old.sequence>p.sequence) ||
                    (prior.edited==true && old.sequence>p.sequence && status == .issued)
            }
            // Only explicitly cancelled or superseded exact attempts are intentional discard receipts.
            // Unknown, mismatched, conflicting or over-limit sets cannot silently complete a capture.
            if status == .cancelled {
                if set.complete != false && !superseded {
                    guard retainUnresolved(set,reason:"cancellation-order-unproven") else{return false}
                }
            } else if status == .unknown || !superseded {
                guard retainUnresolved(set,reason:status == .unknown ? "unissued-or-mismatched-link":"conflicting-or-unaccepted-set") else{return false}
            }
        }
        transferReceivedSequences=seen;return true
    }
    var command: FighterWatchCommand {.init(sessionId:sessionId,mode:mode,startedAt:startedAt,active:active,fitnessSyncId:fitnessSyncId,fitnessFinishAt:fitnessFinishAt,barRequest:barRequest,barRevision:barRevision,standaloneBarValidation:mode == .wristMotion && workoutId==nil && exerciseId==nil && setIndex==nil)}
    mutating func stop(at: Double, why: String, fitnessCompleted:Bool=false) {
        guard active else{return}
        // Only a live, explicitly completed linked workout may authorise a finish.
        // A denied permission, early abort, pairing change, recovery, time limit or
        // manual diagnostic stop never earns an export command.
        if fitnessCompleted, why=="workout-completed", mode == .heartRate,
           workoutId != nil, FighterFitnessExport.validID(fitnessSyncId),
           watchState=="running", interruptions==(phoneBreaks ?? 0), at>=startedAt, at-startedAt<Self.maxDurationMs {
            fitnessFinishAt=at
        }
        stoppedAt = max(startedAt+1,min(at,startedAt+14_400_000));reason=why
        // Preserve delivered sequence identities even when late samples are trimmed.
        if requiresPacketReceipt,transferReceivedSequences==nil {transferReceivedSequences=Set(packets.map(\.sequence))}
        let clippedBarPackets=linkedBarCapture ? packets.filter({$0.measuredAt > stoppedAt! && $0.barSet != nil}):[]
        packets.removeAll{$0.measuredAt > stoppedAt!}
        for packet in clippedBarPackets {
            // If retention is full, keep the already-received full packet in quarantined storage.
            if let set=packet.barSet,!noteWithheldBarSet(set) {packets.append(packet)}
        }
    }
    /// iOS often closes a phone app that is in a pocket, and the Watch then wakes it again. The Watch workout is still
    /// running, so carry on with the same capture and count the break. Past the four-hour limit it ends.
    mutating func phoneRelaunched(at now: Double) {
        guard active else{return}
        if now-startedAt >= Self.maxDurationMs {stop(at:now,why:"time-limit")} else {interruptions += 1;phoneBreaks=(phoneBreaks ?? 0)+1}
    }
    @discardableResult mutating func ingest(_ p: FighterWatchPacket, now: Double)->Bool {
        guard p.sessionId == sessionId, sealedAt == nil else{return false}
        if packets.contains(where:{$0.sequence == p.sequence}) || transferReceivedSequences?.contains(p.sequence)==true {return false}
        if let final=transferFinalSequence,p.sequence>final{return false}
        guard p.sequence > 0, p.sequence <= 120_000, packets.count < 60_000,
              p.measuredAt.isFinite,p.measuredAt >= startedAt,p.measuredAt <= (stoppedAt ?? min(now+2_000,startedAt+14_400_000)),
              p.measuredAt <= now+2_000 else{invalidCount += 1;return false}
        switch p.kind {
        case .heartRate:
            guard mode == .heartRate, let bpm=p.bpm,(25...250).contains(bpm),let s=p.segment,s>=0,
                  !packets.contains(where:{$0.kind == .heartRate && $0.measuredAt == p.measuredAt}) else {invalidCount += 1;return false}
        case .wrist:
            guard let t=p.wrist,t.valid,t.measuredAt==p.measuredAt,
                  packets.filter({$0.kind == .wrist}).count<100,
                  !packets.contains(where:{$0.wrist?.id==t.id}) else {invalidCount += 1;return false}
        case .barSet:
            guard let s=p.barSet,s.valid,s.startedAt>=startedAt-2_000,s.endedAt<=(stoppedAt ?? now)+2_000,p.measuredAt>=startedAt else {invalidCount += 1;return false}
            let old=packets.filter{$0.kind == .barSet && $0.barSet?.id==s.id}
            guard old.allSatisfy({$0.barSet?.link==s.link}) else{return false}
            if let link=s.link {
                // The exact issued uncancelled request survives a later request and app relaunch.
                // The original link stays attached; a late A is never rebased onto current B.
                guard linkDisposition(link) == .issued else{return false}
                // One completed set identity per issued request. A conflicting second set is unresolved,
                // not silently substituted or counted as an additional workout set.
                guard !packets.contains(where:{$0.barSet?.id != s.id && $0.barSet?.link==link && $0.barSet?.complete==true}) else{return false}
                if issuedBarLinks?.contains(link) != true,barRequest != link,!old.contains(where:{$0.barSet?.link==link}) {return false}
            }
            if old.contains(where:{$0.barSet?.complete==true}) && s.complete != true {return false}
            if let prior=old.compactMap(\.barSet).first(where:{$0.complete==true}),prior != s,s.edited != true {return false}
            // The athlete can take a miscounted rep off a set. The later word on the same set stands.
            guard old.allSatisfy({$0.sequence<p.sequence}) else {return false}
            guard !old.isEmpty || packets.filter({$0.kind == .barSet}).count<60 else {invalidCount += 1;return false}
            packets.removeAll{$0.kind == .barSet && $0.barSet?.id==s.id}
        case .state:
            guard let state=p.state,["starting","running","paused","ended","permission-error","error","motion-ready"].contains(state) else {invalidCount += 1;return false}
            if state=="paused" || state=="error" {interruptions += 1}
            if p.measuredAt >= (packets.filter{$0.kind == .state}.map(\.measuredAt).max() ?? -1){watchState=state}
        }
        if requiresPacketReceipt {var seen=transferReceivedSequences ?? Set(packets.map(\.sequence));seen.insert(p.sequence);transferReceivedSequences=seen}
        packets.append(p);return true
    }
    var barSets: [FighterBarSet] {packets.filter{packet in stoppedAt.map{end in packet.measuredAt<=end} ?? true}.compactMap(\.barSet).filter{$0.complete != false}.sorted{$0.startedAt < $1.startedAt}}
    var barProgress: [FighterBarSet] {packets.filter{packet in stoppedAt.map{end in packet.measuredAt<=end} ?? true}.compactMap(\.barSet).filter{$0.complete == false && ($0.link==nil || linkDisposition($0.link) == .issued)}}
    var hr: [FighterWatchPacket] {packets.filter{$0.kind == .heartRate}.sorted{$0.measuredAt < $1.measuredAt}}
    func trace()->[[String:Any]] {
        var segment=0
        var prev:FighterWatchPacket?
        return hr.map{p in
            if let prev, p.measuredAt-prev.measuredAt>Self.maxGapMs || p.segment != prev.segment {segment += 1}
            prev=p
            return ["offsetMs":p.measuredAt-startedAt,"bpm":p.bpm!,"segment":segment]
        }
    }
    func dictionary(now: Double)->[String:Any] {
        let latest=hr.last
        let end=stoppedAt ?? max(startedAt+1,min(now,startedAt+14_400_000))
        return ["sessionId":sessionId.uuidString,"sourceKind":"apple-watch","mode":mode.rawValue,
                "workoutId":workoutId.map{$0 as Any} ?? NSNull(),"profileGeneration":profileGeneration.map{$0 as Any} ?? NSNull(),
                "exerciseId":exerciseId.map{$0 as Any} ?? NSNull(),"setIndex":setIndex.map{$0 as Any} ?? NSNull(),
                "startedAt":startedAt,"elapsedMs":end-startedAt,"active":active,"sealed":sealedAt != nil,
                "reason":reason.map{$0 as Any} ?? NSNull(),"timingBasis":"watch-measured",
                "fitnessOptedIn":FighterFitnessExport.validID(fitnessSyncId),
                "fitnessFinishRequested":fitnessFinishAt != nil,
                "transferAcknowledged":transferFinalSequence != nil,"transferComplete":transferComplete,"unresolvedBarAttempts":unresolvedBarAttempts,"pendingBarReceipts":linkedBarCapture ? retainedPendingBarReceipts.map(\.dictionary):[],"pendingBarReceiptOverflow":unresolvedBarReceiptOverflow==true,
                "confirmedMaxBpm":confirmedMaxBpm.map{$0 as Any} ?? NSNull(),
                "observedCount":hr.count,"invalidCount":invalidCount,"interruptions":interruptions,
                "lastMeasuredAt":latest.map{$0.measuredAt as Any} ?? NSNull(),"lastBpm":latest.flatMap{$0.bpm}.map{$0 as Any} ?? NSNull(),
                "trace":trace(),"motionTrials":packets.compactMap{$0.wrist?.dictionary},"barSets":barSets.map(\.dictionary),
                "barRequest":barRequest.map{$0.dictionary as Any} ?? NSNull(),"barProgress":barProgress.map(\.dictionary),"watchState":watchState]
    }
}
