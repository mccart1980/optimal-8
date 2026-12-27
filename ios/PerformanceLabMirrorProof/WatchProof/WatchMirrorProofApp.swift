import SwiftUI
import WatchKit

final class WatchMirrorProofDelegate: NSObject, WKApplicationDelegate {
    func handleActiveWorkoutRecovery() {
        Task { @MainActor in WatchWorkoutDiagnostic.shared.recoverInterruptedDiagnostic() }
    }
}

@main
@MainActor
struct WatchMirrorProofApp: App {
    @WKApplicationDelegateAdaptor(WatchMirrorProofDelegate.self) private var delegate
    @StateObject private var model = WatchWorkoutDiagnostic.shared
    @StateObject private var transport = WatchMirrorTransport()
    @State private var share = false

    var body: some Scene {
        WindowGroup {
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    Text("OPTIMAL FIGHTER").font(.caption.bold()).foregroundStyle(.cyan)
                    Text("Watch mirror proof").font(.headline).accessibilityAddTraits(.isHeader)
                    Text(model.phase.title).font(.subheadline.bold())
                    if model.phase.permitsStart {
                        Toggle("Send new HR to phone", isOn: $share)
                        Text("End other active workouts first. The phone must separately allow and confirm this one.")
                            .font(.footnote)
                        Button("Start diagnostic") {
                            model.configureMirror(share ? transport : nil)
                            model.start()
                            share = false
                        }
                        .accessibilityIdentifier("mirror-watch-start")
                    }
                    TimelineView(.periodic(from: .now, by: 1)) { context in
                        if let current = model.gate?.current(nowMs: context.date.watchProofMilliseconds,
                                                             uptimeMs: ProcessInfo.processInfo.systemUptime * 1_000) {
                            Text("\(Int(current.bpm.rounded())) bpm").font(.title2.monospacedDigit().bold())
                        } else {
                            Text("— bpm").font(.title2.monospacedDigit().bold())
                        }
                    }
                    Text(model.message).font(.footnote)
                    Text(transport.status).font(.footnote)
                    if model.phase.permitsStop {
                        Button("Disable phone link") { model.disableMirror() }
                        Button("Stop & discard", role: .destructive) { model.stop() }
                            .accessibilityIdentifier("mirror-watch-stop")
                    }
                    Text("Proof only; no workout or HR saved by Fighter. WatchOS may record its own sensor samples.")
                        .font(.footnote).foregroundStyle(.secondary)
                    PairedRangePanel()
                    WristMotionProofPanel()
                }
            }
        }
    }
}
