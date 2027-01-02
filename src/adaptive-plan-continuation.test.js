import {describe,it,expect} from 'vitest';
import {planContinuation,continuationLine,blockWeek,WHY_WEEK_ONE} from './adaptive-plan-continuation.js';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession} from './adaptive-ledger.js';
import {validateAdaptiveBackup} from './adaptive-backup-schema.js';
import {focusBlock} from './adaptive-week-review.js';
/* CHANGING DAYS OR KIT WITHOUT GOING BACK TO WEEK 1. Invented athletes. */
const start='2027-01-04',GYM=['dumbbells','bench-adjustable','barbell','rack','cable','bike','treadmill'],add=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const raw={id:'carry',version:1,start,age:30,days:['mon','thu'],minutes:45,priority:'strength',experience:'some',equipment:GYM,combat:{},combatMinutes:{},physiqueFocus:[],competingSoon:false};
const train=(l,date,{readiness='G',stop=null}={})=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});const id=adaptiveDay(out,date).session.id;
 for(const b of out.sessions[id].dose.blocks){
  if(b.intervals)for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});
  else if(b.sets)for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:b.reps?40:null,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});
  else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
  if(stop)return stopAdaptiveSession(out,id,stop);
 }
 return completeAdaptiveSession(out,id);
};
const upTo=(l,to,{skip=()=>false,how=()=>({})}={})=>{let out=l;for(const s of out.plans.at(-1).weeks.flatMap(w=>w.sessions))if(s.date<to&&!skip(s.date))out=train(out,s.date,how(s.date));return out;};
const first=(more={})=>appendAdaptivePlan(emptyAdaptiveLedger(),{...raw,...more},{today:start,confirmed:true});
// six weeks trained, and a change on the Saturday for the Monday of week 7
const today=add(start,40),next=add(start,42),six=upTo(first(),today),ask=(more={},l=six,t=today)=>planContinuation(l,{...raw,version:2,start:next,...more},t);

