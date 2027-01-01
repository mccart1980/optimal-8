import {useEffect,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {readSensorDiary} from './performance-lab/sensor-diary.js';
import {beginWatchCapture} from './native-watch.js';
// Sets the Watch has counted. Reported wrist-motion diagnostics, never load advice.
export const WATCH_LIFTS=Object.freeze({squat:'Squat',bench:'Bench press',tbdl:'Trap bar',pp:'Push press',tbjump:'Trap bar jump',bthrow:'Bench throw'});
export const WATCH_LIFT_STOP=Object.freeze({squat:20,bench:20,tbdl:20,pp:10,tbjump:10,bthrow:10});
/* the Watch lift a card's speed belongs to: its key in NUMBERS, with or without the camp's prefix */
export const watchLiftOf=key=>{const k=String(key||'').replace(/^cw_/,'');return Object.hasOwn(WATCH_LIFTS,k)?k:null;};
/* the programme's number for a set: the mean of its two fastest reps */
export function bestTwo(reps){
 const v=(reps||[]).map(r=>r?.meanMps).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>b-a);
 return v.length?v.length>1?(v[0]+v[1])/2:v[0]:null;
}
/* how much slower the last rep was than the first, in per cent */
export const slowed=reps=>reps?.length>1?Math.round((1-reps[reps.length-1].meanMps/reps[0].meanMps)*100):null;
export const localDay=ms=>{const d=new Date(ms),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());};
export function setsFor(sets,lift,day){
 const seen=new Map();
 for(const s of sets||[])if(s&&s.lift===lift&&Number.isFinite(s.startedAt)&&localDay(s.startedAt)===day&&s.reps?.length)seen.set(s.id,s);
 return [...seen.values()].sort((a,b)=>a.startedAt-b.startedAt);
}
export async function readWatchSets({bridge,storage}){
 // The recording in hand last, so a rep taken off on the Watch wins over nothing.
 const saved=await readSensorDiary(storage).then(d=>d.records.filter(r=>r.kind==='bar-speed').flatMap(r=>r.barSets)).catch(()=>[]);
 const live=await bridge.status().then(s=>s?.capture?.barSets||[]).catch(()=>[]);
 return [...saved,...live];
}
export function useWatchSets(lift,day,{bridge:given,storage=globalThis.window?.storage,every=3000}={}){
 const [sets,setSets]=useState([]);
 useEffect(()=>{
  if(!lift||!day)return;
  let live=true,busy=false;const bridge=given||registerPlugin('FighterWatch');
  const look=async()=>{if(busy)return;busy=true;try{const next=setsFor(await readWatchSets({bridge,storage}),lift,day);if(live)setSets(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);}finally{busy=false;}};
  look();const timer=setInterval(look,every);
  return()=>{live=false;clearInterval(timer);};
 },[lift,day,given,storage,every]);
 return sets;
}

