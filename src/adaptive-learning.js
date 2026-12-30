// LEARNING AN EXERCISE — for adults. "Teach me" isn't a video beside the weights: while an exercise is being learnt, its place in
// every workout is the practice for the step the athlete is on, and its loaded sets stay shut. Each step needs two good practices on
// two different days (youth-pathway/learn.js). When the last one is passed the planned sets open by themselves, at a first weight.
// The plan itself is never rewritten, and a record with nobody learning anything is exactly the record it always was.
import {TEACHES} from './adaptive-catalog.js';
import {learnState} from './youth-pathway/learn.js';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'));
const own=(o,k)=>!!o&&Object.hasOwn(o,k);
export const canLearn=id=>own(TEACHES,id);
// Where they are with one exercise, or null when it was never marked "teach me".
export const learningState=(ledger,id)=>canLearn(id)&&own(ledger?.learning,id)?learnState(TEACHES[id],ledger.learning[id],{age:18}):null;
// Still being learnt: the loaded sets stay shut.
export const learningNow=(ledger,id)=>{const s=learningState(ledger,id);return s&&!s.done?s:null;};
export const learningIds=ledger=>Object.keys(ledger?.learning||{}).filter(id=>learningNow(ledger,id));
export function startLearning(ledger,ids){const next={...(ledger.learning||{})};for(const id of ids){if(!canLearn(id))throw Error('There are no steps for this exercise here. Learn it with a coach beside you.');if(!own(next,id))next[id]=[];}return {...ledger,learning:next};}
// "I know this one after all", or another exercise chosen in its place. Practices already done stay in the workout records.
export function endLearning(ledger,ids){const next={...(ledger.learning||{})};for(const id of ids)delete next[id];const out={...ledger,learning:next};if(!Object.keys(next).length)delete out.learning;return out;}
const entry=(date,good,watched)=>{if(!day(date)||typeof good!=='boolean'||typeof watched!=='boolean')throw Error('Say how the practice went.');return {date,good,adult:watched};};
// A practice on any day. One a day counts; the last answer stands.
export function practiseOn(ledger,id,{date,good,watched=false}){if(!learningNow(ledger,id)&&!own(ledger?.learning,id))throw Error('Choose “Teach me” for this exercise first.');const e=entry(date,good,watched);return {...ledger,learning:{...ledger.learning,[id]:[...ledger.learning[id].filter(x=>x.date!==date),e]}};}
// The same practice, done in a workout: it also stands in that workout's record, in the place of the sets.
export function practiseInWorkout(ledger,sessionId,id,{good,watched=false}){
 const r=ledger.sessions[sessionId],s=learningNow(ledger,id);if(!r||r.status!=='started')throw Error('This workout is already closed.');
 const b=r.dose.blocks.find(x=>x.id===id);if(!b?.sets||!s)throw Error('This exercise isn’t being learnt.');
 const next=practiseOn(ledger,id,{date:r.date,good,watched});return {...next,sessions:{...next.sessions,[sessionId]:{...r,practice:{...(r.practice||{}),[id]:{step:s.step,good,watched}}}}};
}
export const practisedIn=(record,id)=>own(record?.practice,id);
// Loaded sets for something still being learnt are refused, whatever the screen shows.
export function requireLearnt(ledger,id){if(learningNow(ledger,id))throw Error('You’re still learning this one. Do its practice today; the sets open when you’ve passed every step.');}
// What a restored record may hold.
export const learningValid=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.entries(x).every(([id,list])=>canLearn(id)&&Array.isArray(list)&&list.length<=1000&&new Set(list.map(e=>e?.date)).size===list.length&&list.every(e=>e&&typeof e==='object'&&day(e.date)&&typeof e.good==='boolean'&&typeof e.adult==='boolean'&&Object.keys(e).length===3));
export const practiceValid=(record)=>{const p=record.practice;return p===undefined||!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([id,e])=>canLearn(id)&&record.dose.blocks.some(b=>b.id===id&&b.sets)&&e&&typeof e==='object'&&Object.keys(e).length===3&&Number.isInteger(e.step)&&e.step>=1&&e.step<=6&&typeof e.good==='boolean'&&typeof e.watched==='boolean');};
