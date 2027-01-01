import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgressionAdvice,sessionMetInFull,savedDoseIsThePrescribedOne} from './adaptive-ledger.js';
import {markAdaptiveShort,clearAdaptiveShort,finishAdaptiveShort} from './adaptive-records.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';
import {shortPlan,shortSessionDone,shortAllLogged,shortMarkValid,SHORT_MINUTES} from './adaptive-short-session.js';

/* THE SHORT SESSION (owner's brief, 1 January 2027, 20:06; Claude). Invented athletes.
   The day's own session cut to its first exercises: same warm-up, same order, every set of what is kept. The record's
   dose is never changed, and a finished short session is saved as stopped for time. These tests hold that, and that
   the weight advice afterwards is EXACTLY what it is after a workout cut short for time at the same point. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'short',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}};
const make=(over={})=>appendAdaptivePlan(emptyAdaptiveLedger(),{...raw,...over},{today:start,confirmed:true});
const base=make(),all=base.plans[0].weeks.flatMap(w=>w.sessions),[mon1,wed1,fri1,mon2]=all;
const idOf=(l,date)=>adaptiveDay(l,date).session.id,rec=(l,date)=>l.sessions[idOf(l,date)];
const begin=(l,date,readiness='G')=>beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});
const logBlock=(l,id,b,kg=60)=>{
 if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=logAdaptiveInterval(l,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});return l;}
 if(b.sets){for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});return l;}
 return logAdaptiveBlock(l,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
};
const train=(l,date,kg=60)=>{l=begin(l,date);const id=idOf(l,date);for(const b of l.sessions[id].dose.blocks)l=logBlock(l,id,b,kg);return completeAdaptiveSession(l,id);};
/* a short session begun and its kept exercises logged */
const shortTo=(l,date,kg=60)=>{l=markAdaptiveShort(begin(l,date),idOf(l,date));const id=idOf(l,date),r=l.sessions[id];for(const b of r.dose.blocks.slice(0,r.short.keep))l=logBlock(l,id,b,kg);return l;};
const week1=()=>[mon1,wed1,fri1].reduce((l,s)=>train(l,s.date),base);

describe('The short session: what it holds',()=>{
 const dose=rec(begin(base,start),start).dose,plan=shortPlan(dose);
 it('the first exercises in the plan’s own order, by the plan’s own minutes, with the warm-up kept whole',()=>{
  expect(plan.kept).toEqual(dose.blocks.slice(0,plan.keep).map(b=>b.id));
  expect(plan.left).toEqual(dose.blocks.slice(plan.keep).map(b=>b.id));
  expect(plan.minutes).toBe(dose.warmUpMinutes+dose.blocks.slice(0,plan.keep).reduce((n,b)=>n+b.minutes,0));
  expect(plan.keep).toBeGreaterThanOrEqual(1);expect(plan.keep).toBeLessThan(dose.blocks.length);
  expect(plan.target).toBe(SHORT_MINUTES);
 });
 it('the first exercise is always kept, even when it takes the session past the time asked for; the next one is not',()=>{
  expect(shortPlan({warmUpMinutes:8,blocks:[{id:'a',minutes:15},{id:'b',minutes:12},{id:'c',minutes:10}]})).toMatchObject({keep:1,minutes:23,saved:22});
  expect(shortPlan({warmUpMinutes:5,blocks:[{id:'a',minutes:7},{id:'b',minutes:8},{id:'c',minutes:12}]})).toMatchObject({keep:2,minutes:20,kept:['a','b'],left:['c']});
 });
 it('nothing is offered when nothing honest can be: already short, too little saved, a block with no minutes',()=>{
  expect(shortPlan({warmUpMinutes:5,blocks:[{id:'a',minutes:7},{id:'b',minutes:8}]})).toBeNull();
  expect(shortPlan({warmUpMinutes:5,blocks:[{id:'a',minutes:15},{id:'b',minutes:9}]})).toBeNull();
  expect(shortPlan({warmUpMinutes:5,blocks:[{id:'a',minutes:15}]})).toBeNull();
  expect(shortPlan({warmUpMinutes:5,blocks:[{id:'a',minutes:15},{id:'b'}]})).toBeNull();
  expect(shortPlan(null)).toBeNull();expect(shortPlan(dose,30)).toBeNull();
 });
 it('it holds for an eased day and a recovery-only day too, or offers nothing',()=>{
  for(const readiness of ['Y','R']){const d=rec(begin(base,start,readiness),start).dose,p=shortPlan(d);if(p)expect(p.kept).toEqual(d.blocks.slice(0,p.keep).map(b=>b.id));}
 });
});