// Never sort/filter away an earlier bad rep. A finished set can only show a
// diagnostic mean after the number detected agrees with the athlete's normal set log.
export const knownIncompleteMotion=set=>set?.motionEvidence?.sourceComplete===false||(set?.motionEvidence?.sourceGapCount??0)>0||(set?.lost??0)>0;
// Raw bridge payloads bypass diary normalization. A numerical display requires a real,
// ordered capture window and finite, positive, ordered rep end times from that window.
// Keep the existing two-second bridge tolerance; no new velocity validation claim.
export function validWristRepTimeline(set){
 const start=set?.startedAt,end=set?.endedAt,reps=set?.reps;
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||!Array.isArray(reps))return false;
 let prev=0;
 for(const r of reps){
  if(!Number.isFinite(r?.meanMps)||r.meanMps<=0||r.meanMps>=8||!Number.isFinite(r.peakMps)||r.peakMps<r.meanMps||r.peakMps>=8||!Number.isFinite(r.travelM)||r.travelM<=0||r.travelM>=2||!Number.isFinite(r.endS)||r.endS<=prev||r.endS>(end-start)/1000+2)return false;
  prev=r.endS;
 }
 return true;
}
export function firstTwo(set,loggedReps){
 const reps=set?.reps,n=Number(loggedReps);
 if(set?.complete!==true||set.edited===true||set.lost!==0||knownIncompleteMotion(set)||set.verified!==false||!Number.isInteger(n)||n<2||!validWristRepTimeline(set)||reps.length!==n||reps.some(r=>r.meanMps<.25))return null;
 return (reps[0].meanMps+reps[1].meanMps)/2;
}
const validLoad=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000;
export function exactLink(l,target){
 return !!l&&!!target&&typeof l.id==='string'&&l.id.length>0&&l.workoutId===target.workoutId&&l.exerciseId===target.exerciseId&&l.lift===target.lift&&l.setIndex===target.setIndex&&validLoad(l.loadKg)&&validLoad(target.loadKg)&&l.loadKg===target.loadKg;
}
export function linkedSets(sets,target){
 const seen=new Map();
 for(const s of sets||[])if(s?.type==='wrist-bar-speed'&&s.verified===false&&exactLink(s.link,target)&&s.lift===target.lift&&Number.isFinite(s.startedAt)&&Number.isFinite(s.endedAt)&&s.startedAt>=s.link.requestedAt-2000&&s.startedAt<=s.link.requestedAt+120000&&s.endedAt>s.startedAt)seen.set(s.id,s);
 return [...seen.values()];
}
export async function requestLinkedWatchSet({bridge,storage,target,workoutPhase}){
 if(workoutPhase!=='started'||!target?.workoutId||!target.exerciseId||!WATCH_LIFTS[target.lift]||!Number.isInteger(target.setIndex)||!validLoad(target.loadKg))throw Error('Start the workout and confirm the set load first.');
 let s=await bridge.status();
 if(s.storageFault||s.reachable!==true)throw Error('Open Fighter on your Watch to connect it.');
 if(!s.capture){
  s=await beginWatchCapture({bridge,storage,mode:'wrist-motion',workoutId:target.workoutId,workoutPhase});
 }
 if(!s.capture?.active||s.capture.workoutId!==target.workoutId||s.capture.profileGeneration!==(await readSensorDiary(storage)).generation)throw Error('Finish or save the other Watch capture first.');
 const next=await bridge.requestBarSet({sessionId:s.capture.sessionId,...target});
 if(!exactLink(next?.capture?.barRequest,target))throw Error('Watch set request was not saved.');
 return next;
}
export function useLinkedWatchSets(target,{bridge,storage,every=1000}){
 const [snapshot,setSnapshot]=useState({sets:[],progress:[],capture:null});
 useEffect(()=>{
  let disposed=false,busy=false;
  setSnapshot({sets:[],progress:[],capture:null});
  const look=async()=>{
    if(busy)return;busy=true;
    try{
      const diary=await readSensorDiary(storage);
      const status=await bridge.status();
      if(disposed)return;
      const c=status?.capture;
      const own=c?.profileGeneration===diary.generation&&c?.workoutId===target.workoutId;
      const sets=diary.records.filter(r=>r.kind==='bar-speed'&&r.workoutId===target.workoutId).flatMap(r=>r.barSets);
      const next={sets:linkedSets([...sets,...(own?c.barSets||[]:[])],target),progress:linkedSets(own?c.barProgress:[],target),capture:own?c:null,reachable:status?.reachable===true};
      setSnapshot(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
    }catch{if(!disposed)setSnapshot({sets:[],progress:[],capture:null,error:true});}
    finally{busy=false;}
  };
  if(target.workoutId){look();const timer=setInterval(look,every);return()=>{disposed=true;clearInterval(timer);};}
 },[target.workoutId,target.exerciseId,target.setIndex,target.lift,target.loadKg,bridge,storage,every]);
 return snapshot;
}
