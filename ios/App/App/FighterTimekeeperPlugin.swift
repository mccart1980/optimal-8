import Foundation
import UIKit
import AVFoundation
import UserNotifications
import Capacitor

@objc(FighterTimekeeperPlugin)
public class FighterTimekeeperPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FighterTimekeeperPlugin"
    public let jsName = "FighterTimekeeper"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "permission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scheduleEnd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelEnd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "playCue", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "impact", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise)
    ]
    private let alertID = "fighter.timer.end"
    private var players: [AVAudioPlayer] = []
    private var hapticGeneration = 0
    private func allowed(_ settings: UNNotificationSettings) -> Bool {
        settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional || settings.authorizationStatus == .ephemeral
    }
    @objc func permission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            call.resolve(["enabled":self.allowed(settings), "sounds":settings.soundSetting == .enabled, "notAsked":settings.authorizationStatus == .notDetermined])
        }
    }
    @objc func requestPermission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert,.sound]) { granted,error in
            if error != nil {call.reject("Could not request timer alerts.");return}
            call.resolve(["enabled":granted])
        }
    }
    @objc func scheduleEnd(_ call: CAPPluginCall) {
        guard let millis=call.getDouble("endAt"), millis.isFinite else {call.reject("Invalid timer deadline.");return}
        let center=UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers:[alertID])
        center.getNotificationSettings { settings in
            guard self.allowed(settings) else { call.resolve(["scheduled":false]);return }
            let delay=millis/1000-Date().timeIntervalSince1970
            guard delay>0 else {call.resolve(["scheduled":false]);return}
            let content=UNMutableNotificationContent()
            content.title="Optimal Fighter"
            content.body=call.getBool("rest") == true ? "Rest over." : "Timer complete."
            content.sound=settings.soundSetting == .enabled ? UNNotificationSound(named:UNNotificationSoundName(rawValue:"TimerBell.caf")) : nil
            let request=UNNotificationRequest(identifier:self.alertID,content:content,trigger:UNTimeIntervalNotificationTrigger(timeInterval:max(1,delay),repeats:false))
            center.add(request) { error in
                if error != nil {call.reject("Could not schedule timer alert.");return}
                call.resolve(["scheduled":true])
            }
        }
    }
    @objc func cancelEnd(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers:[alertID])
        call.resolve()
    }
    @objc func playCue(_ call: CAPPluginCall) {
        let names=["tick":"steel","warn":"clacker","bell1":"bell"]
        guard let name=call.getString("name"),let file=names[name] else {call.reject("Unknown recorded cue.");return}
        let loud=call.getBool("loud") == true
        DispatchQueue.main.async {
            do {
                let audio=AVAudioSession.sharedInstance()
                // Respect the ring switch in mix mode; loud mode still mixes with other music.
                try audio.setCategory(loud ? .playback : .ambient,mode:.default,options:loud ? [.mixWithOthers] : [])
                try audio.setActive(true)
                guard let url=Bundle.main.url(forResource:file,withExtension:"mp3",subdirectory:"public/timekeeper") else {call.reject("Cue missing.");return}
                let player=try AVAudioPlayer(contentsOf:url)
                self.players.removeAll{!$0.isPlaying}
                self.players.append(player)
                player.prepareToPlay()
                guard player.play() else {call.reject("Cue did not start.");return}
                call.resolve()
            } catch {call.reject("Native sound unavailable.")}
        }
    }
    @objc func impact(_ call: CAPPluginCall) {
        guard let pulses=call.getArray("pattern",Int.self), !pulses.isEmpty, pulses.count<=9,
              pulses.allSatisfy({$0>=0 && $0<=500}) else {call.reject("Invalid haptic pattern.");return}
        DispatchQueue.main.async {
            self.hapticGeneration += 1
            let generation=self.hapticGeneration
            var delay=0.0
            for (i,millis) in pulses.enumerated() {
                if i%2==0 {
                    DispatchQueue.main.asyncAfter(deadline:.now()+delay) {
                        guard self.hapticGeneration==generation, UIApplication.shared.applicationState == .active else {return}
                        let feedback=UIImpactFeedbackGenerator(style:millis>=100 ? .heavy : .light)
                        feedback.prepare();feedback.impactOccurred()
                    }
                }
                delay += Double(millis)/1000
            }
            call.resolve()
        }
    }
    @objc func keepAwake(_ call: CAPPluginCall) {
        let enabled=call.getBool("enabled") == true
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled=enabled
            call.resolve()
        }
    }
}
