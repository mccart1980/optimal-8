import Foundation
import CoreMotion
import SwiftUI

@MainActor
final class WatchWristMotionDiagnostic: ObservableObject {
    @Published private(set) var ledger: WristMotionReceiptLedger?
    @Published private(set) var status = "Idle. No motion requested."
    @Published private(set) var running = false
    private let manager = CMMotionManager()
    private var deadline: Task<Void, Never>?
    private var activeTrial: UUID?

    func start(wrist: MotionSide, hand: MotionSide) {
        guard !running else { return }
        guard wrist == hand else {
            status = "Choose a working hand wearing this Watch. No measurement started."
            return
        }
        guard manager.isDeviceMotionAvailable,
              CMMotionManager.availableAttitudeReferenceFrames().contains(.xArbitraryZVertical) else {
            ledger = nil
            status = "Device motion or gravity-referenced frame unavailable. No data."
            return
        }
        let trial = UUID()
        activeTrial = trial
        ledger = WristMotionReceiptLedger(trial: trial, wrist: wrist, workingHand: hand,
                                         startUptime: ProcessInfo.processInfo.systemUptime)
        running = true
        status = "Waiting for actual motion samples…"
        // Requested interval only. Actual sensor coverage and timestamps are measured.
        manager.deviceMotionUpdateInterval = 0.02
        manager.startDeviceMotionUpdates(using: .xArbitraryZVertical, to: .main) { [weak self] data, error in
            let received = ProcessInfo.processInfo.systemUptime
            let sample = data.map { d in
                MotionReceipt(trial: trial, sensorSeconds: d.timestamp, receivedUptime: received,
                              gravityG: MotionVector(x: d.gravity.x, y: d.gravity.y, z: d.gravity.z),
                              userAccelerationG: MotionVector(x: d.userAcceleration.x, y: d.userAcceleration.y, z: d.userAcceleration.z),
                              rotationRadiansPerSecond: MotionVector(x: d.rotationRate.x, y: d.rotationRate.y, z: d.rotationRate.z))
            }
            Task { @MainActor [weak self] in
                guard let self, self.activeTrial == trial, self.running else { return }
                if let error {
                    self.stop(reason: "Motion unavailable: " + error.localizedDescription, referenceEligible: false)
                    return
                }
                guard let sample else { return }
                if let start = self.ledger?.startUptime, received >= start + 20 {
                    self.stop(reason: "20-second diagnostic ended.")
                    return
                }
                if self.ledger?.ingest(sample) == true { self.status = "Receiving wrist observations. Not bar velocity." }
            }
        }
        deadline = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 20_000_000_000)
            guard !Task.isCancelled, let self, self.activeTrial == trial else { return }
            self.stop(reason: "20-second diagnostic ended.")
        }
    }
    func stop(reason: String = "Stopped. No workout or motion saved.", referenceEligible: Bool = true) {
        guard running else { return }
        activeTrial = nil
        manager.stopDeviceMotionUpdates()
        deadline?.cancel()
        deadline = nil
        ledger?.end(referenceEligible: referenceEligible)
        running = false
        status = reason
    }
    func discard() {
        stop(reason: "Discarded. No workout or motion saved.")
        ledger = nil
        status = "Idle. No motion requested."
    }
}

struct WristMotionProofPanel: View {
    @StateObject private var model = WatchWristMotionDiagnostic()
    @State private var wrist: MotionSide = .left
    @State private var hand: MotionSide = .left
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            Divider()
            Text("Wrist motion proof").font(.headline)
            Text("20-second foreground test. Motion samples are held in memory only until cleared or this screen closes. No bar speed, rep counting, saving or sharing.").font(.footnote)
            Picker("Watch wrist", selection: $wrist) { ForEach(MotionSide.allCases) { Text($0.rawValue).tag($0) } }.disabled(model.running)
            Picker("Working hand", selection: $hand) { ForEach(MotionSide.allCases) { Text($0.rawValue).tag($0) } }.disabled(model.running)
            if model.running {
                Button("Stop motion", role: .destructive) { model.stop() }
            } else {
                Button("Start motion test") { model.start(wrist: wrist, hand: hand) }
                    .disabled(wrist != hand || scenePhase != .active)
                    .accessibilityIdentifier("wrist-motion-start")
            }
            Text(model.status).font(.footnote)
            TimelineView(.periodic(from: .now, by: 0.25)) { _ in
                if let frame = model.ledger?.current(at: ProcessInfo.processInfo.systemUptime) {
                    Text(String(format: "Upward wrist accel.: %.2f m/s²", frame.upwardAccelerationMps2)).monospacedDigit()
                    Text(String(format: "Up-axis rotation: %.2f rad/s", frame.upwardRotationRadiansPerSecond)).monospacedDigit()
                } else {
                    Text("— No current wrist reading")
                }
            }
            if let ledger = model.ledger {
                Text("Samples: \(ledger.accepted) · Rejected: \(ledger.rejected) · Gaps: \(ledger.gaps)").font(.caption2)
                Text(String(format: "Contiguous sensor coverage: %.2f s", ledger.observedSeconds)).font(.caption2)
            }
            if !model.running, let ledger = model.ledger {
                if let trace = ledger.traceForReference() {
                    Text("Coverage checked: \(trace.count) samples in memory. Independent timing and bar reference still required.").font(.caption2)
                } else {
                    Text("Trace not reference-ready: incomplete, rejected or gapped samples.").font(.caption2)
                }
                Button("Clear diagnostic") { model.discard() }
            }
        }
        .onDisappear { model.discard() }
        .onChange(of: scenePhase) { _, phase in if phase != .active { model.discard() } }
    }
}
