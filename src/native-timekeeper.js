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
export const nativeImpact=(pattern)=>native.impact({pattern:Array.isArray(pattern)?pattern:[pattern]});
export const nativeKeepAwake=(enabled)=>native.keepAwake({enabled});
