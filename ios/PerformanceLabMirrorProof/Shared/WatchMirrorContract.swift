import Foundation

/// Pure, ephemeral link contract. HKWorkoutSession supplies the system transport;
/// these IDs bind user consent and the exact diagnostic, not an athlete account.
enum MirrorHeartSource: String, CaseIterable, Hashable {
    case manual, strap, watch
}

struct WatchMirrorEnvelope: Codable, Equatable {
    enum Kind: String, Codable { case challenge, hello, grant, observation, revoke }
    let schemaVersion: Int
    let kind: Kind
    let consentID: UUID
    let linkID: UUID
    let workoutID: UUID?
    let issuedAtMs: Double
    let packet: WatchHeartRatePacket?

    static let schema = 1
    static let maxBytes = 4096
    static let controlAgeMs = 15_000.0

    static func control(_ kind: Kind, consentID: UUID, linkID: UUID,
                        workoutID: UUID? = nil, nowMs: Double) -> Self {
        .init(schemaVersion: schema, kind: kind, consentID: consentID,
              linkID: linkID, workoutID: workoutID, issuedAtMs: nowMs, packet: nil)
    }
    static func observation(_ packet: WatchHeartRatePacket, consentID: UUID,
                            linkID: UUID, nowMs: Double) -> Self {
        .init(schemaVersion: schema, kind: .observation, consentID: consentID,
              linkID: linkID, workoutID: packet.sessionID, issuedAtMs: nowMs, packet: packet)
    }

    var wellFormed: Bool {
        guard schemaVersion == Self.schema, issuedAtMs.isFinite else { return false }
        switch kind {
        case .challenge: return workoutID == nil && packet == nil
        case .hello, .grant: return workoutID != nil && packet == nil
        case .revoke: return packet == nil
        case .observation: return workoutID != nil && packet?.sessionID == workoutID
        }
    }
    func isFresh(atMs: Double) -> Bool {
        wellFormed && atMs.isFinite && issuedAtMs <= atMs &&
            atMs - issuedAtMs <= Self.controlAgeMs
    }
    func encoded() -> Data? {
        guard wellFormed, let data = try? JSONEncoder().encode(self), data.count <= Self.maxBytes else { return nil }
        return data
    }
    static func decode(_ data: Data) -> Self? {
        guard data.count <= maxBytes,
              let envelope = try? JSONDecoder().decode(Self.self, from: data),
              envelope.wellFormed else { return nil }
        return envelope
    }
}

enum PhoneMirrorDisposition: Equatable {
    case ignored
    case pending(UUID)
    case reply(WatchMirrorEnvelope)
    case accepted
    case unavailable
}

/// In production, a separate caller must bind this proof to a real local
/// athlete/session. This diagnostic keeps just a latest observation and a
/// transient identity. No HR accepted unless Watch route was explicitly armed,
/// native link attached and the initial specific remote workout confirmed.
struct PhoneWatchMirrorGate {
    struct Receipt: Equatable {
        let packet: WatchHeartRatePacket
        let linkID: UUID
        let receivedAtPhoneMs: Double
        let receivedAtPhoneUptimeMs: Double
        let gapBefore: Bool
    }

    private(set) var source: MirrorHeartSource = .manual
    private(set) var consentID: UUID?
    private(set) var linkID: UUID?
    private(set) var pendingWorkoutID: UUID?
    private(set) var boundWorkoutID: UUID?
    private(set) var latest: Receipt?
    private(set) var acceptedCount = 0

    private var armAtMs: Double?
    private var expiresAtUptimeMs: Double?
    private var mirrorStartMs: Double?
    private var lastPacket: WatchHeartRatePacket?
    private var usedLinks = Set<UUID>()
    private var breakBeforeNext = true
    private var confirmedLink = false
    private var grantAtMs: Double?

    var isArmed: Bool { consentID != nil }

    @discardableResult
    mutating func select(_ source: MirrorHeartSource, atMs: Double) -> WatchMirrorEnvelope? {
        let revoke = disarm(atMs: atMs)
        self.source = source
        return revoke
    }

    /// New user consent each time. Five-minute proof, not a production
    /// continuous workout duration. Wall clock and uptime are local to phone.
    @discardableResult
    mutating func arm(nowMs: Double, uptimeMs: Double) -> Bool {
        guard source == .watch, !isArmed, nowMs.isFinite, uptimeMs.isFinite, uptimeMs >= 0 else { return false }
        consentID = UUID()
        armAtMs = nowMs
        expiresAtUptimeMs = uptimeMs + 300_000
        acceptedCount = 0
        return true
    }

    func active(uptimeMs: Double) -> Bool {
        source == .watch && consentID != nil &&
            (expiresAtUptimeMs.map { uptimeMs.isFinite && uptimeMs >= $0 - 300_000 && uptimeMs < $0 } ?? false)
    }

