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
        CAPPluginMethod(name: "schedulePlan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelEnd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "playCue", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "impact", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise)
    ]
    private let alertID = "fighter.timer.end"
    private var timerAlertIDs:[String] { [alertID]+(0..<48).map{"fighter.timer.boundary."+String($0)} }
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
    @objc func schedulePlan(_ call: CAPPluginCall) {
        guard let raw=call.getArray("alerts"),raw.count<=48 else {call.reject("Invalid timer alert plan.");return}
        let allowedKinds:Set<String>=["rest-end","timer-end","round-start","round-end"]
        var events:[(Double,String)]=[]
        for value in raw {
            guard let item=value as? [String:Any],let at=item["at"] as? Double,at.isFinite,
                  let kind=item["kind"] as? String,allowedKinds.contains(kind) else {call.reject("Invalid timer alert.");return}
            events.append((at,kind))
        }
        let center=UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers:timerAlertIDs)
        center.getNotificationSettings { settings in
            guard self.allowed(settings) else {call.resolve(["scheduled":false]);return}
            let descriptions=["rest-end":"Rest over.","timer-end":"Timer complete.","round-start":"Round starts.","round-end":"Round over."]
            func add(_ index:Int,_ count:Int) {
                if index>=events.count {call.resolve(["scheduled":count>0,"count":count]);return}
                let (at,kind)=events[index],delay=at/1000-Date().timeIntervalSince1970
                guard delay>0 else {add(index+1,count);return}
                let content=UNMutableNotificationContent()
                content.title="Optimal Fighter";content.body=descriptions[kind] ?? "Timer."
                let filename=kind=="timer-end" ? "TimerDoneBell.caf" : kind=="round-end" ? "TimerRoundBell.caf" : "TimerBell.caf"
                content.sound=settings.soundSetting == .enabled ? UNNotificationSound(named:UNNotificationSoundName(rawValue:filename)) : nil
                let request=UNNotificationRequest(identifier:"fighter.timer.boundary."+String(index),content:content,trigger:UNTimeIntervalNotificationTrigger(timeInterval:max(1,delay),repeats:false))
                center.add(request){error in
                    if error != nil {center.removePendingNotificationRequests(withIdentifiers:self.timerAlertIDs);call.reject("Could not schedule timer alerts.");return}
                    add(index+1,count+1)
                }
            }
            add(0,0)
        }
    }
    @objc func cancelEnd(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers:timerAlertIDs)
        call.resolve()
    }
    @objc func playCue(_ call: CAPPluginCall) {
        let names=["tick":"TimerSteel","warn":"TimerClacker","bell1":"TimerBell","bell2":"TimerRoundBell","bell3":"TimerDoneBell","done":"TimerDoneBell"]
        guard let name=call.getString("name"),let file=names[name] else {call.reject("Unknown recorded cue.");return}
        let loud=call.getBool("loud") == true
        DispatchQueue.main.async {
            do {
                let audio=AVAudioSession.sharedInstance()
                // Respect the ring switch in mix mode; loud mode still mixes with other music.
                try audio.setCategory(loud ? .playback : .ambient,mode:.default,options:loud ? [.mixWithOthers] : [])
                try audio.setActive(true)
                // The exact approved recordings are converted to PCM CAF at build,
                // placed at the app bundle root. The original local MP3 remains a fallback.
                let mp3=["tick":"steel","warn":"clacker","bell1":"bell"][name]
                let backup=mp3.flatMap{ Bundle.main.url(forResource:$0,withExtension:"mp3",subdirectory:"public/timekeeper") }
                guard let url=Bundle.main.url(forResource:file,withExtension:"caf") ?? backup else {call.reject("Cue missing.");return}
                let player=try AVAudioPlayer(contentsOf:url)
                player.volume=1
                self.players.removeAll{!$0.isPlaying}
                self.players.append(player)
                guard player.prepareToPlay(),player.play() else {call.reject("Cue did not start.");return}
                call.resolve(["started":true,"outputVolume":Double(audio.outputVolume)])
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