describe('a changed plan carries on',()=>{
 it('moving a day in week 6 carries on at week 7, and says the weights stay',()=>{
  const c=ask({days:['tue','fri']});expect(c).toEqual({week:7,reason:null});expect(continuationLine(c)).toBe('You carry on at week 7 of 12. Your weights and records stay as they are.');
 });
 it('so does more time, another day, or a kit the plan already knew',()=>{for(const more of [{minutes:60},{days:['mon','wed','sat']},{equipment:GYM.filter(x=>x!=='cable')}])expect(ask(more).week===7||ask(more).reason==='jump'||ask(more).reason==='learning').toBe(true);expect(ask({equipment:GYM.filter(x=>x!=='cable')}).week).toBe(7);});
 it('the new plan has 12 dated weeks, each with the phase of its week of the block, and then the block starts again',()=>{
  const own=createAdaptivePrescription({...raw,days:['tue','fri'],start:next}),on=createAdaptivePrescription({...raw,days:['tue','fri'],start:next,continuesFrom:7});
  expect(on.weeks.map(w=>w.week)).toEqual([1,2,3,4,5,6,7,8,9,10,11,12]);expect(on.weeks.map(w=>w.phase)).toEqual([6,7,8,9,10,11,0,1,2,3,4,5].map(i=>own.weeks[i].phase));
  expect([1,6,7].map(n=>blockWeek(on,n))).toEqual([7,12,1]);expect(blockWeek(own,4)).toBe(4);
  for(const w of on.weeks)expect(w.sessions.every((s,k)=>s.date===add(next,(w.week-1)*7+['mon','tue','wed','thu','fri','sat','sun'].indexOf(s.day)))).toBe(true);
 });
 it('a lighter week that was due next is still next',()=>{const l=upTo(first(),add(start,47));const c=planContinuation(l,{...raw,version:2,start:add(start,49),days:['tue','fri']},add(start,47));expect(c.week).toBe(8);expect(createAdaptivePrescription({...raw,start:add(start,49),days:['tue','fri'],continuesFrom:8}).weeks[0].phase).toBe('recovery');});
 it('the plan after a carried-on plan takes the block up where it stopped; after an ordinary one it starts at week 1',()=>{
  const l=appendAdaptivePlan(six,{...raw,version:2,start:next,continuesFrom:7},{today,confirmed:true}),end=add(next,84),full=upTo(l,end);
  expect(planContinuation(full,{...raw,version:3,start:end},add(end,-1)).week).toBe(7);
  const plain=upTo(first(),add(start,84));expect(planContinuation(plain,{...raw,version:2,start:add(start,84)},add(start,83))).toEqual({week:1,reason:'finished'});
 });
 it('the record is accepted, read back the same, and the app says week 7',()=>{
  const l=appendAdaptivePlan(six,{...raw,version:2,start:next,days:['tue','fri'],continuesFrom:7},{today,confirmed:true}),record={schema:1,revision:1,ledger:l};
  expect(l.plans[1].continuesFrom).toBe(7);expect(focusBlock(l,add(next,1),{adult:true}).lines[0].text).toBe('Week 7 of 12.');expect(focusBlock(six,add(start,36),{adult:true}).lines[0].text).toBe('Week 6 of 12.');
  expect(validateAdaptiveBackup(record)).toBe(record);for(const bad of [0,1,13,2.5,'7',null]){const x=JSON.parse(JSON.stringify(record));x.ledger.plans[1].continuesFrom=bad;expect(()=>validateAdaptiveBackup(x),String(bad)).toThrow();}
 });
});
describe('and when it must not',()=>{
 it('a new goal or a change of experience starts at week 1 and says so',()=>{expect(ask({priority:'physique'})).toEqual({week:1,reason:'goal'});expect(ask({experience:'experienced'}).reason).toBe('experience');expect(continuationLine(ask({priority:'physique'}))).toMatch(/^You changed your goal/);});
 it('pain, illness, a red day or an unnamed stop in the last two weeks',()=>{
  const last=six.plans[0].weeks.flatMap(w=>w.sessions).filter(s=>s.date<today).at(-1).date;
  for(const how of [{stop:'pain'},{stop:'illness'},{stop:'other'}]){const l=upTo(first(),today,{how:d=>d===last?how:{}});expect(ask({},l).reason,JSON.stringify(how)).toBe('symptoms');}
  const red=JSON.parse(JSON.stringify(six));Object.values(red.sessions).at(-1).readiness='R';expect(ask({},red).reason).toBe('symptoms');
  const held=JSON.parse(JSON.stringify(six));held.checks={[add(today,-3)]:{painConcern:true}};expect(ask({},held).reason).toBe('symptoms');
 });
 it('not trained enough lately, or nothing in the last week',()=>{expect(ask({},upTo(first(),today,{skip:d=>d>=add(today,-14)})).reason).toBe('break');expect(ask({},upTo(first(),today,{skip:d=>d>=add(today,-7)})).reason).toBe('break');expect(ask({},first()).reason).toBe('break');});
 it('a gap after the old plan, or no plan at all',()=>{const plain=upTo(first(),add(start,84));expect(planContinuation(plain,{...raw,version:2,start:add(start,98)},add(start,97)).reason).toBe('finished');expect(planContinuation(emptyAdaptiveLedger(),raw,start)).toEqual({week:1,reason:'first'});expect(planContinuation(null,null,null).week).toBe(1);});
 it('explosive work the old plan did not have starts at week 1, to be learned first',()=>{const ball=[...GYM,'medball','wall'],l=upTo(first({priority:'power',equipment:ball}),today);expect(ask({priority:'power',equipment:ball,days:['tue','fri']},l).week).toBe(7);expect(ask({priority:'power',equipment:[...GYM,'space','landing-ready']},l)).toMatchObject({week:1,reason:'learning'});});
 it('someone new to training does not meet a new loaded lift in a later week',()=>{const home=['dumbbells'],l=upTo(first({experience:'new',equipment:home}),today);expect(ask({experience:'new',equipment:home,days:['tue','fri']},l).week).toBe(7);expect(ask({experience:'new',equipment:GYM},l)).toMatchObject({week:1,reason:'learning'});});
 it('never a big jump in work',()=>{const l=upTo(first({days:['mon'],minutes:30}),today),c=ask({days:['mon','tue','thu','sat'],minutes:90},l);if(c.week>1){const a=l.plans[0].weeks[5],b=createAdaptivePrescription({...raw,start:next,days:['mon','tue','thu','sat'],minutes:90,continuesFrom:c.week}).weeks.find(w=>w.phase!=='recovery'),f=createAdaptivePrescription({...raw,start:next,days:['mon','tue','thu','sat'],minutes:90}).weeks[0],n=w=>w.sessions.flatMap(s=>s.blocks).filter(x=>['strength','accessory'].includes(x.kind)&&!x.unloaded).reduce((t,x)=>t+x.sets,0);expect(n(b)).toBeLessThanOrEqual(1.25*Math.max(n(a),n(f)));}else expect(c.reason).toBe('jump');});
 it('every reason has words, or is one that needs none',()=>{for(const k of Object.keys(WHY_WEEK_ONE)){const line=continuationLine({week:1,reason:k});if(WHY_WEEK_ONE[k])expect(line).toMatch(/week 1/);else expect(line).toBeNull();}});
 it('without the field a plan is not marked, and a bad value is refused',()=>{expect('continuesFrom' in createAdaptivePrescription(raw)).toBe(false);for(const bad of [0,1,13,2.5,'7',null])expect(()=>createAdaptivePrescription({...raw,continuesFrom:bad}),String(bad)).toThrow(/valid week/);});
 it('asking changes nothing',()=>{const was=JSON.stringify(six);ask({days:['tue','fri']});expect(JSON.stringify(six)).toBe(was);});
});
