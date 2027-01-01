import {describe,it,expect} from 'vitest';
import {compareWorkload} from './session-workload.js';
import {parseFighterBackup} from './backup-check.js';
const day='2026-12-14',priorDay='2026-12-07';
const entry=(d,n,w,r=3)=>({d,sets:Array.from({length:n},()=>({ok:true,w,r}))});
const log={'mSw7-mon-squat':entry(day,3,110),'mSw6-mon-squat':entry(priorDay,3,100),'mSw7-mon-rdl':entry(day,2,75),'mSw6-mon-rdl':entry(priorDay,2,70)};
const plan=[{id:'squat',planned:3,weighted:true},{id:'rdl',planned:2,weighted:true}],completed={plan,allExercises:true};
const compare=(l=log,a=completed,b=completed,modeOf=()=> 'kg')=>compareWorkload({log:l,day,priorDay,current:a,previous:b,modeOf,label:'7 Dec'});
const restored=l=>{try{return parseFighterBackup(JSON.stringify({st:{},done:{},log:l})).log;}catch{return null;}};
describe('fixed session workload, fail closed on additional incomplete weighted work and malformed saved records',()=>{
 it('does not silently ignore unplanned completed weighted sets whose load or reps were never logged',()=>{
  for(const [w,r] of [['',3],[null,3],[0,3],[80,''],[80,0]]){
   const l={...log,'mSw7-mon-bench':entry(day,1,w,r)};
   expect(compare(l).comparison).toBeNull();
  }
 });
 it('does not silently ignore an unplanned completed but incompletely logged weighted lift on the previous date',()=>{
  expect(compare({...log,'mSw6-mon-bench':entry(priorDay,1,'')}).comparison).toBeNull();
 });
 it('does not crash or issue a comparison for a restored log entry named like an inherited object key',()=>{
  for(const id of ['__proto__','constructor','toString']){
   const l=restored({...log,['mSw7-mon-'+id]:entry(day,1,80)});if(!l)continue;
   expect(()=>compare(l)).not.toThrow();
   expect(compare(l).comparison).toBeNull();
  }
 });
 it('malformed plan evidence is not a completed comparable session',()=>{
  for(const p of [[null],[{id:'squat',planned:-1,weighted:true}], [{id:'squat',planned:'3',weighted:true}], [{id:'__proto__',planned:1,weighted:true}]]){
   expect(()=>compare(log,{plan:p,allExercises:true},completed)).not.toThrow();
   expect(compare(log,{plan:p,allExercises:true},completed).comparison).toBeNull();
  }
 });
 it('positive control: matching weighted work still compares, unplanned warm-ups do not fabricate load',()=>{
  const l={...log,'mSw7-mon-bench':{d:day,sets:[{ok:true,w:60,r:10,warmup:true}]}};
  expect(compare(l).comparison).toEqual({d:priorDay,previous:1320,delta:120});
 });
});
