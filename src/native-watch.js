import {registerPlugin} from '@capacitor/core';
import {getSensorDiaryGeneration,saveWorkoutReading,saveWristTrialReading,saveBarSpeedReading} from './performance-lab/sensor-diary.js';
const defaultBridge=()=>registerPlugin('FighterWatch');
export const WATCH_MODES=['heart-rate','wrist-motion'];
// An unstarted request is not a completed or interrupted set. An exact final receipt with zero
// unresolved attempts may clear normally; only actual unfinished/ambiguous packets stay pending.
export const unresolvedLinkedBar=c=>!!c?.workoutId&&((Number.isInteger(c.unresolvedBarAttempts)&&c.unresolvedBarAttempts>0)||(c.barProgress?.length||0)>0);
export const unresolvedLinkedWrist=c=>c?.mode==='wrist-motion'&&unresolvedLinkedBar(c);
export const STOPPED_WORKOUT_PHASES=['completed','cancelled','ended','closed','stopped'];
// The Watch can drop out of live reach for a moment: wrist down, or a phone that has only just woken. The Fitness save needs
// it live, and a plain stop throws the whole real workout away. So wait a few seconds for it. Never longer: a late save would
// record the wrong finish.
export const FITNESS_REACH_WAIT_MS=12_000;
const pauseFor=ms=>new Promise(done=>setTimeout(done,ms));
export async function stopWatchWorkoutForRecord(workoutId,bridge=defaultBridge(),completed=false,{now=Date.now,pause=pauseFor}={}){
 if(typeof workoutId!=='string'||!workoutId)return;
 const mine=x=>x.capture?.active&&x.capture.workoutId===workoutId;
 let s=await bridge.status();
 if(!mine(s))return;
 const from=now(),wanted=completed===true&&s.fitnessAvailable===true&&s.capture.fitnessOptedIn===true;
 while(wanted&&s.reachable!==true&&now()-from<FITNESS_REACH_WAIT_MS){await pause(1000);s=await bridge.status();if(!mine(s))return;}
 const save=wanted&&s.reachable===true&&now()-from<=FITNESS_REACH_WAIT_MS+3000;
 return bridge.stopSession({sessionId:s.capture.sessionId,...(save?{workoutCompleted:true,workoutId}:{})});
}
export async function prepareWatchProfileReplacement(bridge=defaultBridge()){
 const s=await bridge.status();
 if(s.capture||s.storageFault)throw Error('Finish and save or discard your current Watch capture first.');
}
// The strap and the Watch never both record heart rate. Bar speed on the Watch sends none, so the strap may start beside it.
export async function prepareWatchForStrap(bridge=defaultBridge()){
 const s=await bridge.status();
 if(s.storageFault||s.capture&&s.capture.mode!=='wrist-motion')throw Error('Finish and save or discard your current Watch capture first.');
}
export async function shareBarSpeedTest(bridge=defaultBridge()){
 const {count,json}=await bridge.barSetFiles();
 if(!count)throw Error('No test files yet. They follow a set by a minute or so, with Fighter open on both.');
 const file=new File([json],'fighter-bar-speed-test.json',{type:'application/json'});
 if(!navigator.canShare?.({files:[file]})||!navigator.share)throw Error('Sharing a file is not available here.');
 await navigator.share({files:[file]});
 return count;
}
export async function clearWatchCapture(bridge=defaultBridge()){
 const s=await bridge.clearCapture();
 if(s.capture||s.storageFault)throw Error('Watch capture could not be cleared.');
}
export async function beginWatchCapture({bridge=defaultBridge(),storage=globalThis.window?.storage,mode,workoutId=null,workoutPhase=null,exerciseId=null,setIndex=null,confirmedMaxBpm=null,fitnessOptIn=false,replacementPending=()=>false,stillAllowed=()=>true}){
 if(workoutId&&workoutPhase!=='started')throw Error('Start the workout before starting a linked capture.');
 if(!WATCH_MODES.includes(mode))throw Error('Choose heart rate or wrist motion.');
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 const generation=await getSensorDiaryGeneration(storage);
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 const s=await bridge.status();
 if(s.capture||s.storageFault)throw Error('Save or discard the previous Watch capture first.');
 if(fitnessOptIn===true&&(!workoutId||workoutPhase!=='started'||mode!=='heart-rate'||s.fitnessAvailable!==true||s.reachable!==true))
  throw Error('Fitness export requires a live, linked personal workout and a reachable Watch.');
 if(replacementPending()||!await stillAllowed()||replacementPending())throw Error('The capture request changed. Start again if still needed.');
 const next=await bridge.beginSession({mode,...(fitnessOptIn===true?{fitnessOptIn:true}:{}),...(workoutId?{workoutId}:{}),...(generation!=null?{profileGeneration:generation}:{}),...(confirmedMaxBpm!=null&&mode==='heart-rate'?{confirmedMaxBpm}:{}),...(mode==='wrist-motion'&&exerciseId&&Number.isInteger(setIndex)?{exerciseId,setIndex}:{})});
 if(!next.capture||next.storageFault)throw Error(next.message||'Watch capture could not start.');
 return next;
}
export async function saveWatchCapture({bridge=defaultBridge(),storage=globalThis.window?.storage,sessionId,replacementPending=()=>false,workoutMetadata={},requireTransferComplete=false}){
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 const s=await bridge.sealSession({sessionId,...(requireTransferComplete?{requireTransferComplete:true}:{})}),c=s.capture;
 if(!c||c.sessionId!==sessionId||c.active||!c.sealed||s.storageFault||(requireTransferComplete&&c.transferComplete!==true))throw Error('Could not seal the stopped Watch capture with confirmed transfer.');
 if(replacementPending())throw Error('Wait for the record transfer to finish.');
 if(!c.trace?.length&&!c.motionTrials?.length&&!c.barSets?.length)throw Error('No readings received to save. Discard and retry.');
 if(c.trace?.length)await saveWorkoutReading({...c,...workoutMetadata},storage);
 if(c.barSets?.length)await saveBarSpeedReading({...c,sessionId:c.sessionId+':bar'},storage);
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
