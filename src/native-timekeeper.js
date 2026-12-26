import {registerPlugin} from "@capacitor/core";
const native=registerPlugin("FighterTimekeeper");
export function makeEndAlertQueue(bridge){
  let pending=Promise.resolve();
  return (endAt,rest=false)=>{
    const job=pending.then(()=>endAt ? bridge.scheduleEnd({endAt,rest}) : bridge.cancelEnd());
    pending=job.catch(()=>{});
    return job;
  };
}
export const queueEndAlert=makeEndAlertQueue(native);
export const requestTimerAlerts=()=>native.requestPermission();
export const timerAlertPermission=()=>native.permission();
export const playNativeCue=(name,loud)=>native.playCue({name,loud});
export const listNativeSpeechVoices=()=>native.speechVoices();
export const speakNativeInstruction=(text,voice,loud,style="motivational")=>native.speakInstruction({text,voice,loud,style});
export const stopNativeSpeech=()=>native.stopSpeech();
export const nativeImpact=(pattern)=>native.impact({pattern:Array.isArray(pattern)?pattern:[pattern]});
export const nativeKeepAwake=(enabled)=>native.keepAwake({enabled});
export function makeSerialNativeQueue(fn){
 let pending=Promise.resolve();
 return value=>{const job=pending.then(()=>fn(value));pending=job.catch(()=>{});return job;};
}
const live=registerPlugin("FighterLiveActivity");
export const queueTimerAlerts=makeSerialNativeQueue(alerts=>alerts.length?native.schedulePlan({alerts}):native.cancelEnd());
export const queueLiveActivity=makeSerialNativeQueue(value=>live.sync(value));
