import Foundation
import HealthKit
import SwiftUI
import WatchKit

/// A paired development proof may supply a sink for the exact, user-started
/// session. The standalone Watch proof supplies none and never transports data.
@MainActor
protocol WatchDiagnosticMirrorSink: AnyObject {
    func attach(session: HKWorkoutSession, workoutID: UUID)
    func observe(_ packet: WatchHeartRatePacket, session: HKWorkoutSession)
    func received(_ messages: [Data], from session: HKWorkoutSession)
    func transportDisconnected(session: HKWorkoutSession)
    func detach()
}

/// Owns one explicit Watch workout session. Diagnostics always discard. An
/// explicitly opted-in, linked personal workout may save only after completion
/// on the phone and an exclusive durable export reservation.
/// The system may collect its own Health measurements while a workout is active.
@MainActor
final class WatchWorkoutDiagnostic: NSObject, ObservableObject {
    enum Phase: Equatable {
        case idle, authorizing, starting, running, paused, stopping, recovering, error, unavailable

        var permitsStart: Bool {
            switch self {
            case .idle, .error: return true
            default: return false
            }
        }
        var permitsStop: Bool {
            switch self {
            case .authorizing, .starting, .running, .paused: return true
            default: return false
            }
        }

        var title: String {
            switch self {
            case .idle: return "Ready to test"
            case .authorizing: return "Waiting for permission"
            case .starting: return "Starting diagnostic"
            case .running: return "Diagnostic running"
            case .paused: return "Diagnostic paused"
            case .stopping: return "Ending diagnostic"
            case .recovering: return "Ending interrupted diagnostic"
            case .error: return "Diagnostic interrupted"
            case .unavailable: return "HealthKit unavailable"
            }
        }
    }

    static let shared = WatchWorkoutDiagnostic()

    @Published private(set) var phase: Phase = HKHealthStore.isHealthDataAvailable() ? .idle : .unavailable
    @Published private(set) var message = "No workout or readings saved by Fighter."
    @Published private(set) var gate: WatchHeartRateGate?

    private let healthStore = HKHealthStore()
    private let workoutType = HKObjectType.workoutType()
    private var heartRateType: HKQuantityType? { HKObjectType.quantityType(forIdentifier: .heartRate) }
    private var attempt: UUID?
    private var session: HKWorkoutSession?
    private var builder: HKLiveWorkoutBuilder?
    private var collectionPending = false
    private var collectionReady = false
    private var runningSince: Date?
    private var lastStateDate: Date?
    private var lastState: HKWorkoutSessionState?
    private var expiry: Task<Void, Never>?
    private var sessionEnded = false
    private var endRequested = false
    private var terminalError = false
    private var mirrorSink: WatchDiagnosticMirrorSink?
    private var mirrorStarted = false
    private var fitnessIdentity:String?
    private var finishingFitness=false
    private var fitnessFinalizing=false

    func configureFitness(_ identity:String?) {
        guard phase.permitsStart, session==nil, attempt==nil else{return}
        fitnessIdentity=Bundle.main.bundleIdentifier==FighterFitnessExport.watchBundle && FighterFitnessExport.validID(identity) ? identity:nil
    }
    /// Only the matching, fresh completed-phone-workout command may invoke this.
    /// A Watch STOP, timeout, interrupted/failed session or recovery always discards.
    func finishAuthorizedWorkout(_ identity:String) -> Bool {
        guard Bundle.main.bundleIdentifier==FighterFitnessExport.watchBundle,
              fitnessIdentity==identity, FighterFitnessExport.validID(identity),
              phase == .running, collectionReady, !endRequested, !terminalError,
              healthStore.authorizationStatus(for:workoutType) == .sharingAuthorized,
              session?.state == .running else{return false}
        let directory=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
             .appendingPathComponent("FighterFitnessExportReservations",isDirectory:true)
        guard FighterFitnessExport.reserve(identity,in:directory) else {
            requestEnd(error:true,note:"Fitness export already attempted or private reservation could not be made. No retry.");return false
        }
        finishingFitness=true
        requestEnd(error:false,note:"Completing the user-authorised live Fitness workout.")
        return true
    }

    /// Must be a separate explicit user choice while idle. A local-only
    /// diagnostic never attaches a transport; this preference is ephemeral.
    func configureMirror(_ sink: WatchDiagnosticMirrorSink?) {
        guard phase.permitsStart, session == nil, attempt == nil else { return }
        mirrorSink?.detach()
        mirrorSink = sink
        mirrorStarted = false
    }

    func disableMirror() {
        mirrorSink?.detach()
        mirrorSink = nil
        mirrorStarted = false
    }

