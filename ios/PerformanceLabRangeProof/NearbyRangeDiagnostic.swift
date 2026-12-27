import Foundation
import NearbyInteraction

// Native SDK proof of user-initiated peer ranging. A future paired app must
// bind trusted peer transport and visible trial start/stop to these calls.
// No global discovery, automatic token publication, precision claims, live
// cue, GPS fallback, background workaround, camera assistance or persistence.
// NI itself is NOT authentication.
@available(iOS 17.0, watchOS 10.0, *)
final class NearbyRangeDiagnostic: NSObject, NISessionDelegate {
    enum Mode: String { case standard, extended }
    enum StartError: Error { case requiresExplicitConsent, alreadyActive, unsupported, missingToken, wrongTrial, invalidPeer, unsupportedExtended }
    private var session: NISession?
    private var ownToken: NIDiscoveryToken?
    private var peerToken: NIDiscoveryToken?
    private var configuration: NINearbyPeerConfiguration?
    private var deadline: DispatchWorkItem?
    private(set) var ledger: RangeObservationLedger?
    private var mode: Mode = .standard
    var onChanged: (() -> Void)?
    static var supportsStandard: Bool { NISession.deviceCapabilities.supportsPreciseDistanceMeasurement }
    static var supportsExtended: Bool { NISession.deviceCapabilities.supportsExtendedDistanceMeasurement }
    private var nowMs: Double { ProcessInfo.processInfo.systemUptime * 1000 }

    // Return ephemeral discovery token bytes only for authenticated paired
    // transport agreed by the product, never for logs/analytics/backups.
    func begin(trialID: UUID, mode: Mode, explicitConsent: Bool) throws -> Data {
        dispatchPrecondition(condition: .onQueue(.main))
        guard explicitConsent else { throw StartError.requiresExplicitConsent }
        guard session == nil else { throw StartError.alreadyActive }
        guard Self.supportsStandard else { throw StartError.unsupported }
        guard mode != .extended || Self.supportsExtended else { throw StartError.unsupportedExtended }
        let s=NISession()
        s.delegate=self; s.delegateQueue = .main
        guard let token=s.discoveryToken else { s.invalidate();throw StartError.missingToken }
        let encoded: Data
        do {encoded=try NSKeyedArchiver.archivedData(withRootObject:token,requiringSecureCoding:true)}
        catch {s.delegate=nil;s.invalidate();throw error}
        ownToken=token;self.mode=mode;session=s
        ledger=RangeObservationLedger(trialID:trialID,startedUptimeMs:nowMs,extendedRequested:mode == .extended)
        let timer=DispatchWorkItem { [weak self] in self?.stop(reason:"time-limit") }
        deadline=timer;DispatchQueue.main.asyncAfter(deadline:.now()+120,execute:timer)
        onChanged?()
        return encoded
    }
    // No silent standard-mode fallback. The verifiedPeer flag must come from
    // the trusted paired transport, not a peer-provided network payload.
    // This proof alone is not peer authentication or Watch Connectivity.
    func receivePeerToken(_ encoded: Data, trialID: UUID, verifiedPeer: Bool) throws {
        dispatchPrecondition(condition:.onQueue(.main))
        guard verifiedPeer else {throw StartError.invalidPeer}
        guard let s=session,let l=ledger,l.active,l.trialID==trialID,nowMs<l.endsAt else {throw StartError.wrongTrial}
        guard peerToken==nil,let myToken=ownToken,encoded.count>0,encoded.count<=32768,
              let peer=try NSKeyedUnarchiver.unarchivedObject(ofClass:NIDiscoveryToken.self,from:encoded),peer != myToken,
              peer.deviceCapabilities.supportsPreciseDistanceMeasurement else{throw StartError.invalidPeer}
        if mode == .extended && (!Self.supportsExtended || !peer.deviceCapabilities.supportsExtendedDistanceMeasurement) {
            stop(reason:"peer-extended-unsupported");throw StartError.unsupportedExtended
        }
        let config=NINearbyPeerConfiguration(peerToken:peer)
        config.isExtendedDistanceMeasurementEnabled = (mode == .extended)
        peerToken=peer;configuration=config
        s.run(config)
        onChanged?()
    }
    func stop(reason: String = "user-stopped") {
        dispatchPrecondition(condition:.onQueue(.main))
        deadline?.cancel();deadline=nil
        let s=session;session=nil;ownToken=nil;peerToken=nil;configuration=nil
        if ledger?.active == true {ledger?.finish(reason,at:nowMs)}
        s?.delegate=nil;s?.invalidate()
        onChanged?()
    }
    private func check(_ sender: NISession)->Bool {
        guard sender===session,let l=ledger,l.active else{return false}
        if nowMs>=l.endsAt {stop(reason:"time-limit");return false}
        return true
    }
    private func observe(_ outcome: RangeObservationLedger.Outcome, meters: Double?=nil) {
        ledger?.observe(outcome,radialMeters:meters,at:nowMs)
        if ledger?.active != true {stop(reason:ledger?.endReason ?? "trial-ended")}
        else {onChanged?()}
    }
    func session(_ session: NISession, didUpdate nearbyObjects: [NINearbyObject]) {
        guard check(session),let token=peerToken else{return}
        let matching=nearbyObjects.filter { $0.discoveryToken==token }
        guard matching.count==1,let d=matching.first?.distance else{observe(.unavailable);return}
        observe(.radial,meters:Double(d))
    }
    func session(_ session: NISession, didRemove nearbyObjects: [NINearbyObject], reason: NINearbyObject.RemovalReason) {
        guard check(session),let token=peerToken,nearbyObjects.contains(where:{$0.discoveryToken==token}) else{return}
        observe(.removed)
    }
    func sessionWasSuspended(_ session: NISession) {
        guard check(session) else{return}
        observe(.suspended)
    }
    func sessionSuspensionEnded(_ session: NISession) {
        guard check(session),let config=configuration else{return}
        observe(.resumed)
        if check(session) {session.run(config)}
    }
    func session(_ session: NISession, didInvalidateWith error: Error) {
        guard session===self.session else{return}
        observe(.invalidated)
    }
}
