import Foundation
import HealthKit
import SwiftUI

/// Proof adapter: never starts a primary workout, asks for Health reads/writes,
/// or persists data. The system may launch the iPhone app for incoming mirrors;
/// registering at launch does not arm the proof or accept any measurements.
@MainActor
final class PhoneWatchMirrorDiagnostic: NSObject, ObservableObject {
    static let shared = PhoneWatchMirrorDiagnostic()

    @Published private(set) var gate = PhoneWatchMirrorGate()
    @Published private(set) var status = "Choose Watch heart rate, then allow a test connection."
    private let store = HKHealthStore()
    private var registered = false
    private var mirroredSession: HKWorkoutSession?
    private var expiry: Task<Void, Never>?

    func registerAtLaunch() {
        guard !registered, HKHealthStore.isHealthDataAvailable() else { return }
        registered = true
        store.workoutSessionMirroringStartHandler = { [weak self] incoming in
            Task { @MainActor in self?.acceptNativeMirror(incoming) }
        }
    }

    func select(_ source: MirrorHeartSource) {
        // Selecting a different source revokes the proof immediately, not a
        // silent failover to the incoming Watch data.
        guard source != gate.source else { return }
        let old = mirroredSession
        let revoke = gate.select(source, atMs: nowMs)
        detachNative()
        if let old, let revoke { sendRevocation(revoke, session: old) }
        status = source == .watch ? "Watch selected. Listening is off until you allow it." :
            "Watch HR disabled. This proof will not replace your selected source."
    }

    func arm() {
        registerAtLaunch()
        guard registered else {
            status = "HealthKit mirroring unavailable on this iPhone."
            return
        }
        guard gate.arm(nowMs: nowMs, uptimeMs: uptimeMs), let consent = gate.consentID else { return }
        status = "Waiting for a new Watch workout diagnostic. Start the Watch proof now."
        expiry = Task { @MainActor [weak self] in
            do { try await Task.sleep(nanoseconds: 300_000_000_000) }
            catch { return }
            guard let self, self.gate.consentID == consent else { return }
            self.stop(note: "The test permission expired. No data retained.")
        }
    }

    func confirmWatchWorkout() {
        guard let session = mirroredSession, session.state == .running,
              let grant = gate.confirmPending(nowMs: nowMs, uptimeMs: uptimeMs) else { return }
        status = "Specific Watch workout approved. Waiting for a new sample."
        send(grant, session: session)
    }

    func stop(note: String = "Listening stopped; no readings retained.") {
        let old = mirroredSession
        let revoke = gate.disarm(atMs: nowMs)
        detachNative()
        if let old, let revoke { sendRevocation(revoke, session: old) }
        status = note
    }

    private func detachNative() {
        expiry?.cancel()
        expiry = nil
        mirroredSession?.delegate = nil
        mirroredSession = nil
    }

    private var nowMs: Double { Date().watchProofMilliseconds }
    private var uptimeMs: Double { ProcessInfo.processInfo.systemUptime * 1_000 }

    private func acceptNativeMirror(_ incoming: HKWorkoutSession) {
        guard incoming.type == .mirrored, gate.active(uptimeMs: uptimeMs) else { return }
        // Never let another instance silently replace a still-owned transport.
        // Apple's disconnect callback releases it before a new link is bound.
        guard mirroredSession == nil else { return }
        mirroredSession = incoming
        incoming.delegate = self
        status = "An incoming Watch transport was detected. Checking the workout identity."
        if incoming.state == .running { challengeIfReady(incoming) }
    }

    private func challengeIfReady(_ session: HKWorkoutSession) {
        guard mirroredSession === session, session.state == .running,
              gate.linkID == nil else { return }
        guard let start = session.startDate,
              let challenge = gate.attach(mirrorStartMs: start.watchProofMilliseconds,
                                          nowMs: nowMs, uptimeMs: uptimeMs) else {
            status = "Workout started before listening, or the start time is unavailable. Start a new proof."
            releaseLink(session)
            return
        }
        send(challenge, session: session)
    }

