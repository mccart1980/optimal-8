import {useEffect,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {readSensorDiary} from './performance-lab/sensor-diary.js';
// Sets the Watch has counted. A wrist reading on test: shown, and put in a speed box only when the athlete taps it.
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
