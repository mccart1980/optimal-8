import Foundation
import ActivityKit
import WidgetKit
import SwiftUI

private let ink=Color(red:0.047,green:0.051,blue:0.063)
private let chalk=Color(red:0.94,green:0.95,blue:0.96)
private let crimson=Color(red:0.87,green:0.19,blue:0.25)
private let amber=Color(red:1,green:0.71,blue:0.16)
private let isDevelopmentBeta = Bundle.main.bundleIdentifier == "com.optimalfighter.training.beta.TimerWidget"

private struct ClockReading:View {
    let state:FighterTimerAttributes.ContentState
    let stale:Bool
    var body:some View {
        if stale && !state.paused {
            Text("0:00").monospacedDigit()
        } else if state.paused {
            Text(String(format:"%d:%02d",state.remaining/60,state.remaining%60)).monospacedDigit()
        } else {
            Text(timerInterval:state.beganAt...max(state.beganAt,state.endsAt),countsDown:true)
                .monospacedDigit()
        }
    }
}

struct FighterTimerWidget:Widget {
    var body:some WidgetConfiguration {
        ActivityConfiguration(for:FighterTimerAttributes.self){ context in
            HStack(spacing:16){
                VStack(alignment:.leading,spacing:6){
                    Text(isDevelopmentBeta ? "FIGHTER BETA" : "OPTIMAL FIGHTER").font(.system(size:14,weight:.heavy)).tracking(1.2).foregroundStyle(chalk)
                    Text(context.state.paused ? "PAUSED" : context.isStale ? "TIMER OVER" : context.state.rest ? "REST CLOCK" : "SESSION TIME LEFT")
                        .font(.system(size:14,weight:.semibold))
                        .foregroundStyle(context.state.rest ? amber : crimson)
                }
                Spacer(minLength:4)
                ClockReading(state:context.state,stale:context.isStale)
                    .font(.system(size:36,weight:.bold,design:.monospaced))
                    .foregroundStyle(chalk)
                    .multilineTextAlignment(.trailing)
            }
            .padding(16)
            .activityBackgroundTint(ink)
            .activitySystemActionForegroundColor(chalk)
        } dynamicIsland:{ context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading){
                    Text(isDevelopmentBeta ? "BETA" : "FIGHTER").font(.system(size:14,weight:.heavy)).foregroundStyle(chalk)
                }
                DynamicIslandExpandedRegion(.trailing){
                    Image(systemName:"timer").foregroundStyle(context.state.rest ? amber : crimson)
                }
                DynamicIslandExpandedRegion(.bottom){
                    HStack {
                        Text(context.state.paused ? "PAUSED" : context.isStale ? "OVER" : context.state.rest ? "REST" : "SESSION")
                            .font(.system(size:14,weight:.bold))
                        Spacer()
                        ClockReading(state:context.state,stale:context.isStale).font(.system(size:30,weight:.bold,design:.monospaced))
                    }.foregroundStyle(chalk)
                }
            } compactLeading:{
                Image(systemName:"timer").foregroundStyle(context.state.rest ? amber : crimson)
            } compactTrailing:{
                ClockReading(state:context.state,stale:context.isStale).font(.system(size:15,weight:.semibold,design:.monospaced)).foregroundStyle(chalk)
            } minimal:{
                Image(systemName:"timer").foregroundStyle(context.state.rest ? amber : crimson)
            }
        }
    }
}
@main struct FighterTimerWidgetBundle:WidgetBundle {
    var body:some Widget {FighterTimerWidget()}
}