    /// The only user entry that requests any Health authorization. Apple's
    /// workout-session API requires workout share authorization even though
    /// ordinary diagnostics discard the builder. An authorised full workout may
    /// finish it. Read HR only; no other data types are requested explicitly.
    func start() {
        guard phase.permitsStart, session == nil, attempt == nil else { return }
        guard HKHealthStore.isHealthDataAvailable(), let heartRateType else {
            phase = .unavailable
            disableMirror()
            message = "HealthKit is not available on this Watch."
            return
        }
        gate = nil
        let id = UUID()
        attempt = id
        phase = .authorizing
        message = mirrorSink == nil ? "Permission is needed for the Watch workout session. No data is sent to iPhone." :
            "Permission is needed for the Watch workout. New HR is sent only after phone approval."
        healthStore.requestAuthorization(toShare: [workoutType], read: [heartRateType]) { [weak self] success, error in
            Task { @MainActor in
                self?.authorizationReturned(id: id, succeeded: success, hadError: error != nil)
            }
        }
    }

    private func authorizationReturned(id: UUID, succeeded: Bool, hadError: Bool) {
        // Cancel can invalidate an outstanding OS authorization prompt.
        guard attempt == id, phase == .authorizing, session == nil else { return }
        guard succeeded, !hadError,
              healthStore.authorizationStatus(for: workoutType) == .sharingAuthorized else {
            attempt = nil
            phase = .error
            disableMirror()
            message = "Workout permission is unavailable or not granted. Check Health settings to try again."
            return
        }
        // HealthKit intentionally does not reveal the user's HR read decision.
        // No reading is ever shown until an actual current sample arrives.
        let config = HKWorkoutConfiguration()
        config.activityType = fitnessIdentity != nil ? .other : .traditionalStrengthTraining
        config.locationType = fitnessIdentity != nil ? .unknown : .indoor
        do {
            let workout = try HKWorkoutSession(healthStore: healthStore, configuration: config)
            let liveBuilder = workout.associatedWorkoutBuilder()
            session = workout
            builder = liveBuilder
            collectionPending = true
            collectionReady = false
            runningSince = nil
            lastStateDate = nil
            lastState = nil
            sessionEnded = false
            endRequested = false
            terminalError = false
            phase = .starting
            message = "Waiting for the live workout collection."
            let start = Date()
            gate = WatchHeartRateGate(sessionID: id, sessionStartMs: start.watchProofMilliseconds)
            workout.delegate = self
            liveBuilder.delegate = self
            liveBuilder.dataSource = HKLiveWorkoutDataSource(healthStore: healthStore, workoutConfiguration: config)
            workout.startActivity(with: start)
            // Diagnostic-only bound (not a future full-session limit).
            expiry = Task { @MainActor [weak self] in
                do { try await Task.sleep(nanoseconds: 14_400_000_000_000) }
                catch { return }
                guard let self, self.attempt == id, self.session != nil else { return }
                self.requestEnd(error: false, note: "Four-hour diagnostic limit reached. Discarding the workout.")
            }
            liveBuilder.beginCollection(withStart: start) { [weak self] success, error in
                Task { @MainActor in
                    self?.collectionReturned(id: id, succeeded: success, hadError: error != nil)
                }
            }
        } catch {
            attempt = nil
            session = nil
            builder = nil
            gate = nil
            phase = .error
            disableMirror()
            message = "Watch couldn't create the workout session. End any other workout before trying again."
        }
    }

    private func collectionReturned(id: UUID, succeeded: Bool, hadError: Bool) {
        guard attempt == id, session != nil else { return }
        collectionPending = false
        if endRequested || sessionEnded {
            if session?.state == .ended { sessionEnded = true }
            finalizeIfPossible()
            return
        }
        guard succeeded, !hadError else {
            requestEnd(error: true, note: "The live collection could not start.")
            return
        }
        collectionReady = true
        activateIfReady()
    }

    private func activateIfReady() {
        guard collectionReady, !endRequested, !sessionEnded, let runningSince,
              session?.state == .running else { return }
        gate?.beginSegment(atMs: runningSince.watchProofMilliseconds)
        phase = .running
        message = "Waiting for a fresh HR sample. If none appears, check Watch fit and Health read access."
        if !mirrorStarted, let mirrorSink, let session, let attempt {
            mirrorStarted = true
            mirrorSink.attach(session: session, workoutID: attempt)
        }
    }

    /// Stopping a proof always discards. If Start is waiting on permission,
    /// invalidate that attempt; its callback cannot launch a session later.
    func stop() {
        guard phase.permitsStop else { return }
        if phase == .authorizing, session == nil {
            attempt = nil
            gate = nil
            fitnessIdentity=nil
            phase = .idle
            disableMirror()
            message = "Diagnostic cancelled; no workout started."
            return
        }
        requestEnd(error: false, note: "Stopping and discarding the test workout.")
    }