    /// Caller must independently own the actual new mirrored HKWorkoutSession.
    /// Reject sessions started earlier than the local arm action; slight clock
    /// skew intentionally fails closed rather than accepting an old workout.
    mutating func attach(mirrorStartMs: Double, nowMs: Double,
                         uptimeMs: Double, newLinkID: UUID = UUID()) -> WatchMirrorEnvelope? {
        guard active(uptimeMs: uptimeMs), linkID == nil, !usedLinks.contains(newLinkID),
              let consentID, let armAtMs,
              mirrorStartMs.isFinite, nowMs.isFinite,
              mirrorStartMs >= armAtMs, mirrorStartMs <= nowMs else { return nil }
        usedLinks.insert(newLinkID)
        linkID = newLinkID
        self.mirrorStartMs = mirrorStartMs
        confirmedLink = false
        grantAtMs = nil
        pendingWorkoutID = nil
        latest = nil
        breakBeforeNext = true
        return .control(.challenge, consentID: consentID, linkID: newLinkID, nowMs: nowMs)
    }

    mutating func disconnect(link id: UUID) {
        guard linkID == id else { return }
        linkID = nil
        mirrorStartMs = nil
        pendingWorkoutID = nil
        confirmedLink = false
        grantAtMs = nil
        latest = nil
        breakBeforeNext = true
        // Retain bound workout and last accepted sample within this consent,
        // so reconnect must authenticate the same workout and cannot replay it.
    }

    mutating func noteUnavailable(link id: UUID) {
        guard linkID == id else { return }
        latest = nil
        breakBeforeNext = true
    }

    mutating func disarm(atMs: Double) -> WatchMirrorEnvelope? {
        let revoke: WatchMirrorEnvelope?
        if let consentID, let linkID {
            revoke = .control(.revoke, consentID: consentID, linkID: linkID,
                              workoutID: boundWorkoutID, nowMs: atMs)
        } else { revoke = nil }
        consentID = nil
        usedLinks.removeAll()
        linkID = nil
        pendingWorkoutID = nil
        boundWorkoutID = nil
        latest = nil
        lastPacket = nil
        armAtMs = nil
        expiresAtUptimeMs = nil
        mirrorStartMs = nil
        acceptedCount = 0
        confirmedLink = false
        grantAtMs = nil
        breakBeforeNext = true
        return revoke
    }

    /// Initial pairing is confirmed by a separate tap on the phone. A known
    /// same-workout reconnect can receive a new per-link grant automatically.
    mutating func confirmPending(nowMs: Double, uptimeMs: Double) -> WatchMirrorEnvelope? {
        guard active(uptimeMs: uptimeMs), let consentID, let linkID,
              boundWorkoutID == nil, let pendingWorkoutID, nowMs.isFinite else { return nil }
        boundWorkoutID = pendingWorkoutID
        self.pendingWorkoutID = nil
        confirmedLink = true
        grantAtMs = nowMs
        breakBeforeNext = true
        return .control(.grant, consentID: consentID, linkID: linkID,
                        workoutID: pendingWorkoutID, nowMs: nowMs)
    }

    mutating func receive(_ msg: WatchMirrorEnvelope, onLink actualLink: UUID,
                          nowMs: Double, uptimeMs: Double) -> PhoneMirrorDisposition {
        guard active(uptimeMs: uptimeMs), let consentID, let linkID,
              actualLink == linkID, msg.consentID == consentID, msg.linkID == linkID,
              msg.isFresh(atMs: nowMs) else { return .ignored }

        switch msg.kind {
        case .hello:
            guard let workoutID = msg.workoutID else { return .ignored }
            if let boundWorkoutID {
                guard workoutID == boundWorkoutID else { return .ignored }
                guard !confirmedLink else { return .ignored }
                confirmedLink = true
                grantAtMs = nowMs
                breakBeforeNext = true
                return .reply(.control(.grant, consentID: consentID, linkID: linkID,
                                       workoutID: workoutID, nowMs: nowMs))
            }
            guard pendingWorkoutID == nil || pendingWorkoutID == workoutID else { return .ignored }
            pendingWorkoutID = workoutID
            return .pending(workoutID)
        case .observation:
            guard confirmedLink, let boundWorkoutID, let p = msg.packet,
                  msg.workoutID == boundWorkoutID, p.sessionID == boundWorkoutID,
                  let mirrorStartMs, let grantAtMs else { return .ignored }
            // Non-optical-provenance Watch route only; a strap reading must
            // arrive on its separately selected, separately bound route.
            guard p.schemaVersion == WatchHeartRatePacket.schema,
                  p.source == WatchHeartRatePacket.sourceID,
                  p.physicalSensor == WatchHeartRatePacket.unknownPhysicalSensor,
                  p.segment >= 1, p.sequence >= 1,
                  [p.startMs,p.endMs,p.receivedAtMs,p.receivedAtUptimeMs,p.bpm].allSatisfy({ $0.isFinite }),
                  p.receivedAtUptimeMs >= 0, p.bpm > 0, p.bpm <= 300,
                  p.startMs >= max(mirrorStartMs, grantAtMs), p.startMs <= p.endMs, p.endMs <= p.receivedAtMs,
                  p.receivedAtMs <= msg.issuedAtMs, p.receivedAtMs - p.endMs <= WatchHeartRateGate.maxAgeMs,
                  nowMs >= p.endMs, nowMs - p.endMs <= WatchHeartRateGate.maxAgeMs else {
                noteUnavailable(link: actualLink)
                return .unavailable
            }
            if let previous = lastPacket {
                // Remote uptime is comparable only for this bound running Watch
                // workout, never to the phone's clock. Reject replay/reversal.
                guard p.sequence > previous.sequence, p.endMs > previous.endMs,
                      p.segment >= previous.segment,
                      p.receivedAtUptimeMs >= previous.receivedAtUptimeMs else { return .ignored }
            }
            if let receipt = latest, uptimeMs < receipt.receivedAtPhoneUptimeMs {
                noteUnavailable(link: actualLink)
                return .unavailable
            }
            let gap = breakBeforeNext || (lastPacket.map {
                p.sequence != $0.sequence + 1 || p.segment != $0.segment || p.endMs - $0.endMs > 5_000
            } ?? true)
            latest = Receipt(packet: p, linkID: linkID, receivedAtPhoneMs: nowMs,
                             receivedAtPhoneUptimeMs: uptimeMs, gapBefore: gap)
            lastPacket = p
            breakBeforeNext = false
            acceptedCount += 1
            return .accepted
        case .challenge, .grant, .revoke: return .ignored
        }
    }

