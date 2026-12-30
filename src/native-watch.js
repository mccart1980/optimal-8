import {registerPlugin} from '@capacitor/core';
import {getSensorDiaryGeneration,saveWorkoutReading,saveWristTrialReading} from './performance-lab/sensor-diary.js';
const defaultBridge=()=>registerPlugin('FighterWatch');
export const WATCH_MODES=['heart-rate','wrist-motion'];
export const STOPPED_WORKOUT_PHASES=['completed','cancelled','ended','closed','stopped'];
export async function stopWatchWorkoutForRecord(workoutId,bridge=defaultBridge(),completed=false){
 if(typeof workoutId!=='string'||!workoutId)return;
 const s=await bridge.status();
 if(s.capture?.active&&s.capture.workoutId===workoutId)return bridge.stopSession({sessionId:s.capture.sessionId,...(completed===true&&s.fitnessAvailable===true&&s.capture.fitnessOptedIn===true&&s.reachable===true?{workoutCompleted:true,workoutId}:{})});
}
export async function prepareWatchProfileReplacement(bridge=defaultBridge()){
 const s=await bridge.status();
 if(s.capture||s.storageFault)throw Error('Finish and save or discard your current Watch capture first.');
}
export async function clearWatchCapture(bridge=defaultBridge()){
 const s=await bridge.clearCapture();
 if(s.capture||s.storageFault)throw Error('Watch capture could not be cleared.');
}
export async function beginWatchCapture({bridge=defaultBridge(),storage=globalThis.window?.storage,mode,workoutId=null,workoutPhase=null,exerciseId=null,setIndex=null,confirmedMaxBpm=null,fitnessOptIn=false,replacementPending=()=>false}){
 if(workoutId&&workoutPhase!=='started')throw Error('Start the workout before starting a linked capture.');
 if(!WATCH_MODES.includes(mode))throw Error('Choose heart rate or wrist motion.');
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 const generation=await getSensorDiaryGeneration(storage);
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 const s=await bridge.status();
 if(s.capture||s.storageFault)throw Error('Save or discard the previous Watch capture first.');
 if(fitnessOptIn===true&&(!workoutId||workoutPhase!=='started'||mode!=='heart-rate'||s.fitnessAvailable!==true||s.reachable!==true))
  throw Error('Fitness export requires a live, linked personal workout and a reachable Watch.');
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 const next=await bridge.beginSession({mode,...(fitnessOptIn===true?{fitnessOptIn:true}:{}),...(workoutId?{workoutId}:{}),...(generation!=null?{profileGeneration:generation}:{}),...(confirmedMaxBpm!=null&&mode==='heart-rate'?{confirmedMaxBpm}:{}),...(mode==='wrist-motion'&&exerciseId&&Number.isInteger(setIndex)?{exerciseId,setIndex}:{})});
 if(!next.capture||next.storageFault)throw Error(next.message||'Watch capture could not start.');
 return next;
}
export async function saveWatchCapture({bridge=defaultBridge(),storage=globalThis.window?.storage,sessionId,replacementPending=()=>false}){
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 const s=await bridge.sealSession({sessionId}),c=s.capture;
 if(!c||c.sessionId!==sessionId||c.active||!c.sealed||s.storageFault)throw Error('Could not seal the stopped Watch capture.');
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 if(!c.trace?.length&&!c.motionTrials?.length)throw Error('No readings received to save. Discard and retry.');
 if(c.trace?.length)await saveWorkoutReading(c,storage);
 if(c.motionTrials?.length)await saveWristTrialReading({...c,sessionId:c.sessionId+':wrist'},storage);
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 const next=await bridge.discardSession({sessionId});
 if(next.capture||next.storageFault)throw Error('Saved readings, but the pending capture could not clear. Retry; do not create a new capture.');
 return next;
}
export function currentWatchReading(c,now=Date.now()){
 if(!c?.active||!Number.isFinite(c.lastMeasuredAt)||!Number.isInteger(c.lastBpm)||c.lastBpm<25||c.lastBpm>250||now-c.lastMeasuredAt>15_000||now<c.lastMeasuredAt-2_000)return null;
 return {bpm:c.lastBpm,measuredAt:c.lastMeasuredAt};
}