    private func requestEnd(error: Bool, note: String) {
        guard let workout = session else { return }
        if error { terminalError = true;finishingFitness=false }
        if !endRequested || error { message = note }
        gate?.endSegment()
        runningSince = nil
        phase = .stopping
        if !endRequested {
            disableMirror()
            expiry?.cancel()
            expiry = nil
            endRequested = true
            if workout.state == .ended {
                sessionEnded = true
            } else {
                workout.end()
            }
        }
        // Discard only once the pending beginCollection callback and workout
        // termination have both completed. No new session is allowed in between.
        finalizeIfPossible()
    }

    private func finalizeIfPossible() {
        guard endRequested, sessionEnded, !collectionPending else { return }
        if fitnessFinalizing { return }
        if finishingFitness, !terminalError, let id=fitnessIdentity, let live=builder, let token=attempt {
            fitnessFinalizing=true
            let endDate=lastStateDate ?? Date()
            live.addMetadata([HKMetadataKeySyncIdentifier:id,HKMetadataKeySyncVersion:NSNumber(value:1)]) { [weak self] metaOK, metaError in
                Task { @MainActor in
                    guard let self,self.attempt==token,self.builder===live else{return}
                    guard metaOK,metaError==nil,!self.terminalError else {
                        self.resetAfterEnding(exported:false,exportFailure:true,discard:true);return
                    }
                    live.endCollection(withEnd:endDate) { [weak self] ended,error in
                        Task { @MainActor in
                            guard let self,self.attempt==token,self.builder===live else{return}
                            guard ended,error==nil,!self.terminalError,self.healthStore.authorizationStatus(for:self.workoutType) == .sharingAuthorized else {
                                self.resetAfterEnding(exported:false,exportFailure:true,discard:true);return
                            }
                            live.finishWorkout { [weak self] _,error in
                                Task { @MainActor in
                                    guard let self,self.attempt==token,self.builder===live else{return}
                                    // nil,nil means a successful save whose sample may be inaccessible while locked.
                                    // An ambiguous or failed once-only export is never retried automatically.
                                    self.resetAfterEnding(exported:error==nil,exportFailure:error != nil,discard:false)
                                }
                            }
                        }
                    }
                }
            }
            return
        }
        resetAfterEnding(exported:false,exportFailure:false,discard:true)
    }
    private func resetAfterEnding(exported:Bool,exportFailure:Bool,discard:Bool) {
        disableMirror()
        expiry?.cancel()
        expiry = nil
        builder?.delegate = nil
        if discard {builder?.discardWorkout()}
        session?.delegate = nil
        builder = nil
        session = nil
        attempt = nil
        gate = nil
        collectionReady = false
        runningSince = nil
        lastStateDate = nil
        lastState = nil
        endRequested = false
        sessionEnded = false
        phase = terminalError || exportFailure ? .error : .idle
        if exported {message="Fitness workout saved by HealthKit. Check the Workout in Fitness."}
        else if exportFailure {message="Fitness save not confirmed. No automatic retry; check Fitness before another attempt."}
        else if !terminalError { message = "Diagnostic ended and discarded by Fighter. No readings retained." }
        fitnessIdentity=nil;finishingFitness=false;fitnessFinalizing=false
        terminalError = false
    }

    private func applyState(_ workout: HKWorkoutSession, to state: HKWorkoutSessionState, at date: Date) {
        guard session === workout else { return }
        // Delegate arrivals may be delayed while the app is suspended.
        // Do not let an earlier callback overwrite a newer workout state.
        if state != .ended, let previousDate = lastStateDate,
           date < previousDate || (date == previousDate && state == lastState) { return }
        lastStateDate = date
        lastState = state
        switch state {
        case .running:
            // A stop during begin/start may reach HealthKit before the session
            // is actually running. An observed late transition must not leave
            // the cancelled diagnostic alive.
            guard !endRequested else {
                if workout.state == .running { workout.end() }
                return
            }
            runningSince = date
            activateIfReady()
        case .paused:
            // A pause/remote interruption revokes export eligibility for this session.
            fitnessIdentity=nil
            guard !endRequested else {
                if workout.state == .paused { workout.end() }
                return
            }
            runningSince = nil
            gate?.endSegment()
            phase = .paused
            message = "Paused. No current reading until a new running segment."
        case .ended:
            disableMirror()
            sessionEnded = true
            if !endRequested {
                terminalError = true;finishingFitness=false
                message = "Workout ended unexpectedly. Start a new diagnostic when ready."
                endRequested = true
            }
            gate?.endSegment()
            phase = .stopping
            finalizeIfPossible()
        case .stopped:
            // HealthKit may reach stopped before ended. Do not leave an owned
            // diagnostic session active in that intermediate state.
            if endRequested {
                if workout.state == .stopped { workout.end() }
            } else {
                requestEnd(error: true, note: "Workout stopped; discarding diagnostics.")
            }
        case .notStarted, .prepared:
            break
        @unknown default:
            requestEnd(error: true, note: "Unknown workout state. Diagnostic will end.")
        }
    }

