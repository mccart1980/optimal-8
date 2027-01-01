import {Capacitor,registerPlugin} from "@capacitor/core";

export const reminderDays=[[1,"Sunday"],[2,"Monday"],[3,"Tuesday"],[4,"Wednesday"],[5,"Thursday"],[6,"Friday"],[7,"Saturday"]];
export const reminderAdult=st=>{
  if(!st||st.askAge)return false;
  const a=[st.athleteProfile?.age,st.ageGiven].filter(v=>v!==null&&v!==undefined);
  return a.length>0&&a.every(v=>Number.isInteger(v)&&v>=18&&v<=120);
};
export function reminderChoice(day,time){
  const weekday=Number(day), m=typeof time==="string"?/^([01]\d|2[0-3]):([0-5]\d)$/.exec(time):null;
  return Number.isInteger(weekday)&&weekday>=1&&weekday<=7&&m?{weekday,hour:Number(m[1]),minute:Number(m[2])}:null;
}
export function reminderState(raw){
  if(!raw||typeof raw.permission!=="boolean"||typeof raw.scheduled!=="boolean")throw Error("Reminder status unavailable.");
  const weekday=raw.weekday,hour=raw.hour,minute=raw.minute;
  const valid=raw.permission&&raw.scheduled&&Number.isInteger(weekday)&&weekday>=1&&weekday<=7&&Number.isInteger(hour)&&hour>=0&&hour<=23&&Number.isInteger(minute)&&minute>=0&&minute<=59&&Number.isFinite(raw.nextAt)&&raw.nextAt>0;
  if(raw.scheduled&&!valid)throw Error("Reminder status could not be confirmed.");
  return valid?{permission:true,scheduled:true,weekday,hour,minute,nextAt:raw.nextAt}:{permission:raw.permission,scheduled:false};
}
export function reminderController(bridge){
  let tail=Promise.resolve();
  const queue=fn=>{const job=tail.then(fn);tail=job.catch(()=>{});return job;};
  return {
    status:()=>queue(async()=>reminderState(await bridge.trainingReminderStatus())),
    save:(day,time)=>queue(async()=>{const choice=reminderChoice(day,time);if(!choice)throw Error("Choose a day and time.");return reminderState(await bridge.setTrainingReminder(choice));}),
    cancel:()=>queue(async()=>{const r=reminderState(await bridge.cancelTrainingReminder());if(r.scheduled)throw Error("Could not cancel the reminder.");return r;}),
  };
}
const plugin=registerPlugin("FighterTimekeeper");
export const nativeReminders=reminderController(plugin);
export const nativeReminderAvailable=()=>import.meta.env.MODE==="native"&&Capacitor.isNativePlatform()&&Capacitor.getPlatform()==="ios";
export const cancelTrainingReminder=()=>nativeReminderAvailable()?nativeReminders.cancel():Promise.resolve({permission:false,scheduled:false});

// Read only the two actual saved record sections; no writes or estimates. A fixed
// workout ending is not necessarily complete. A flexible record is called
// complete only if its stored status explicitly says so.
export async function savedTrainingMilestones(storage,today,now=Date.now()){
  if(!storage||typeof storage.get!=="function")throw Error("Saved training records unavailable.");
  const parse=entry=>{if(entry==null)return null;return JSON.parse(entry.value);};
  const [fixed,adaptive]=await Promise.all([storage.get("o8s-log"),storage.get("o8s-adaptive-ledger")]).then(rows=>rows.map(parse));
  let fixedEnded=0,flexibleCompleted=0;
  if(fixed!==null){
    if(!fixed||typeof fixed!=="object"||Array.isArray(fixed))throw Error("Saved training records unavailable.");
    for(const [key,r] of Object.entries(fixed)){
      if(key.endsWith("-wkend")&&r&&Number.isFinite(r.ts)&&r.ts>0&&r.ts<=now)fixedEnded++;
    }
  }
  if(adaptive!==null){
    const sessions=adaptive?.ledger?.sessions;
    if(adaptive?.schema!==1||!sessions||typeof sessions!=="object"||Array.isArray(sessions))throw Error("Saved training records unavailable.");
    for(const [key,r] of Object.entries(sessions)){
      if(r?.id===key&&r.status==="completed"&&typeof r.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.date<=today&&Number.isFinite(Date.parse(r.date+"T00:00:00Z"))&&new Date(r.date+"T00:00:00Z").toISOString().slice(0,10)===r.date)flexibleCompleted++;
    }
  }
  return {fixedEnded,flexibleCompleted};
}
