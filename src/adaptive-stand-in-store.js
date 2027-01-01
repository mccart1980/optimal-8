// THE STAND-IN DAY, AS IT IS SAVED (owner's instruction, 1 January 2027, 22:10).
//
// The problem. In memory a stand-in day holds the stand-in in the day's dose and its sets among the day's sets
// (adaptive-kit-swap-rule.js). Saved like that, every older build refuses the whole of the athlete's records: it holds
// a normal day to the plan exactly.
//
// The saved form (version 1). The record is saved as the ORIGINAL planned day, which every build accepts:
//   - the dose is the plan's own session again, the planned exercise back in its place;
//   - the sets (and any practice entry) of the stand-in are taken out of the record's own lists;
//   - a finished day is saved as stopped for time, because older builds will not accept a finished day that has an
//     exercise with no sets, and nothing is ever invented to fill it;
//   - beside it, one extra field, `standIn`, keeps everything taken out: {v:1, done?, swaps:[{from, to, sets, practice?}]}.
// Older builds do not look at fields they do not know, and they keep them when they save. So an older build opens
// the records, shows that day as the planned day ended early, and loses nothing. This build puts the day back
// together when it reads.
//
// The reader is versioned and never refuses records because of a note:
//   - no note: the record is read as it is. That includes the first form (the stand-in saved straight in the dose),
//     which this build still reads and rewrites in the saved form at its next ordinary save;
//   - a version 1 note that fits its record: the day is put back together exactly;
//   - a note of another version, a malformed note, or a note that no longer fits (an older build logged the planned
//     exercise after all): the record is read as it stands and the note is kept untouched, here and on every save.
// The writer proves each record before it is saved: what it is about to save must read back as exactly what is in
// memory. If it does not, that record is saved in the first form instead. Nothing is dropped either way.
//
// This file is read by the record store, which also loads in plain Node. It imports the rule file only.
import {kitSwapValid,KIT_SWAPS_MOST} from './adaptive-kit-swap-rule.js';

export const STAND_IN_SAVED_VERSION=1;
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const clone=x=>JSON.parse(JSON.stringify(x));
const sessionFor=(ledger,r)=>{const plan=(ledger?.plans||[]).find(p=>p.id===r.plan?.id&&p.version===r.plan?.version),session=plan?.weeks?.flatMap(w=>w.sessions||[]).find(s=>s.id===r.id)||null;return {plan,session};};

// Saved → in memory, one record. Returns the record itself when no note applies.
export function memoryRecord(ledger,r){
 const n=r?.standIn;
 if(!obj(r)||!obj(n)||n.v!==STAND_IN_SAVED_VERSION||!Array.isArray(n.swaps)||!n.swaps.length||n.swaps.length>KIT_SWAPS_MOST)return r;
 try{
  if(Object.keys(n).some(k=>!['v','done','swaps'].includes(k))||n.done!==undefined&&n.done!==true)return r;
  if(r.swaps!==undefined||r.short!==undefined||r.dose?.actualDose!=='normal'||!obj(r.sets))return r;
  if(n.done?!(r.status==='stopped'&&r.stopReason==='time'):!['started','stopped'].includes(r.status))return r;
  const {plan,session}=sessionFor(ledger,r);if(!session)return r;
  const blocks=r.dose.blocks.slice(),sets={...r.sets};let practice=r.practice;const seen=new Set();
  for(const x of n.swaps){
   if(!obj(x)||Object.keys(x).some(k=>!['from','to','sets','practice'].includes(k))||typeof x.from!=='string'||!obj(x.to)||typeof x.to.id!=='string'||!obj(x.sets)||seen.has(x.from)||seen.has(x.to.id))return r;
   seen.add(x.from);seen.add(x.to.id);
   const k=blocks.findIndex(b=>b.id===x.from),from=session.blocks.find(b=>b.id===x.from);
   if(k<0||!from||!same(blocks[k],from)||!kitSwapValid(from,x.to,session,plan))return r;
   // anything logged for either exercise since the note was written: the record stands as it is
   if(Object.values(r.sets).some(s=>s?.exerciseId===x.from||s?.exerciseId===x.to.id))return r;
   if(obj(r.practice)&&(Object.hasOwn(r.practice,x.from)||Object.hasOwn(r.practice,x.to.id)))return r;
   for(const [key,s] of Object.entries(x.sets)){if(!obj(s)||s.exerciseId!==x.to.id||!Number.isInteger(s.index)||s.index<0||s.index>=x.to.sets||key!==x.to.id+':'+s.index)return r;sets[key]=s;}
   if(x.practice!==undefined)practice={...(practice||{}),[x.to.id]:x.practice};
   blocks[k]=x.to;
  }
  const {standIn,stopReason,...rest}=r;void standIn;
  return {...rest,...(n.done?{status:'completed'}:stopReason!==undefined?{stopReason}:{}),dose:{...r.dose,blocks},sets,...(practice!==undefined?{practice}:{}),swaps:n.swaps.map(x=>({from:x.from,to:x.to.id}))};
 }catch{return r;}
}

// In memory → saved, one record. Returns the record itself when it holds no stand-in, or when the saved form would
// not read back as exactly this record (it is then saved as it is, in the first form).
export function savedRecord(ledger,r){
 if(!obj(r)||!Array.isArray(r.swaps)||!r.swaps.length||r.standIn!==undefined)return r;
 try{
  const {session}=sessionFor(ledger,r);if(!session||!obj(r.sets)||!Array.isArray(r.dose?.blocks))return r;
  const blocks=r.dose.blocks.slice(),sets={...r.sets},practice=obj(r.practice)?{...r.practice}:undefined,done=r.status==='completed',held=[];
  for(const x of r.swaps){
   const k=blocks.findIndex(b=>b.id===x.to),from=session.blocks.find(b=>b.id===x.from);if(k<0||!from)return r;
   const mine={};for(const [key,s] of Object.entries(sets))if(s?.exerciseId===x.to){mine[key]=s;delete sets[key];}
   const item={from:x.from,to:blocks[k],sets:mine};
   if(practice&&Object.hasOwn(practice,x.to)){item.practice=practice[x.to];delete practice[x.to];}
   blocks[k]=clone(from);held.push(item);
  }
  const {swaps,...rest}=r;void swaps;
  const out={...rest,dose:{...r.dose,blocks},sets,...(practice?{practice}:{}),...(done?{status:'stopped',stopReason:'time'}:{}),standIn:{v:STAND_IN_SAVED_VERSION,...(done?{done:true}:{}),swaps:held}};
  const back=memoryRecord(ledger,out);
  return back!==out&&same(back,r)?out:r;
 }catch{return r;}
}

const each=(ledger,f)=>{if(!obj(ledger)||!obj(ledger.sessions))return ledger;let changed=false;const sessions={};
 for(const [id,r] of Object.entries(ledger.sessions)){const x=f(ledger,r);sessions[id]=x;if(x!==r)changed=true;}
 return changed?{...ledger,sessions}:ledger;};
// The whole of the records. Each returns the same object when there is nothing to change.
export const fromSaved=ledger=>each(ledger,memoryRecord);
export const toSaved=ledger=>each(ledger,savedRecord);
// For the evidence and the tests: which records hold a note, and which of those this build does not apply.
export const standInNotes=ledger=>Object.values(ledger?.sessions||{}).filter(r=>r?.standIn!==undefined).map(r=>r.id);
export const firstFormRecords=ledger=>Object.values(ledger?.sessions||{}).filter(r=>Array.isArray(r?.swaps)&&r.standIn===undefined).map(r=>r.id);