    private func accept(builder source: HKLiveWorkoutBuilder, bpm: Double?,
                        start: Date?, end: Date?, observedAt: Date, uptimeMs: Double) {
        guard builder === source, phase == .running, !endRequested,
              collectionReady, session?.state == .running else { return }
        guard let bpm, let start, let end else {
            gate?.markUnavailable()
            message = "No complete timestamped HR sample. Waiting for a new reading."
            return
        }
        switch gate?.record(bpm: bpm, startMs: start.watchProofMilliseconds, endMs: end.watchProofMilliseconds,
                            receivedAtMs: observedAt.watchProofMilliseconds, receivedAtUptimeMs: uptimeMs) {
        case .some(.accepted(let packet)):
            message = "Watch HealthKit reading. Sensor origin is not confirmed."
            if let session { mirrorSink?.observe(packet, session: session) }
        case .some(.rejected):
            message = "Unusable reading. Waiting for a fresh sample."
        case .some(.ignoredDuplicateOrOld), .none:
            break
        }
    }

    /// If Watch relaunches us after an interrupted diagnostic, recover it solely
    /// to end and discard. Never silently resume data collection after a crash.
    func recoverInterruptedDiagnostic() {
        guard session == nil, attempt == nil else { return }
        guard HKHealthStore.isHealthDataAvailable() else { return }
        phase = .recovering
        message = "Checking for an interrupted test workout."
        let id = UUID()
        attempt = id
        healthStore.recoverActiveWorkoutSession { [weak self] recovered, error in
            Task { @MainActor in
                guard let self, self.attempt == id, self.phase == .recovering else { return }
                guard let recovered, error == nil else {
                    self.attempt = nil
                    self.phase = .error
                    self.message = "Couldn't recover the interrupted workout. Check active workouts before retrying."
                    return
                }
                self.session = recovered
                self.builder = recovered.associatedWorkoutBuilder()
                self.collectionPending = false
                self.collectionReady = false
                self.lastStateDate = nil
                self.lastState = nil
                self.sessionEnded = recovered.state == .ended
                self.endRequested = false
                self.terminalError = false
                self.fitnessIdentity=nil;self.finishingFitness=false
                recovered.delegate = self
                self.requestEnd(error: false, note: "Recovered diagnostic will be discarded, not resumed.")
            }
        }
    }
}

extension WatchWorkoutDiagnostic: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession,
                                    didReceiveDataFromRemoteWorkoutSession data: [Data]) {
        Task { @MainActor [weak self] in
            guard let self, self.session === workoutSession,
                  (self.phase == .running || self.phase == .paused), !self.endRequested else { return }
            self.mirrorSink?.received(data, from: workoutSession)
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession,
                                    didDisconnectFromRemoteDeviceWithError error: Error?) {
        Task { @MainActor [weak self] in
            guard let self, self.session === workoutSession else { return }
            self.mirrorSink?.transportDisconnected(session: workoutSession)
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession,
                                    didChangeTo toState: HKWorkoutSessionState,
                                    from fromState: HKWorkoutSessionState, date: Date) {
        Task { @MainActor [weak self] in
            self?.applyState(workoutSession, to: toState, at: date)
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        Task { @MainActor [weak self] in
            guard let self, self.session === workoutSession else { return }
            self.requestEnd(error: true, note: "Workout interrupted or failed. Check for another active workout.")
        }
    }
}

extension WatchWorkoutDiagnostic: HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

    nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder,
                                    didCollectDataOf collectedTypes: Set<HKSampleType>) {
        guard let type = HKObjectType.quantityType(forIdentifier: .heartRate),
              collectedTypes.contains(type) else { return }
        // Extract one actual observation from the builder; don't treat a delegate
        // callback as an HR sample. No set/rep/aggregation here.
        let stat = workoutBuilder.statistics(for: type)
        let interval = stat?.mostRecentQuantityDateInterval()
        let bpm = stat?.mostRecentQuantity()?.doubleValue(for: HKUnit.count().unitDivided(by: HKUnit.minute()))
        let observedAt = Date()
        let uptimeMs = ProcessInfo.processInfo.systemUptime * 1_000
        Task { @MainActor [weak self] in
            self?.accept(builder: workoutBuilder, bpm: bpm, start: interval?.start, end: interval?.end,
                         observedAt: observedAt, uptimeMs: uptimeMs)
        }
    }
}
