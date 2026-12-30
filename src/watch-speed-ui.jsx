import React from 'react';
import {C,Btn,Note,Lab,bdy} from './ui.jsx';
import {WATCH_LIFTS,WATCH_LIFT_STOP,bestTwo,slowed,useWatchSets} from './bar-speed-store.js';
const two=v=>v.toFixed(2);
const text={...bdy,fontSize:16,color:C.chalk};
export function SetLine({set,n,name=false}){
 const best=bestTwo(set.reps),drop=slowed(set.reps);
 return <div data-testid="watch-set" style={{borderTop:'1px solid '+C.line,padding:'10px 0'}}>
  <div style={text}><strong>{name?WATCH_LIFTS[set.lift]:'Set '+n}</strong> · {set.reps.length?set.reps.length+(set.reps.length===1?' rep · ':' reps · ')+two(best)+' m/s':'no reps counted'}</div>
  {set.reps.length?<div style={{...bdy,fontSize:14,color:C.ash}}>Each rep: {set.reps.map(r=>two(r.meanMps)).join(', ')}{drop!=null&&drop>0?' · last rep '+drop+'% slower than the first'+(drop>=WATCH_LIFT_STOP[set.lift]?' (stop line '+WATCH_LIFT_STOP[set.lift]+'%)':''):''}</div>:null}
  {set.lost?<Note>The reading dropped out during this set, so a rep may be missing.</Note>:null}
 </div>;
}
/* On the lift's own card: what the Watch read today, and one tap to put set 1 in the speed box. */
export function WatchSpeed({lift,day,value,onUse,bridge,storage}){
 const sets=useWatchSets(lift,day,{bridge,storage});
 if(!sets.length)return null;
 const first=two(bestTwo(sets[0].reps)),used=String(value??'')===first;
 return <div data-testid="watch-speed" style={{marginTop:10}}>
  <Lab>From your Watch · test reading</Lab>
  {sets.map((s,i)=><SetLine key={s.id} set={s} n={i+1}/>)}
  <Btn s={{width:'100%',marginTop:6}} dis={used} on={()=>onUse(first)}>{used?'SET 1 SPEED IS IN':'USE '+first+' FOR SET 1'}</Btn>
 </div>;
}
