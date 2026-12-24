import Foundation
import ActivityKit
import Capacitor

@objc(FighterLiveActivityPlugin)
public class FighterLiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FighterLiveActivityPlugin"
    public let jsName = "FighterLiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name:"sync",returnType:CAPPluginReturnPromise)
    ]
    @objc func sync(_ call:CAPPluginCall) {
        guard #available(iOS 16.2, *) else {call.resolve(["available":false]);return}
        let active=call.getBool("active") == true
        let paused=call.getBool("paused") == true
        let rest=call.getBool("rest") == true
        let remaining=call.getInt("remaining") ?? 0
        let endAt=call.getDouble("endAt") ?? 0
        Task { @MainActor in
            let activities=Activity<FighterTimerAttributes>.activities
            if !active || remaining<=0 || (!paused && (!endAt.isFinite || endAt/1000<=Date().timeIntervalSince1970)) {
                for activity in activities {await activity.end(nil,dismissalPolicy:.immediate)}
                call.resolve(["available":true,"active":false]);return
            }
            guard ActivityAuthorizationInfo().areActivitiesEnabled else {
                for activity in activities {await activity.end(nil,dismissalPolicy:.immediate)}
                call.resolve(["available":false,"active":false]);return
            }
            let now=Date()
            let end=paused ? now.addingTimeInterval(Double(remaining)) : Date(timeIntervalSince1970:endAt/1000)
            let state=FighterTimerAttributes.ContentState(beganAt:now,endsAt:max(end,now),remaining:remaining,paused:paused,rest:rest)
            let content=ActivityContent(state:state,staleDate:paused ? nil : end)
            if let current=activities.first {
                for duplicate in activities.dropFirst(){await duplicate.end(nil,dismissalPolicy:.immediate)}
                await current.update(content)
                call.resolve(["available":true,"active":true]);return
            }
            do {
                _=try Activity<FighterTimerAttributes>.request(attributes:FighterTimerAttributes(name:"Optimal Fighter"),content:content,pushType:nil)
                call.resolve(["available":true,"active":true])
            } catch {call.reject("Live Activity could not be started.")}
        }
    }
}
