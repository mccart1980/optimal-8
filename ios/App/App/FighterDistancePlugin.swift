import Foundation
import CoreLocation
import UIKit
import Capacitor

// Foreground-only location trial. Permission is requested by an explicit
// button. No coordinates leave this object or survive stop/discard/interruption.
@objc(FighterDistancePlugin)
public class FighterDistancePlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "FighterDistancePlugin"
    public let jsName = "FighterDistance"
    public let pluginMethods: [CAPPluginMethod] = ["status", "authorize", "arm", "begin", "stop", "discard"].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }
    private var location: CLLocationManager?
    private var observer: NSObjectProtocol?
    private var phase = "idle"
    private var message = ""
    private var start: CLLocation?
    private var last: CLLocation?
    private var proof: FighterDistanceProof?
    private var result: [String: Any]?
    private var deadline: DispatchWorkItem?
    private func manager() -> CLLocationManager {
        if let location = location { return location }
        let value = CLLocationManager()
        value.delegate = self
        value.desiredAccuracy = kCLLocationAccuracyBest
        value.distanceFilter = kCLDistanceFilterNone
        value.activityType = .fitness
        location = value
        observer = NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
            self?.interrupt("App left the foreground. Start a fresh trial.")
        }
        return value
    }
    private func isOpen(_ value: CLLocationManager) -> Bool {
        (value.authorizationStatus == .authorizedAlways || value.authorizationStatus == .authorizedWhenInUse) && value.accuracyAuthorization == .fullAccuracy
    }
    private func active() -> Bool { ["arming", "ready", "recording"].contains(phase) }
    private func stamp(_ value: CLLocation) -> Double { value.timestamp.timeIntervalSince1970 }
    private func valid(_ value: CLLocation, at now: Double) -> Bool {
        CLLocationCoordinate2DIsValid(value.coordinate) && FighterDistanceProof.validFix(time: stamp(value), receipt: now, accuracy: value.horizontalAccuracy)
    }
    private func snapshot() -> [String: Any] {
        let value = manager()
        let auth: String
        switch value.authorizationStatus {
        case .notDetermined: auth = "notDetermined"
        case .authorizedAlways, .authorizedWhenInUse: auth = value.accuracyAuthorization == .fullAccuracy ? "precise" : "reduced"
        default: auth = "denied"
        }
        // A stale ready fix cannot arm a movement.
        if phase == "ready", let fix = last, !valid(fix, at: Date().timeIntervalSince1970) { phase = "arming"; last = nil }
        var output: [String: Any] = ["phase": phase, "authorization": auth, "message": message,
            "variant": Bundle.main.object(forInfoDictionaryKey: "FighterProductVariant") as? String ?? "unknown"]
        if let proof = proof { output["accepted"] = proof.accepted; output["rejected"] = proof.rejected }
        if phase == "ready", let fix = last { output["accuracyM"] = fix.horizontalAccuracy }
        if let result = result { output["result"] = result }
        return output
    }
    private func clearCoordinates() {
        location?.stopUpdatingLocation()
        deadline?.cancel(); deadline = nil
        start = nil; last = nil; proof = nil
    }
    private func interrupt(_ reason: String) {
        guard active() else { return }
        clearCoordinates()
        result = nil
        phase = "interrupted"
        message = reason
    }
    private func expire(after seconds: Double) {
        deadline?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.interrupt("Trial expired. Start a fresh trial.") }
        deadline = work
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: work)
    }
    @objc public func status(_ call: CAPPluginCall) { DispatchQueue.main.async { call.resolve(self.snapshot()) } }
    @objc public func authorize(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let value = self.manager()
            if value.authorizationStatus == .notDetermined { value.requestWhenInUseAuthorization() }
            call.resolve(self.snapshot())
        }
    }
    @objc public func arm(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let value = self.manager()
            guard self.isOpen(value), UIApplication.shared.applicationState == .active else {
                call.reject("Precise foreground location permission is required for an outdoor trial."); return
            }
            guard !self.active() else { call.reject("Finish or discard the trial first."); return }
            self.clearCoordinates(); self.result = nil; self.message = ""
            self.phase = "arming"
            value.startUpdatingLocation()
            self.expire(after: 45)
            call.resolve(self.snapshot())
        }
    }
    @objc public func begin(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let now = Date().timeIntervalSince1970
            guard self.phase == "ready", let fix = self.last, self.valid(fix, at: now), self.isOpen(self.manager()),
                  UIApplication.shared.applicationState == .active else {
                call.reject("Wait for a fresh accurate starting fix."); return
            }
            self.start = fix; self.proof = FighterDistanceProof(time: self.stamp(fix), accuracy: fix.horizontalAccuracy)
            self.phase = "recording"; self.expire(after: FighterDistanceProof.maxDuration)
            call.resolve(self.snapshot())
        }
    }
    @objc public func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.phase == "recording", let start = self.start, let finish = self.last, let proof = self.proof else {
                call.reject("No running location trial."); return
            }
            self.result = proof.result(now: Date().timeIntervalSince1970, net: finish.distance(from: start))
            // The last CLLocation objects are discarded before any result is bridged.
            self.clearCoordinates(); self.phase = "finished"
            call.resolve(self.snapshot())
        }
    }
    @objc public func discard(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.clearCoordinates(); self.result = nil; self.message = ""; self.phase = "idle"
            call.resolve(self.snapshot())
        }
    }
    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if active() && !isOpen(manager) { interrupt("Location authorization changed. Start a fresh trial.") }
    }
    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        // locationUnknown commonly means a temporary lack of a fix. Invalidate
        // other errors; elapsed/gap gates withhold an interrupted result.
        if (error as? CLError)?.code == .locationUnknown { proof?.reject(); return }
        interrupt("Location service interrupted. Start a fresh trial.")
    }
    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard active() else { return }
        let now = Date().timeIntervalSince1970
        for fix in locations {
            if !valid(fix, at: now) { proof?.reject(); continue }
            if phase == "arming" || phase == "ready" {
                if last == nil || stamp(fix) > stamp(last!) { last = fix; phase = "ready" }
            } else if phase == "recording", let previous = last {
                if proof?.add(time: stamp(fix), receipt: now, accuracy: fix.horizontalAccuracy, segment: fix.distance(from: previous)) == true {
                    last = fix
                }
            }
        }
    }
    deinit {
        deadline?.cancel()
        if let observer = observer { NotificationCenter.default.removeObserver(observer) }
    }
}