    func current(nowMs: Double, uptimeMs: Double) -> Receipt? {
        guard active(uptimeMs: uptimeMs), confirmedLink, let latest,
              latest.linkID == linkID, nowMs.isFinite,
              nowMs >= latest.receivedAtPhoneMs, uptimeMs >= latest.receivedAtPhoneUptimeMs,
              nowMs - latest.packet.endMs <= WatchHeartRateGate.maxAgeMs,
              latest.receivedAtPhoneMs - latest.packet.endMs + uptimeMs - latest.receivedAtPhoneUptimeMs <= WatchHeartRateGate.maxAgeMs else { return nil }
        return latest
    }
}

/// Sender exists only for an explicitly opted-in, user-started Watch diagnostic;
/// a live HKWorkoutSession must independently be verified by the native adapter.
struct WatchMirrorSenderGate {
    let workoutID: UUID
    private(set) var consentID: UUID?
    private(set) var linkID: UUID?
    private var lastChallengeMs: Double?
    private var grantedAtMs: Double?
    private var lastSentSequence = 0
    var granted: Bool { grantedAtMs != nil }

    init(workoutID: UUID) { self.workoutID = workoutID }

    mutating func handle(_ msg: WatchMirrorEnvelope, nowMs: Double) -> WatchMirrorEnvelope? {
        guard msg.isFresh(atMs: nowMs) else { return nil }
        switch msg.kind {
        case .challenge:
            guard lastChallengeMs.map({ msg.issuedAtMs > $0 }) ?? true else { return nil }
            consentID = msg.consentID
            linkID = msg.linkID
            lastChallengeMs = msg.issuedAtMs
            grantedAtMs = nil
            return .control(.hello, consentID: msg.consentID, linkID: msg.linkID,
                            workoutID: workoutID, nowMs: nowMs)
        case .grant:
            guard msg.consentID == consentID, msg.linkID == linkID,
                  msg.workoutID == workoutID, grantedAtMs == nil,
                  lastChallengeMs.map({ msg.issuedAtMs >= $0 }) ?? false else { return nil }
            grantedAtMs = nowMs
            return nil
        case .revoke:
            guard msg.consentID == consentID, msg.linkID == linkID,
                  msg.workoutID == nil || msg.workoutID == workoutID else { return nil }
            invalidateLink()
            return nil
        case .hello, .observation: return nil
        }
    }

    mutating func invalidateLink() {
        consentID = nil
        linkID = nil
        grantedAtMs = nil
        // retain lastChallenge timestamp and lastSentSequence to reject replay
    }

    mutating func observation(_ packet: WatchHeartRatePacket, nowMs: Double) -> WatchMirrorEnvelope? {
        guard let consentID, let linkID, let grantedAtMs,
              nowMs.isFinite, nowMs >= grantedAtMs, nowMs - grantedAtMs < 300_000,
              packet.schemaVersion == WatchHeartRatePacket.schema,
              packet.sessionID == workoutID, packet.sequence > lastSentSequence,
              packet.segment >= 1, [packet.startMs, packet.endMs, packet.receivedAtMs,
                                    packet.receivedAtUptimeMs, packet.bpm].allSatisfy({ $0.isFinite }),
              packet.bpm > 0, packet.bpm <= 300, packet.receivedAtUptimeMs >= 0,
              packet.startMs <= packet.endMs, packet.endMs <= packet.receivedAtMs,
              packet.source == WatchHeartRatePacket.sourceID,
              packet.physicalSensor == WatchHeartRatePacket.unknownPhysicalSensor,
              packet.startMs >= grantedAtMs, packet.receivedAtMs <= nowMs,
              nowMs - packet.endMs <= WatchHeartRateGate.maxAgeMs else { return nil }
        lastSentSequence = packet.sequence
        return .observation(packet, consentID: consentID, linkID: linkID, nowMs: nowMs)
    }
}
