import Foundation
import CoreFoundation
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
        CAPPluginMethod(name: "speechVoices", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "speakInstruction", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopSpeech", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "impact", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "trainingReminderStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setTrainingReminder", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelTrainingReminder", returnType: CAPPluginReturnPromise)
    ]
    private let alertID = "fighter.timer.end"
    private var timerAlertIDs:[String] { [alertID]+(0..<48).map{"fighter.timer.boundary."+String($0)} }
    private var players: [AVAudioPlayer] = []
    private let speech=AVSpeechSynthesizer()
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
        let allowedKinds:Set<String>=["rest-end","timer-end","round-start","round-end","segment-change","clacker","steel-tick"]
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
            let descriptions=["rest-end":"Rest over.","timer-end":"Timer complete.","round-start":"Round starts.","round-end":"Round over.","segment-change":"Next part.","clacker":"Ten seconds left.","steel-tick":"Get ready."]
            func add(_ index:Int,_ count:Int) {
                if index>=events.count {call.resolve(["scheduled":count>0,"count":count]);return}
                let (at,kind)=events[index],delay=at/1000-Date().timeIntervalSince1970
                guard delay>0 else {add(index+1,count);return}
                let content=UNMutableNotificationContent()
                content.title="Optimal Fighter";content.body=descriptions[kind] ?? "Timer.";content.threadIdentifier="fighter.timer"
                let filename=kind=="clacker" ? "TimerClacker.caf" : kind=="steel-tick" ? "TimerSteel.caf" : kind=="timer-end" ? "TimerDoneBell.caf" : kind=="round-end" ? "TimerRoundBell.caf" : "TimerBell.caf"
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
    private func englishVoices() -> [AVSpeechSynthesisVoice] {
        AVSpeechSynthesisVoice.speechVoices().filter { voice in
            guard voice.language.lowercased().hasPrefix("en-") else { return false }
            if #available(iOS 17.0, *), voice.voiceTraits.contains(.isPersonalVoice) { return false }
            return true
        }.sorted { a,b in
            if a.language==b.language && a.quality != b.quality { return a.quality.rawValue>b.quality.rawValue }
            if a.language != b.language { return a.language<b.language }
            return a.name<b.name
        }
    }
    @objc func speechVoices(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let voices=self.englishVoices().map { v in ["id":v.identifier,"name":v.name,"language":v.language,"quality":v.quality.rawValue] as [String:Any] }
            call.resolve(["voices":voices])
        }
    }
    @objc func speakInstruction(_ call: CAPPluginCall) {
        guard let text=call.getString("text"),!text.isEmpty,text.count<=240 else {call.reject("Invalid spoken instruction.");return}
        DispatchQueue.main.async {
            do {
                let voices=self.englishVoices()
                let voice=voices.first{$0.identifier==call.getString("voice")} ?? voices.first{$0.language=="en-GB"} ?? voices.first
                guard let voice=voice else {call.reject("No English voice is available.");return}
                let loud=call.getBool("loud")==true, audio=AVAudioSession.sharedInstance()
                try audio.setCategory(loud ? .playback : .ambient,mode:.default,options:loud ? [.mixWithOthers] : [])
                try audio.setActive(true)
                self.speech.stopSpeaking(at:.immediate)
                let utterance=AVSpeechUtterance(string:text);utterance.voice=voice
                switch call.getString("style") {
                case "conversational": utterance.rate=AVSpeechUtteranceDefaultSpeechRate*0.90;utterance.pitchMultiplier=1.0
                case "intense": utterance.rate=AVSpeechUtteranceDefaultSpeechRate*1.10;utterance.pitchMultiplier=0.88
                default: utterance.rate=AVSpeechUtteranceDefaultSpeechRate*1.02;utterance.pitchMultiplier=1.04
                }
                utterance.volume=1.0
                self.speech.speak(utterance)
                call.resolve(["started":true])
            } catch { call.reject("Spoken instruction unavailable.") }
        }
    }
    @objc func stopSpeech(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.speech.stopSpeaking(at:.immediate);call.resolve() }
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
    // Weekly training reminders use one separate OS notification identifier. No
    // timer IDs, timer sound settings, Health records or plan details are involved.
    private let trainingReminderID = "fighter.training.reminder.weekly"
    private var trainingReminderTail: Task<Void,Never>?
    private func enqueueTrainingReminder(_ work: @escaping () async -> Void) {
        let previous = trainingReminderTail
        trainingReminderTail = Task { @MainActor in
            await previous?.value
            await work()
        }
    }
    // Fail closed against the actual saved age, not an age supplied by JavaScript.
    private func trainingReminderAdult() -> Bool {
        do {
            let base = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: false)
            let location = base.appendingPathComponent("FighterRecords/records-v1.json")
            guard let raw = try FighterRecordStore(url:location).readAll()["o8s-settings"],
                  let data = raw.data(using:.utf8),
                  let st = try JSONSerialization.jsonObject(with:data) as? [String:Any],
                  st["askAge"] as? Bool != true else {return false}
            let athlete = st["athleteProfile"] as? [String:Any]
            let ages = [athlete?["age"],st["ageGiven"]].compactMap{$0}.filter{!($0 is NSNull)}
            return !ages.isEmpty && ages.allSatisfy { value in
                guard let n=value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() else {return false}
                let age=n.doubleValue
                return age.isFinite && age.rounded()==age && age>=18 && age<=120
            }
        } catch {return false}
    }
    private func trainingReminderAllowed(_ s:UNNotificationSettings) -> Bool {
        s.authorizationStatus == .authorized && s.alertSetting == .enabled
    }
    private func removeTrainingReminder(_ center:UNUserNotificationCenter) async -> Bool {
        center.removePendingNotificationRequests(withIdentifiers:[trainingReminderID])
        center.removeDeliveredNotifications(withIdentifiers:[trainingReminderID])
        // Verify cancellation. Never cancel any timer or other notification.
        for _ in 0..<4 {
            if !(await center.pendingNotificationRequests()).contains(where:{$0.identifier==trainingReminderID}) {return true}
            try? await Task.sleep(nanoseconds:100_000_000)
        }
        return false
    }
    private func currentTrainingReminder(_ center:UNUserNotificationCenter) async throws -> [String:Any] {
        let permission=trainingReminderAllowed(await center.notificationSettings())
        let pending=(await center.pendingNotificationRequests()).first{$0.identifier==trainingReminderID}
        if !permission || !trainingReminderAdult() {
            if pending != nil {
                guard await removeTrainingReminder(center) else {throw NSError(domain:"FighterTrainingReminder",code:1,userInfo:nil)}
            }
            return ["permission":permission,"scheduled":false]
        }
        guard let request=pending else {return ["permission":true,"scheduled":false]}
        guard let trigger=request.trigger as? UNCalendarNotificationTrigger,trigger.repeats,
              let weekday=trigger.dateComponents.weekday, (1...7).contains(weekday),
              let hour=trigger.dateComponents.hour, (0...23).contains(hour),
              let minute=trigger.dateComponents.minute, (0...59).contains(minute),
              let next=trigger.nextTriggerDate() else {
            guard await removeTrainingReminder(center) else {throw NSError(domain:"FighterTrainingReminder",code:2,userInfo:nil)}
            return ["permission":true,"scheduled":false]
        }
        return ["permission":true,"scheduled":true,"weekday":weekday,"hour":hour,"minute":minute,"nextAt":next.timeIntervalSince1970*1000]
    }
    @objc func trainingReminderStatus(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.enqueueTrainingReminder {
                do {call.resolve(try await self.currentTrainingReminder(UNUserNotificationCenter.current()))}
                catch {call.reject("Training reminder status unavailable.")}
            }
        }
    }
    @objc func cancelTrainingReminder(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.enqueueTrainingReminder {
                let center=UNUserNotificationCenter.current()
                guard await self.removeTrainingReminder(center) else {call.reject("Could not confirm training reminder cancellation.");return}
                call.resolve(["permission":self.trainingReminderAllowed(await center.notificationSettings()),"scheduled":false])
            }
        }
    }
    @objc func setTrainingReminder(_ call:CAPPluginCall) {
        guard let weekday=call.getInt("weekday"),(1...7).contains(weekday),
              let hour=call.getInt("hour"),(0...23).contains(hour),
              let minute=call.getInt("minute"),(0...59).contains(minute) else {call.reject("Choose a valid day and time.");return}
        DispatchQueue.main.async {
            self.enqueueTrainingReminder {
                let center=UNUserNotificationCenter.current()
                guard self.trainingReminderAdult() else {
                    _ = await self.removeTrainingReminder(center)
                    call.reject("Training reminders are available to adults only.");return
                }
                do {
                    var settings=await center.notificationSettings()
                    // Only the explicit Save button asks for permission. Ask for
                    // the same OS permission as the timer so neither path narrows it.
                    if settings.authorizationStatus == .notDetermined {
                        _ = try await center.requestAuthorization(options:[.alert,.sound])
                        settings=await center.notificationSettings()
                    }
                    guard await self.removeTrainingReminder(center) else {call.reject("Could not replace the training reminder.");return}
                    guard self.trainingReminderAdult(),self.trainingReminderAllowed(settings) else {
                        call.resolve(["permission":false,"scheduled":false]);return
                    }
                    let content=UNMutableNotificationContent()
                    content.title="Optimal Fighter"
                    content.body="A reminder you scheduled. Check your plan when convenient."
                    content.threadIdentifier="fighter.training.reminder"
                    // Keep this distinct from the rest/boxing bells.
                    content.sound=nil
                    var date=DateComponents()
                    date.weekday=weekday;date.hour=hour;date.minute=minute
                    let trigger=UNCalendarNotificationTrigger(dateMatching:date,repeats:true)
                    guard trigger.nextTriggerDate() != nil else {call.reject("Could not find the next reminder time.");return}
                    try await center.add(UNNotificationRequest(identifier:self.trainingReminderID,content:content,trigger:trigger))
                    let result=try await self.currentTrainingReminder(center)
                    guard result["scheduled"] as? Bool == true else {call.reject("The iPhone did not confirm the training reminder.");return}
                    call.resolve(result)
                } catch {
                    _ = await self.removeTrainingReminder(center)
                    call.reject("Could not schedule the training reminder.")
                }
            }
        }
    }

}
