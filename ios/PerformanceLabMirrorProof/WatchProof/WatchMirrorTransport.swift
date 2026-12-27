import Foundation
import HealthKit
import SwiftUI

/// The existing workout owner supplies its sole primary workout. This sink
/// must never create, pause, end or save a separate workout. Only start/stop
/// Apple mirroring, and send a bounded live stream after both approvals.
@MainActor
final class WatchMirrorTransport: ObservableObject, WatchDiagnosticMirrorSink {
    @Published private(set) var status = "Phone link disabled."
    private weak var workout: HKWorkoutSession?
    private var sender: WatchMirrorSenderGate?
    private var generation: UUID?
    private var outstanding: UUID?

    private var nowMs: Double { Date().watchProofMilliseconds }

    func attach(session: HKWorkoutSession, workoutID: UUID) {
        guard workout == nil, session.type == .primary, session.state == .running else { return }
        let gen = UUID()
        generation = gen
        workout = session
        sender = WatchMirrorSenderGate(workoutID: workoutID)
        status = "Starting the system phone link; no HR sent until phone approval."
        session.startMirroringToCompanionDevice { [weak self] success, error in
            Task { @MainActor in
                if let self, self.workout === session, self.generation == gen {
                    if !success || error != nil {
                        self.sender?.invalidateLink()
                        self.status = "Couldn't start the phone link. Local Watch test continues."
                    } else if self.sender?.granted != true {
                        self.status = "Waiting for the iPhone to allow this Watch workout."
                    }
                } else if success {
                    // Explicit stop may precede this asynchronous success.
                    // Tear down the late mirror on that same owned session.
                    session.stopMirroringToCompanionDevice { _, _ in }
                }
            }
        }
    }

    func observe(_ packet: WatchHeartRatePacket, session: HKWorkoutSession) {
        // Do not queue unbounded or stale packets. Missing sends are visible as
        // sequence gaps to the phone, and never fabricated/replayed later.
        guard workout === session, session.state == .running, outstanding == nil,
              let message = sender?.observation(packet, nowMs: nowMs),
              let data = message.encoded() else { return }
        let token = UUID()
        outstanding = token
        session.sendToRemoteWorkoutSession(data: data) { [weak self] success, error in
            Task { @MainActor in
                guard let self, self.workout === session, self.outstanding == token else { return }
                self.outstanding = nil
                if !success || error != nil {
                    self.sender?.invalidateLink()
                    self.status = "Phone link interrupted. Local Watch test continues; waiting for a fresh phone challenge."
                }
            }
        }
    }

    func received(_ messages: [Data], from session: HKWorkoutSession) {
        guard workout === session, session.state == .running || session.state == .paused,
              messages.count <= 128 else { return }
        for data in messages {
            guard let message = WatchMirrorEnvelope.decode(data),
                  session.state == .running || message.kind == .revoke else { continue }
            if let reply = sender?.handle(message, nowMs: nowMs), let payload = reply.encoded() {
                // A new challenge clears the old grant; any old completion
                // must not clear an in-flight send associated with the new link.
                outstanding = nil
                status = "Waiting for phone confirmation of this workout."
                session.sendToRemoteWorkoutSession(data: payload) { [weak self] success, error in
                    Task { @MainActor in
                        guard let self, self.workout === session, self.sender?.linkID == reply.linkID,
                              !success || error != nil else { return }
                        self.sender?.invalidateLink()
                        self.status = "Phone confirmation request failed."
                    }
                }
            } else if sender?.granted == true {
                status = "Phone has approved new Watch HR readings."
            } else if message.kind == .revoke, sender?.consentID == nil {
                outstanding = nil
                status = "Phone permission withdrawn. Local Watch test continues."
            }
        }
    }

    func transportDisconnected(session: HKWorkoutSession) {
        guard workout === session else { return }
        sender?.invalidateLink()
        outstanding = nil
        status = "Phone disconnected; no HR sent until a fresh grant."
    }

    func detach() {
        let previous = workout
        workout = nil
        generation = nil
        sender = nil
        outstanding = nil
        status = "Phone link disabled."
        // HealthKit may call completion after stop; attach handles late success
        // on the exact old session independently.
        previous?.stopMirroringToCompanionDevice { _, _ in }
    }
}