    private func send(_ envelope: WatchMirrorEnvelope, session: HKWorkoutSession) {
        guard mirroredSession === session, gate.linkID == envelope.linkID,
              let data = envelope.encoded() else { return }
        session.sendToRemoteWorkoutSession(data: data) { [weak self] success, error in
            Task { @MainActor in
                guard let self, self.mirroredSession === session,
                      self.gate.linkID == envelope.linkID, !success || error != nil else { return }
                self.releaseLink(session)
                self.status = "Watch transport failed. Waiting for a new link, or stop and start again."
            }
        }
    }

    /// Revoking local consent clears all data first; sending this best-effort
    /// message does not affect or terminate the Watch's own workout.
    private func sendRevocation(_ envelope: WatchMirrorEnvelope, session: HKWorkoutSession) {
        guard let data = envelope.encoded() else { return }
        session.sendToRemoteWorkoutSession(data: data) { _, _ in }
    }

    private func releaseLink(_ session: HKWorkoutSession) {
        guard mirroredSession === session else { return }
        if let link = gate.linkID { gate.disconnect(link: link) }
        session.delegate = nil
        mirroredSession = nil
        // Consent and expiry stay active for a reconnect of the exact same
        // Watch diagnostic; new workout identity will be refused until rearm.
    }

    private func handleData(_ messages: [Data], session: HKWorkoutSession) {
        guard mirroredSession === session, session.state == .running,
              let link = gate.linkID, gate.active(uptimeMs: uptimeMs) else { return }
        // HealthKit can deliver batches after suspension. Bound the proof's
        // work and receipt timing; no old cached value is presented as current.
        guard messages.count <= 128 else {
            gate.noteUnavailable(link: link)
            status = "Buffered data exceeded the diagnostic limit. Waiting for new data."
            return
        }
        for data in messages {
            guard mirroredSession === session, gate.linkID == link,
                  let msg = WatchMirrorEnvelope.decode(data) else { continue }
            switch gate.receive(msg, onLink: link, nowMs: nowMs, uptimeMs: uptimeMs) {
            case .pending:
                status = "Watch requests this test connection. Approve the workout to receive HR."
            case .reply(let grant):
                status = "Same approved workout reconnected. Waiting for a new reading."
                send(grant, session: session)
            case .accepted:
                status = "Current Watch HealthKit reading. Physical sensor origin unconfirmed."
            case .unavailable:
                status = "Unusable or stale Watch reading. No current measurement."
            case .ignored:
                break
            }
        }
    }

    private func stateChanged(_ session: HKWorkoutSession, to state: HKWorkoutSessionState) {
        guard mirroredSession === session else { return }
        switch state {
        case .running:
            if gate.linkID == nil { challengeIfReady(session) }
        case .paused:
            if let link = gate.linkID { gate.noteUnavailable(link: link) }
            status = "Watch workout paused. No current reading."
        case .ended, .stopped:
            stop(note: "Watch workout ended. Listening stopped and readings cleared.")
        default: break
        }
    }
}

extension PhoneWatchMirrorDiagnostic: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession,
                                    didChangeTo toState: HKWorkoutSessionState,
                                    from fromState: HKWorkoutSessionState, date: Date) {
        Task { @MainActor [weak self] in
            self?.stateChanged(workoutSession, to: toState)
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        Task { @MainActor [weak self] in
            guard let self, self.mirroredSession === workoutSession else { return }
            self.releaseLink(workoutSession)
            self.status = "Mirrored workout interrupted. No current reading."
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession,
                                    didReceiveDataFromRemoteWorkoutSession data: [Data]) {
        Task { @MainActor [weak self] in
            self?.handleData(data, session: workoutSession)
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession,
                                    didDisconnectFromRemoteDeviceWithError error: Error?) {
        Task { @MainActor [weak self] in
            guard let self, self.mirroredSession === workoutSession else { return }
            self.releaseLink(workoutSession)
            self.status = "Watch disconnected. A reconnect must identify the same approved workout."
        }
    }
}
