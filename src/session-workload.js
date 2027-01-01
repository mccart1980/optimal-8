import {num,parseKey} from "./metrics.js";

// Only normal working sets enter the comparison; warm-up/ramp records are separate.
const working = t => t?.ok && !t.warmup && !t.warm && !t.ramp && t.kind !== "warmup" && t.kind !== "warm-up";
export function workingByLift(log, day, isoOf) {
  const by=Object.create(null);
  Object.entries(log||{}).forEach(([key,e])=>{
    const p=parseKey(key);
    if(!p || !e || (e.d||isoOf?.(p))!==day || /^wu_|^warmup_|^ramp_/.test(p.id))return;
    const rows=Array.isArray(e.sets)?e.sets.filter(working):[];
    if(rows.length)(by[p.id]||=[]).push(...rows);
  });
  return by;
}
export function sessionState(evidence,by) {
  if(evidence?.plan?.length===0&&evidence.allExercises===true)return {complete:true,planned:0,done:0,reason:null};
  if(!Array.isArray(evidence?.plan)||!evidence.plan.length)return {complete:false,planned:0,done:0,reason:"no recorded session plan"};
  // A restored session plan must be structurally sound before any weight comparison.
  if(evidence.plan.some(x=>!x||typeof x!=='object'||Array.isArray(x)||typeof x.id!=='string'||!x.id.trim()||Object.hasOwn(Object.prototype,x.id)||!Number.isSafeInteger(x.planned)||x.planned<0))return {complete:false,planned:0,done:0,reason:"invalid recorded session plan"};
  const counts=Object.create(null);
  for(const x of evidence.plan)counts[x.id]=(counts[x.id]||0)+x.planned;
  const planned=Object.values(counts).reduce((a,b)=>a+b,0);
  if(!Number.isSafeInteger(planned))return {complete:false,planned:0,done:0,reason:"invalid recorded session plan"};
  const done=Object.keys(counts).reduce((a,id)=>a+Math.min(counts[id],by?.[id]?.length||0),0);
  if(done<planned)return {complete:false,planned,done,reason:done+" of "+planned+" sets logged"};
  if(evidence.allExercises===false)return {complete:false,planned,done,reason:"not all planned exercises were completed"};
  return {complete:planned>0&&evidence.allExercises===true,planned,done,reason:"session completion not recorded"};
}
function expectedWeighted(e,modeOf) {
  const out=Object.create(null);
  for(const x of e.plan)if(x.weighted!==false && (x.weighted===true||modeOf?.(x.id)!=="bw"))out[x.id]=(out[x.id]||0)+x.planned;
  return out;
}
const ids = obj => Object.keys(obj).sort().join("|");
const valid = t => Number.isFinite(num(t.w)) && num(t.w)>0 && Number.isFinite(num(t.r)) && num(t.r)>0;
export function compareWorkload({log,day,priorDay,current,previous,isoOf,modeOf,label}) {
  const a=workingByLift(log,day,isoOf),b=workingByLift(log,priorDay,isoOf);
  const A=sessionState(current,a),B=sessionState(previous,b);
  const no=reason=>({comparison:null,reason});
  if(!A.complete)return {...no(A.reason), currentIncomplete: A.planned>0 && (A.done<A.planned || current.allExercises===false)};
  if(!B.complete)return no(label+" wasn't completed");
  const aw=expectedWeighted(current,modeOf),bw=expectedWeighted(previous,modeOf);
  if(ids(aw)!==ids(bw))return no("different lifts from "+label);
  // A swap or extra weighted exercise, including one outside the prescribed plan,
  // must not silently be included or excluded from a comparison.
  const extra=(rows,e)=>Object.keys(rows).some(id=>!e.plan.some(x=>x.id===id)&&modeOf?.(id)!=="bw"&&rows[id].length>0);
  if(extra(a,current)||extra(b,previous))return no("different lifts from "+label);
  if(Object.keys(aw).some(id=>aw[id]!==bw[id]||a[id]?.length!==aw[id]||b[id]?.length!==bw[id]))return no("set counts changed from "+label);
  if(!Object.keys(aw).length)return no("no weighted lifts to compare");
  if(Object.keys(aw).some(id=>!a[id].every(valid)||!b[id].every(valid)))return no("load or reps not recorded for every weighted set");
  const sum=rows=>Math.round(Object.keys(aw).reduce((s,id)=>s+rows[id].reduce((n,t)=>n+num(t.w)*num(t.r),0),0));
  const now=sum(a),prior=sum(b);
  return {comparison:{d:priorDay,previous:prior,delta:now-prior},reason:null,now,prior};
}