describe('The short session: the record',()=>{
 it('marking it changes nothing in the dose, and the plan is untouched',()=>{
  const begun=begin(base,start),marked=markAdaptiveShort(begun,idOf(begun,start));
  expect(rec(marked,start).dose).toEqual(rec(begun,start).dose);
  expect(marked.plans).toEqual(base.plans);
  expect(rec(marked,start).short).toEqual({minutes:SHORT_MINUTES,keep:shortPlan(rec(begun,start).dose).keep});
  expect(savedDoseIsThePrescribedOne(marked,rec(marked,start))).toBe(true);
 });
 it('it must be chosen before anything is logged, once, on an open workout',()=>{
  const begun=begin(base,start),id=idOf(begun,start),first=rec(begun,start).dose.blocks[0];
  expect(()=>markAdaptiveShort(logBlock(begun,id,first),id)).toThrow('Choose the short session before logging anything.');
  expect(()=>markAdaptiveShort(markAdaptiveShort(begun,id),id)).toThrow('This is already a short session.');
  expect(()=>markAdaptiveShort(base,id)).toThrow();
  expect(()=>markAdaptiveShort(train(base,start),id)).toThrow();
  expect(()=>markAdaptiveShort(begun,id,45)).toThrow('Today’s session is already short.');
 });
 it('finishing needs every set of its exercises, and saves it as stopped for time',()=>{
  const begun=markAdaptiveShort(begin(base,start),idOf(base,start)),id=idOf(begun,start),r=rec(begun,start);
  expect(()=>finishAdaptiveShort(begun,id)).toThrow('Some sets of the short session are not logged.');
  const one=logAdaptiveSet(begun,id,{exerciseId:r.dose.blocks[0].id,index:0,kg:60,reps:r.dose.blocks[0].reps[1],rir:r.dose.blocks[0].effort.min+1,completed:true});
  expect(()=>finishAdaptiveShort(one,id)).toThrow('Some sets of the short session are not logged.');
  const done=finishAdaptiveShort(shortTo(base,start),id);
  expect(rec(done,start)).toMatchObject({status:'stopped',stopReason:'time',short:r.short});
  expect(rec(done,start).dose).toEqual(r.dose);
  expect(()=>finishAdaptiveShort(begin(base,start),id)).toThrow('This is not a short session.');
 });
 it('a finished short session is told apart from an abandoned workout',()=>{
  const id=idOf(base,start),done=finishAdaptiveShort(shortTo(base,start),id);
  expect(shortSessionDone(rec(done,start))).toBe(true);
  const abandoned=stopAdaptiveSession(markAdaptiveShort(begin(base,start),id),id,'time');
  expect(shortSessionDone(rec(abandoned,start))).toBe(false);
  for(const why of ['pain','illness','fatigue','other'])expect(shortSessionDone(rec(stopAdaptiveSession(shortTo(base,start),id,why),start)),why).toBe(false);
  const plainStop=(()=>{let l=begin(base,start);l=logBlock(l,id,rec(l,start).dose.blocks[0]);return stopAdaptiveSession(l,id,'time');})();
  expect(shortSessionDone(rec(plainStop,start))).toBe(false);
  expect(shortSessionDone(rec(train(base,start),start))).toBe(false);expect(shortSessionDone(undefined)).toBe(false);
  expect(sessionMetInFull(rec(done,start))).toBe(false);
 });
 it('"I have time for all of it" takes the mark off, and the whole session can then be finished as usual',()=>{
  const id=idOf(base,start);let l=clearAdaptiveShort(shortTo(base,start),id);
  expect(rec(l,start).short).toBeUndefined();
  expect(()=>completeAdaptiveSession(l,id)).toThrow('Some prescribed sets are not logged.');
  for(const b of rec(l,start).dose.blocks.slice(shortPlan(rec(l,start).dose).keep))l=logBlock(l,id,b);
  expect(rec(completeAdaptiveSession(l,id),start).status).toBe('completed');
  expect(()=>clearAdaptiveShort(begin(base,start),id)).toThrow('This is not a short session.');
 });
});

describe('The short session: what everything else makes of it',()=>{
 it('the weight advice afterwards is exactly what it is after a workout cut short for time at the same point',()=>{
  for(const [name,first,kg] of [['first week',base,60],['second week, same weight',week1(),60],['second week, more weight',week1(),62.5]]){
   const date=first===base?start:mon2.date,id=idOf(first,date),asShort=finishAdaptiveShort(shortTo(first,date,kg),id);
   let asStop=begin(first,date);for(const b of rec(asStop,date).dose.blocks.slice(0,rec(asShort,date).short.keep))asStop=logBlock(asStop,id,b,kg);asStop=stopAdaptiveSession(asStop,id,'time');
   const {short,...bare}=rec(asShort,date);void short;expect(bare,name).toEqual(rec(asStop,date));
   let asked=0;
   for(const s of all.filter(x=>x.date>date).slice(0,6))for(const b of s.blocks.filter(x=>x.sets)){
    for(const increment of [null,2.5]){asked++;expect(adaptiveProgressionAdvice(asShort,b.id,s.date,b,{readiness:'G',increment}),name+' '+s.date+' '+b.id).toEqual(adaptiveProgressionAdvice(asStop,b.id,s.date,b,{readiness:'G',increment}));}
   }
   expect(asked).toBeGreaterThan(20);
  }
 });
 it('the record checker accepts the mark the day’s dose gives, and no other',()=>{
  const id=idOf(base,start),open=shortTo(base,start),done=finishAdaptiveShort(open,id),keep=rec(open,start).short.keep;
  expect(()=>validateAdaptiveLedger(open)).not.toThrow();expect(()=>validateAdaptiveLedger(done)).not.toThrow();
  const withMark=mark=>({...done,sessions:{...done.sessions,[id]:{...rec(done,start),short:mark}}});
  for(const bad of [{minutes:20,keep:keep+1},{minutes:20,keep:0},{minutes:30,keep},{minutes:20},{keep},{minutes:20,keep,extra:1},[20,keep],'yes',null,true])expect(()=>validateAdaptiveLedger(withMark(bad)),JSON.stringify(bad)).toThrow();
  expect(shortMarkValid({minutes:20,keep},rec(done,start).dose)).toBe(true);
  expect(shortAllLogged(rec(open,start))).toBe(true);expect(shortAllLogged(rec(markAdaptiveShort(begin(base,start),id),start))).toBe(false);
 });
});
