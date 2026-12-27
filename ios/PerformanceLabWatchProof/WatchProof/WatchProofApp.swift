import SwiftUI
import WatchKit

final class WatchProofDelegate: NSObject, WKApplicationDelegate {
    func handleActiveWorkoutRecovery() {
        Task { @MainActor in WatchWorkoutDiagnostic.shared.recoverInterruptedDiagnostic() }
    }
}

@main
@MainActor
struct WatchProofApp: App {
    @WKApplicationDelegateAdaptor(WatchProofDelegate.self) private var appDelegate
    @StateObject private var model = WatchWorkoutDiagnostic.shared

    var body: some Scene {
        WindowGroup {
            WatchProofScreen(model: model)
        }
    }
}

@MainActor
struct WatchProofScreen: View {
    @ObservedObject var model: WatchWorkoutDiagnostic

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                Text("OPTIMAL FIGHTER")
                    .font(.caption.bold())
                    .foregroundStyle(.cyan)
                Text("Watch HR proof")
                    .font(.headline)
                    .accessibilityAddTraits(.isHeader)
                Text(model.phase.title).font(.subheadline.bold())
                TimelineView(.periodic(from: .now, by: 1)) { context in
                    let current = model.gate?.current(nowMs: context.date.watchProofMilliseconds,
                                                       uptimeMs: ProcessInfo.processInfo.systemUptime * 1_000)
                    VStack(alignment: .leading, spacing: 4) {
                        if let current {
                            Text("\(Int(current.bpm.rounded())) bpm")
                                .font(.title2.monospacedDigit().bold())
                                .accessibilityLabel("Current heart rate \(Int(current.bpm.rounded())) beats per minute")
                            Text("Measured \(Date(timeIntervalSince1970: current.endMs / 1_000).formatted(date: .omitted, time: .standard))")
                                .font(.footnote)
                        } else {
                            Text("— bpm")
                                .font(.title2.monospacedDigit().bold())
                                .accessibilityLabel("No current heart rate reading")
                            Text("No fresh reading").font(.footnote)
                        }
                        if let gate = model.gate {
                            Text("\(gate.sequence) received · \(gate.rejectedCount) rejected")
                                .font(.footnote.monospacedDigit())
                        }
                    }
                }
                Text(model.message).font(.footnote)
                if model.phase.permitsStart {
                    Text("End other active workouts first. The app requests a stop after five minutes.")
                        .font(.footnote)
                    Button("Start diagnostic") { model.start() }
                        .tint(.cyan)
                        .accessibilityIdentifier("watch-hr-start")
                }
                if model.phase.permitsStop {
                    Button(role: .destructive) {
                        model.stop()
                    } label: {
                        Text("Stop & discard")
                    }
                    .accessibilityIdentifier("watch-hr-stop")
                }
                Text("Test only. Nothing saved or sent by Fighter. Apple Watch may create its own Health measurements.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            .padding(.vertical, 4)
        }
    }
}
