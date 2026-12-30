// LEARNING AN EXERCISE — for adults. "Teach me" isn't a video beside the weights: while an exercise is being learnt, its place in
// every workout is the practice for the step the athlete is on, and its loaded sets stay shut. Each step needs two good practices on
// two different days (youth-pathway/learn.js). When the last one is passed the planned sets open by themselves, at a first weight.
// The plan itself is never rewritten, and a record with nobody learning anything is exactly the record it always was.
// Everything here is held by the record, whatever a screen shows: the health questions before a practice, the sets that stay shut,
// and the old weights that never come back.
import {TEACHES} from './adaptive-catalog.js';
import {learnState} from './youth-pathway/learn.js';
import {healthScreenAllowsPlan} from './adaptive-health-screen.js';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'));
const own=(o,k)=>!!o&&Object.hasOwn(o,k);
export const canLearn=id=>own(TEACHES,id);

/* ---------------- fit to practise ---------------- */
// Today's answers for a day with no workout: { date, stop }. A stop stands for the day.
const STOPS=['ill','pain','head'];
export const okPractice=(ledger,date)=>ledger.practiceCheck?.date===date?ledger:{...ledger,practiceCheck:{date,stop:null}};
// Ill, in pain or a knock: practice shuts for the day, and one already done today doesn't count.
export function stopPractice(ledger,date,why){
 if(!STOPS.includes(why)||!day(date))throw Error('Say why practice has stopped.');
 const learning=ledger.learning&&Object.fromEntries(Object.entries(ledger.learning).map(([id,e])=>[id,e.days.some(x=>x.date===date&&x.good)?{...e,days:e.days.map(x=>x.date===date?{...x,good:false}:x)}:e]));
 return {...ledger,...(learning?{learning}:{}),practiceCheck:{date,stop:ledger.practiceCheck?.date===date&&ledger.practiceCheck.stop||why}};
}
const hurt=(ledger,date)=>Object.values(ledger?.sessions||{}).some(r=>r.date===date&&r.status==='stopped'&&['pain','illness'].includes(r.stopReason));
// Why practice is shut on this date, or null when it's open. Shut unless told there's no head hold and today's questions have been
// answered: nobody asked is never the same as nothing wrong.
export function practiceShut(ledger,date,{headHold}={}){
 if(headHold!==false)return 'A head injury check is open. No practice until it’s settled.';
 if(!healthScreenAllowsPlan(ledger?.screening,date))return 'Complete your health check first.';
 const asked=ledger.practiceCheck?.date===date?ledger.practiceCheck:null,check=ledger.checks?.[date];
 if(asked?.stop||hurt(ledger,date))return 'Not today. If you’re ill, in pain or you’ve had a knock to the head, rest.';
 if(check)return check.cleared===true?null:'Today’s readiness check says not to train, so no practice either.';
 return asked?null:'Answer today’s health questions first.';
}

/* ---------------- where they are ---------------- */
// Kept as { from: the day it was marked, days: [each practice], ended?: the day they said they knew it or chose another }.
const entryOf=(ledger,id)=>canLearn(id)&&own(ledger?.learning,id)?ledger.learning[id]:null;
// A practice on a day that ended ill or in pain doesn't count towards passing.
const stateOf=(ledger,id,days)=>learnState(TEACHES[id],days.filter(x=>ledger.checks?.[x.date]?.cleared!==false&&!hurt(ledger,x.date)),{age:18});
// Where they are with one exercise, or null when it was never marked "teach me", or that has ended.
export const learningState=(ledger,id)=>{const e=entryOf(ledger,id);return e&&!e.ended?stateOf(ledger,id,e.days):null;};
// The day the last step was passed, or null while there are steps to go.
export function learntOn(ledger,id){const e=entryOf(ledger,id);if(!e||e.ended||!stateOf(ledger,id,e.days).done)return null;const days=[...e.days].sort((a,b)=>a.date<b.date?-1:1);for(let i=1;i<=days.length;i++)if(stateOf(ledger,id,days.slice(0,i)).done)return days[i-1].date;return null;}
// Was it still being learnt on that date? From the day it was marked, up to and including the day it was passed, or up to the day it ended.
export function learningOn(ledger,id,date){const e=entryOf(ledger,id);if(!e||date<e.from)return false;if(e.ended)return date<e.ended;const passed=learntOn(ledger,id);return passed===null||date<=passed;}
// A weight from before it was learnt, or from before learning was given up, is never a guide to what to lift now.
export function oldLoad(ledger,id){const e=entryOf(ledger,id);if(!e)return ()=>false;if(e.ended)return d=>d<e.ended;const passed=learntOn(ledger,id);return passed===null?()=>false:d=>d<=passed;}
// Still being learnt: the loaded sets stay shut.
export const learningNow=(ledger,id)=>{const s=learningState(ledger,id);return s&&!s.done?s:null;};
export const learningIds=ledger=>Object.keys(ledger?.learning||{}).filter(id=>learningNow(ledger,id));

