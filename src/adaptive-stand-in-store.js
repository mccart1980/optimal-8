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
//     What it holds is shown to the athlete on its own, read only (standInKept). It is never merged into the day and
//     nothing is worked out from it;
//   - each note is judged on its own, so one bad note cannot stop another day being put back together.
// The writer proves each record before it is saved: what it is about to save must read back as exactly what is in
// memory. If it does not, THE SAVE IS REFUSED, the saved copy stays as it was, and the athlete is told how to go on.
// It never falls back to the first form, which older builds cannot open. One case is carried through: a first-form
// record that is already in the saved copy, unchanged, and cannot be converted. Refusing that would lock the athlete
// out of every later save, and writing it again makes nothing unreadable that was readable before.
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

// In memory → saved, one record. Returns the record itself when it holds no stand-in, and null when it holds one that
// cannot be saved in a form that reads back as exactly this record.
export function savedRecord(ledger,r){
 if(!obj(r)||r.swaps===undefined)return r;
 if(!Array.isArray(r.swaps)||!r.swaps.length||r.standIn!==undefined)return null;
 try{
  const {session}=sessionFor(ledger,r);if(!session||!obj(r.sets)||!Array.isArray(r.dose?.blocks))return null;
  const blocks=r.dose.blocks.slice(),sets={...r.sets},practice=obj(r.practice)?{...r.practice}:undefined,done=r.status==='completed',held=[];
  for(const x of r.swaps){
   const k=blocks.findIndex(b=>b.id===x.to),from=session.blocks.find(b=>b.id===x.from);if(k<0||!from)return null;
   const mine={};for(const [key,s] of Object.entries(sets))if(s?.exerciseId===x.to){mine[key]=s;delete sets[key];}
   const item={from:x.from,to:blocks[k],sets:mine};
   if(practice&&Object.hasOwn(practice,x.to)){item.practice=practice[x.to];delete practice[x.to];}
   blocks[k]=clone(from);held.push(item);
  }
  const {swaps,...rest}=r;void swaps;
  const out={...rest,dose:{...r.dose,blocks},sets,...(practice?{practice}:{}),...(done?{status:'stopped',stopReason:'time'}:{}),standIn:{v:STAND_IN_SAVED_VERSION,...(done?{done:true}:{}),swaps:held}};
  const back=memoryRecord(ledger,out);
  return back!==out&&same(back,r)?out:null;
 }catch{return null;}
}

const each=(ledger,f)=>{if(!obj(ledger)||!obj(ledger.sessions))return ledger;let changed=false;const sessions={};
 for(const [id,r] of Object.entries(ledger.sessions)){const x=f(ledger,r);sessions[id]=x;if(x!==r)changed=true;}
 return changed?{...ledger,sessions}:ledger;};
// The whole of the records, as read. Returns the same object when there is nothing to change. `valid` is the record
// checker: if the records with every note applied do not pass it, the notes are applied one at a time and only the
// ones that leave the records valid are kept applied.
export const fromSaved=ledger=>each(ledger,memoryRecord);
export function readSaved(ledger,valid){
 const all=fromSaved(ledger);if(all===ledger||valid(all))return all;
 let out=ledger;
 for(const [id,r] of Object.entries(ledger.sessions)){const x=memoryRecord(ledger,r);if(x===r)continue;const next={...out,sessions:{...out.sessions,[id]:x}};if(valid(next))out=next;}
 return out;
}
export class StandInSaveError extends Error{constructor(date){super('This change was not saved. The stand-in'+(date?' on '+date:'')+' could not be written in a form that every version of the app can open. Your saved records are as they were. Go back to the planned exercise, or carry on without the stand-in.');this.name='StandInSaveError';this.code='stand-in-not-saved';}}
// The whole of the records, to be saved. Returns the same object when there is nothing to change, and throws
// StandInSaveError rather than return anything an older build could not open. `previous` is the saved copy's own
// records, for the one case that is carried through. `check` is the checker older builds also apply.
export function toSaved(ledger,{previous=null,check=null}={}){
 const held=r=>{const was=previous?.sessions?.[r.id];return obj(was)&&Array.isArray(was.swaps)&&same(was,r);};
 const out=each(ledger,(l,r)=>{const x=savedRecord(l,r);if(x!==null)return x;if(held(r))return r;throw new StandInSaveError(r?.date);});
 if(out!==ledger&&check){try{check(out);}catch{throw new StandInSaveError(Object.values(out.sessions).find(r=>r?.standIn!==undefined&&ledger.sessions[r.id]?.standIn===undefined)?.date);}}
 return out;
}

// WHAT A NOTE STILL HOLDS. A record that leaves the reader with its note still on it was not put back together. This
// reads the note for showing only: {kind, items:[{from, to, sets}], unread}. Nothing is guessed: a set is listed only
// when it is whole, and `unread` says that something in the note could not be read.
//   kind 'apart': sets are listed · 'another-version': written by a version this build does not know · 'unreadable'
const whole=(s,id)=>obj(s)&&s.exerciseId===id&&Number.isInteger(s.index)&&s.index>=0&&s.index<50&&typeof s.completed==='boolean'
 &&[['weight',1000],['reps',1000],['seconds',86400],['distanceM',100000]].every(([k,most])=>s[k]===undefined||s[k]===null||Number.isFinite(s[k])&&s[k]>=0&&s[k]<=most);
export function standInKept(r){
 if(!obj(r)||r.standIn===undefined)return null;
 const n=r.standIn;
 if(!obj(n))return {kind:'unreadable',items:[],unread:true};
 if(n.v!==STAND_IN_SAVED_VERSION)return {kind:Number.isInteger(n.v)?'another-version':'unreadable',items:[],unread:true};
 if(!Array.isArray(n.swaps)||!n.swaps.length)return {kind:'unreadable',items:[],unread:true};
 const items=[];let unread=Object.keys(n).some(k=>!['v','done','swaps'].includes(k));
 const seen=new Set();   // one entry for an exercise, and no more entries than a workout may hold
 for(const x of n.swaps){
  if(!obj(x)||typeof x.from!=='string'||!obj(x.to)||typeof x.to.id!=='string'||!obj(x.sets)||items.length>=KIT_SWAPS_MOST||seen.has(x.from)||seen.has(x.to.id)){unread=true;continue;}
  seen.add(x.from);seen.add(x.to.id);
  // a set is listed only under its own key, once, and inside the number of sets the stand-in had
  const rows=Object.entries(x.sets),most=Number.isInteger(x.to.sets)&&x.to.sets>0?x.to.sets:0,ok=rows.filter(([key,s])=>whole(s,x.to.id)&&s.index<most&&key===x.to.id+':'+s.index).map(([,s])=>s);if(ok.length<rows.length)unread=true;
  items.push({from:x.from,to:x.to.id,sets:ok.filter(s=>s.completed).sort((a,b)=>a.index-b.index)});
 }
 return {kind:items.length?'apart':'unreadable',items,unread};
}
// For the evidence and the tests: which records hold a note, and which hold a stand-in in the first form.
export const standInNotes=ledger=>Object.values(ledger?.sessions||{}).filter(r=>r?.standIn!==undefined).map(r=>r.id);
export const firstFormRecords=ledger=>Object.values(ledger?.sessions||{}).filter(r=>Array.isArray(r?.swaps)&&r.standIn===undefined).map(r=>r.id);
