import SwiftUI
import UIKit

@MainActor
final class PhoneMirrorProofDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        PhoneWatchMirrorDiagnostic.shared.registerAtLaunch()
        return true
    }
}

@main
@MainActor
struct PhoneMirrorProofApp: App {
    @UIApplicationDelegateAdaptor(PhoneMirrorProofDelegate.self) private var delegate
    @StateObject private var model = PhoneWatchMirrorDiagnostic.shared

    var body: some Scene {
        WindowGroup {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("OPTIMAL FIGHTER").font(.caption.bold()).foregroundStyle(.cyan)
                    Text("Watch mirror diagnostic").font(.title.bold()).accessibilityAddTraits(.isHeader)
                    Text("Test only. No iPhone workout starts and no readings are saved or sent to a server.")
                    Picker("Heart-rate source", selection: Binding(
                        get: { model.gate.source },
                        set: { model.select($0) }
                    )) {
                        Text("Manual").tag(MirrorHeartSource.manual)
                        Text("Chest strap (not connected in this diagnostic)").tag(MirrorHeartSource.strap)
                        Text("Apple Watch").tag(MirrorHeartSource.watch)
                    }
                    .pickerStyle(.inline)
                    if model.gate.source == .watch, !model.gate.isArmed {
                        Button("Allow new Watch diagnostic") { model.arm() }
                            .buttonStyle(.borderedProminent)
                            .accessibilityIdentifier("phone-watch-allow")
                    }
                    if model.gate.pendingWorkoutID != nil {
                        Button("Approve this Watch workout") { model.confirmWatchWorkout() }
                            .buttonStyle(.borderedProminent)
                            .accessibilityIdentifier("phone-watch-confirm")
                    }
                    if model.gate.isArmed {
                        Button("Stop listening & clear", role: .destructive) { model.stop() }
                            .accessibilityIdentifier("phone-watch-stop")
                    }
                    Text(model.status).font(.footnote)
                    TimelineView(.periodic(from: .now, by: 1)) { context in
                        if let current = model.gate.current(nowMs: context.date.watchProofMilliseconds,
                                                            uptimeMs: ProcessInfo.processInfo.systemUptime * 1_000) {
                            Text("\(Int(current.packet.bpm.rounded())) bpm")
                                .font(.largeTitle.monospacedDigit().bold())
                        } else {
                            Text("— bpm").font(.largeTitle.monospacedDigit().bold())
                            Text("No fresh Watch reading.")
                        }
                    }
                    Text("\(model.gate.acceptedCount) accepted in this test").font(.footnote)
                    PairedRangePanel()
                }.padding()
            }
        }
    }
}
