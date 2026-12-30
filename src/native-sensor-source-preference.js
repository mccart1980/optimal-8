import {sensorProfileReplacementPending} from './native-sensor-profile-boundary.js';
export const SENSOR_SOURCE_PREFERENCE_KEY='o8-native-sensor-source-v1';
const supported=new Set(['none','chest-strap','apple-watch']);
const valid=x=>supported.has(x);
export function readSensorPreference(raw){
 try{const p=raw==null?null:JSON.parse(raw);return {workout:valid(p?.workout)?p.workout:'none',morning:valid(p?.morning)?p.morning:'none'};}
 catch{return {workout:'none',morning:'none'};}
}
export function emptySensorPreferenceJSON(generation){
 if(typeof generation!=='string'||!generation)throw Error('A new sensor profile generation is required.');
 return JSON.stringify({...readSensorPreference(null),generation});
}
export function readWorkoutAutoPreference(raw){try{return JSON.parse(raw)?.autoWorkout===true;}catch{return false;}}
export function readWorkoutFitnessPreference(raw){try{return JSON.parse(raw)?.autoWatchFitness===true;}catch{return false;}}
export async function setWorkoutFitnessPreference(storage,enabled){
 if(sensorProfileReplacementPending()||selecting)throw Error('Wait for the current sensor change.');
 const raw=(await storage.get(SENSOR_SOURCE_PREFERENCE_KEY))?.value??null,previous=readSensorPreference(raw),generation=generationOf(raw);
 if(enabled===true&&(!readWorkoutAutoPreference(raw)||previous.workout!=='apple-watch'))throw Error('First choose automatic Apple Watch heart rate.');
 await storage.compareAndSet(SENSOR_SOURCE_PREFERENCE_KEY,raw,JSON.stringify({...previous,...(generation?{generation}:{}),autoWorkout:readWorkoutAutoPreference(raw),...(enabled===true?{autoWatchFitness:true}:{})}));
 return enabled===true;
}
export async function setWorkoutAutoPreference(storage,enabled){
 if(sensorProfileReplacementPending()||selecting)throw Error('Wait for the current sensor change.');
 const raw=(await storage.get(SENSOR_SOURCE_PREFERENCE_KEY))?.value??null;
 const previous=readSensorPreference(raw),generation=generationOf(raw);
 await storage.compareAndSet(SENSOR_SOURCE_PREFERENCE_KEY,raw,JSON.stringify({...previous,...(generation?{generation}:{}),autoWorkout:enabled===true,...(enabled===true&&previous.workout==="apple-watch"&&readWorkoutFitnessPreference(raw)?{autoWatchFitness:true}:{})}));
 return enabled===true;
}
function generationOf(raw){try{const v=JSON.parse(raw)?.generation;return typeof v==='string'&&v?v:null;}catch{return null;}}
let selecting=false;
export async function selectNativeSensorSource({storage,kind,source,prepare,profilePending=sensorProfileReplacementPending}){
 if(!['workout','morning'].includes(kind)||!valid(source))throw Error('Choose a supported heart-rate source.');
 if(!storage?.compareAndSet||typeof prepare!=='function')throw Error('Sensor selection requires native record storage.');
 if(selecting||profilePending())throw Error('Wait for the current sensor or record change to finish.');
 selecting=true;
 try{
  const raw=(await storage.get(SENSOR_SOURCE_PREFERENCE_KEY))?.value??null;
  const previous=readSensorPreference(raw);
  if(previous[kind]===source)return previous;
  await prepare({kind,from:previous[kind],to:source});
  if(profilePending())throw Error('Your records are being replaced. Try again afterwards.');
  const next={...previous,[kind]:source},generation=generationOf(raw);
  await storage.compareAndSet(SENSOR_SOURCE_PREFERENCE_KEY,raw,JSON.stringify({...next,...(generation?{generation}:{}),...(readWorkoutAutoPreference(raw)?{autoWorkout:true}:{}),...(next.workout==="apple-watch"&&readWorkoutAutoPreference(raw)&&readWorkoutFitnessPreference(raw)?{autoWatchFitness:true}:{})}));
  return next;
 }finally{selecting=false;}
}