/* ---------------- changing it ---------------- */
export function startLearning(ledger,ids,date){if(!day(date))throw Error('Valid local calendar date required.');const next={...(ledger.learning||{})};for(const id of ids){if(!canLearn(id))throw Error('There are no steps for this exercise here. Learn it with a coach beside you.');if(!learningNow(ledger,id))next[id]={from:date,days:[]};}return {...ledger,learning:next};}
// "I know this one after all", or another exercise chosen in its place. It's kept, with the day, so that what was lifted before it was
// marked can't come back as advice: it starts again from a light weight.
export function endLearning(ledger,ids,date){if(!day(date))throw Error('Valid local calendar date required.');const next={...(ledger.learning||{})};for(const id of ids)if(learningNow(ledger,id))next[id]={...next[id],ended:date<next[id].from?next[id].from:date};return {...ledger,learning:next};}
const entry=(date,good,watched)=>{if(!day(date)||typeof good!=='boolean'||typeof watched!=='boolean')throw Error('Say how the practice went.');return {date,good,adult:watched,well:true};};
// A practice on any day. One a day counts; the last answer stands. `well` is only ever written past the health questions.
export function practiseOn(ledger,id,{date,good,watched=false,headHold}){
 if(!learningState(ledger,id)||date<ledger.learning[id].from)throw Error('Choose “Teach me” for this exercise first.');
 const e=entry(date,good,watched),shut=practiceShut(ledger,date,{headHold});if(shut)throw Error(shut);
 return {...ledger,learning:{...ledger.learning,[id]:{...ledger.learning[id],days:[...ledger.learning[id].days.filter(x=>x.date!==date),e]}}};
}
// The same practice, done in a workout: it also stands in that workout's record, in the place of the sets. That day's own readiness
// check has to be saved and clear.
export function practiseInWorkout(ledger,sessionId,id,{good,watched=false,headHold}){
 const r=ledger.sessions[sessionId],s=learningNow(ledger,id);if(!r||r.status!=='started')throw Error('This workout is already closed.');
 const b=r.dose.blocks.find(x=>x.id===id);if(!b?.sets||!s)throw Error('This exercise isn’t being learnt.');
 if(!ledger.checks?.[r.date])throw Error('Save today’s readiness check first.');
 const next=practiseOn(ledger,id,{date:r.date,good,watched,headHold});return {...next,sessions:{...next.sessions,[sessionId]:{...r,practice:{...(r.practice||{}),[id]:{step:s.step,good,watched}}}}};
}
export const practisedIn=(record,id)=>own(record?.practice,id);
// Loaded sets for something still being learnt are refused by the record itself. `restoring`: a saved record is being checked. Sets from
// earlier on the day it was marked were real, so that one day is allowed and no other.
export function requireLearnt(ledger,id,date,{restoring=false}={}){if(learningOn(ledger,id,date)&&!(restoring&&ledger.learning[id].from===date))throw Error('You’re still learning this one. Do its practice today; the sets open when you’ve passed every step.');}

/* ---------------- what a restored record may hold ---------------- */
export const practiceCheckValid=x=>!!x&&typeof x==='object'&&Object.keys(x).sort().join()==='date,stop'&&day(x.date)&&(x.stop===null||STOPS.includes(x.stop));
export const learningValid=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.entries(x).every(([id,e])=>{const list=e?.days;return canLearn(id)&&!!e&&Object.keys(e).every(k=>['from','days','ended'].includes(k))&&day(e.from)&&(e.ended===undefined||day(e.ended)&&e.ended>=e.from)&&Array.isArray(list)&&list.length<=1000&&list.every(p=>p&&typeof p==='object'&&Object.keys(p).sort().join()==='adult,date,good,well'&&day(p.date)&&p.date>=e.from&&(e.ended===undefined||p.date<=e.ended)&&typeof p.good==='boolean'&&typeof p.adult==='boolean'&&p.well===true)&&new Set(list.map(p=>p.date)).size===list.length;});
export const practiceValid=(record)=>{const p=record.practice;return p===undefined||!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([id,e])=>canLearn(id)&&record.dose.blocks.some(b=>b.id===id&&b.sets)&&e&&typeof e==='object'&&Object.keys(e).length===3&&Number.isInteger(e.step)&&e.step>=1&&e.step<=6&&typeof e.good==='boolean'&&typeof e.watched==='boolean');};
