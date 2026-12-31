import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgression,adaptiveProgressionAdvice,sessionMetInFull} from './adaptive-ledger.js';

/* Cycle 10, round 4 (Claude). THE SAME WEIGHT BACK AFTER ONE AMBER DAY, strict form. Invented athletes.
   Given only when the ONE thing between the last clean session of today's prescription and today is a single amber day
   of that same prescription, in the same plan and version, on which the WHOLE eased session was done as prescribed.
   The weight is the last clean weight and never more. These tests try to get a number out of it any other way.
   Round 5: every day in between is read, not only the days with this lift; "done in full" also asks for a weight on
   every lift that carries one and for the full minutes of timed work; the older rule (Cycle 8) is held to the same
   reading; and the broader measure-only form is attacked the same way. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'amber',version:1,start,age:30,days:['mon','wed','fri','sat'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}};
const fresh=()=>appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:start,confirmed:true});
const sig=b=>JSON.stringify([b.sets,b.reps,b.restSeconds,b.effort,b.loadingIntent,b.progression]);
/* do one day. set(b,i,row) may change one logged set; timed(b,row) one timed block; interval(b,i,row) one interval. */
const train=(l,date,{kg=()=>60,readiness='G',stop=null,begin={},set=(b,i,row)=>row,timed=(b,row)=>row,interval=(b,i,row)=>row}={})=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true,...begin});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
 for(const b of rec.dose.blocks){
  if(stop&&b.id===stop.at)return stopAdaptiveSession(out,id,stop.why);
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,interval(b,i,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true}));}
  else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,set(b,i,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg(b),reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true}));}
  else out=logAdaptiveBlock(out,id,timed(b,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true}));
 }
 return stop?out:completeAdaptiveSession(out,id);
};
const base=fresh(),all=base.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase})));
/* a lift, and three sessions of one prescription of it a week apart (a, b, c), with the lift's OTHER prescription in
   between: the case the older rule leaves silent */
const ID='back-squat',mine=all.filter(s=>s.phase!=='recovery'&&s.blocks.some(x=>x.id===ID));
const [a,b,c]=mine.filter(s=>sig(s.blocks.find(x=>x.id===ID))===sig(mine[0].blocks.find(x=>x.id===ID)));
const between=all.filter(s=>s.date>a.date&&s.date<c.date&&s.date!==b.date),otherDose=between.filter(s=>s.blocks.some(x=>x.id===ID));
const target=c.blocks.find(x=>x.id===ID);
/* the history: a clean and green, b amber, everything else in between clean and green. over[date] changes one day. */
const history=(over={})=>{let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<c.date)){const o=over[s.date]??{};if(o.skip)continue;l=train(l,s.date,{readiness:s.date===b.date?'Y':'G',...o});}return l;};
const ask=(l,opts={})=>{const blk=adaptiveDay(l,c.date).session.blocks.find(x=>x.id===ID);return {advice:adaptiveProgressionAdvice(l,ID,c.date,blk,{readiness:'G',increment:2.5,...opts}),number:adaptiveProgression(l,ID,c.date,blk,{readiness:'G',increment:2.5,...opts})};};
const silent=(l,name)=>{const {advice,number}=ask(l);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toBeUndefined();};
const amberBlocks=()=>{const l=history();return Object.values(l.sessions).find(r=>r.date===b.date).dose.blocks;};
const anotherLift=()=>amberBlocks().find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');

describe('the same weight back after one amber day',()=>{
 it('the setup is the one intended',()=>{
  expect(a&&b&&c).toBeTruthy();expect((Date.parse(c.date)-Date.parse(a.date))/864e5).toBeLessThanOrEqual(14);
  expect(otherDose.length).toBeGreaterThan(0);expect(target.progression).toBe('double-progression');
  const rec=Object.values(history().sessions).find(r=>r.date===b.date);
  expect(rec.readiness).toBe('Y');expect(rec.dose.actualDose).toBe('reduced');expect(rec.status).toBe('completed');expect(sessionMetInFull(rec)).toBe(true);expect(anotherLift()).toBeTruthy();
 });
 it('gives the last clean weight, never more, and no more reps than were done',()=>{
  const {advice,number}=ask(history());
  expect(number).toBeNull();expect(advice.suggestion).toBeNull();
  expect(advice.guide).toEqual({kind:'return-repeat-amber',kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,gaps:1});
  // whatever was on the bar on the amber day, the weight handed back is the clean session's
  for(const amberKg of [30,60,90]){const g=ask(history({[b.date]:{kg:x=>x.id===ID?amberKg:60}})).advice.guide;expect(g.kg).toBe(60);expect(g.benchmarkKg).toBe(60);}
  // the clean session reached only the bottom of the range: the repeat asks for no more than that
  // (the lift's other prescription is kept lighter here, so that it is not already ahead of this repeat)
  const low=ask(history({[a.date]:{set:(blk,i,row)=>blk.id===ID?{...row,reps:blk.reps[0]}:row},...Object.fromEntries(otherDose.map(o=>[o.date,{kg:x=>x.id===ID?50:60}]))})).advice.guide;
  expect(low).toMatchObject({kind:'return-repeat-amber',kg:60,targetReps:target.reps[0]});
  // it is a guide, never a progression number, on every weight step the athlete might have
  for(const increment of [null,1,2.5,5])expect(ask(history(),{increment}).number).toBeNull();
 });
 it('only on a green day',()=>{
  const l=history(),blk=adaptiveDay(l,c.date).session.blocks.find(x=>x.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,ID,c.date,blk,{readiness}).guide).toBeUndefined();
 });
});

describe('the whole amber session must have been done as prescribed, not only this lift',()=>{
 const other=anotherLift();
 it('another lift one rep short, short of reserve, or logged without an effort',()=>{
  silent(history({[b.date]:{set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift a rep short');
  silent(history({[b.date]:{set:(blk,i,row)=>blk.id===other.id&&i===blk.sets-1?{...row,rir:blk.effort.min-1}:row}}),'another lift short of reserve');
  silent(history({[b.date]:{set:(blk,i,row)=>blk.id===other.id?{...row,rir:null}:row}}),'another lift with no effort logged');
 });
 it('this lift short of its reps or reserve, or at uneven weights',()=>{
  silent(history({[b.date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'a rep short');
  silent(history({[b.date]:{set:(blk,i,row)=>blk.id===ID?{...row,rir:blk.effort.min-1}:row}}),'short of reserve');
  if(amberBlocks().find(x=>x.id===ID).sets>1)silent(history({[b.date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,kg:55}:row}}),'uneven weights');
 });
 it('reads a session as done in full only when every part of it was',()=>{
  const rec=Object.values(history().sessions).find(r=>r.date===b.date),ok=JSON.stringify(rec),copy=()=>JSON.parse(ok);
  expect(sessionMetInFull(rec)).toBe(true);
  const lift=rec.dose.blocks.find(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
  const broken={
   'a set missing':r=>{delete r.sets[lift.id+':0'];},
   'a set not ticked':r=>{r.sets[lift.id+':0'].completed=false;},
   'a set under its lowest reps':r=>{r.sets[lift.id+':0'].reps=lift.reps[0]-1;},
   'a set short of reserve':r=>{r.sets[lift.id+':0'].rir=lift.effort.min-1;},
   'a set with no effort':r=>{r.sets[lift.id+':0'].rir=null;},
   'stopped':r=>{r.status='stopped';r.stopReason='time';},
   'still open':r=>{r.status='started';},
   'a lift practised instead of trained':r=>{r.practice={[lift.id]:{}};},
   'no dose':r=>{delete r.dose.blocks;},
  };
  for(const [name,change] of Object.entries(broken)){const r=copy();change(r);expect(sessionMetInFull(r),name).toBe(false);}
  // holds, carries, timed blocks and intervals, on a made-up record
  const made=(blocks,sets={},timed={})=>({status:'completed',dose:{blocks},sets,blocks:timed});
  const hold={id:'h',sets:2,holdSeconds:20},carry={id:'k',sets:1,distanceM:30},easy={id:'e',minutes:10},ints={id:'n',intervals:{count:2,workSeconds:30,restSeconds:60}};
  const row=(id,i,o)=>({[id+':'+i]:{exerciseId:id,index:i,completed:true,weight:null,reps:null,rir:null,seconds:null,distanceM:null,...o}});
  expect(sessionMetInFull(made([hold,carry,easy,ints],{...row('h',0,{seconds:20}),...row('h',1,{seconds:25}),...row('k',0,{distanceM:30})},{e:{seconds:600,completed:true},n:{completed:true,metPrescription:true}}))).toBe(true);
  expect(sessionMetInFull(made([hold],{...row('h',0,{seconds:20}),...row('h',1,{seconds:19})})),'a hold a second short').toBe(false);
  expect(sessionMetInFull(made([carry],row('k',0,{distanceM:29}))),'a carry a metre short').toBe(false);
  expect(sessionMetInFull(made([easy],{},{e:{seconds:600,completed:false}})),'a timed block not ticked').toBe(false);
  expect(sessionMetInFull(made([easy],{},{})),'a timed block not logged').toBe(false);
  expect(sessionMetInFull(made([ints],{},{n:{completed:true,metPrescription:false}})),'intervals short of their work or rest').toBe(false);
  expect(sessionMetInFull(made([hold],{...row('h',1,{seconds:20}),...{'h:2':{exerciseId:'h',index:2,completed:true,seconds:20}}})),'set numbers that do not run 0, 1').toBe(false);
  for(const nothing of [null,undefined,{},{status:'completed'}])expect(sessionMetInFull(nothing)).toBe(false);
  // Round 5. A lift that carries a weight must have one logged; a push-up or pull-up need not
  const squat={id:'back-squat',kind:'strength',sets:1,reps:[5,8],effort:{method:'rir',min:2,max:3}},pushup={id:'pushup',kind:'strength',sets:1,reps:[6,10],effort:{method:'rir',min:2,max:3}},pullup={...pushup,id:'pullup'},curl={...squat,id:'legcurl',kind:'accessory'},pulldown={...squat,id:'pulldown'};
  const lifted=(blk,weight)=>made([blk],row(blk.id,0,{reps:blk.reps[0],rir:blk.effort.min,weight}));
  for(const blk of [squat,curl,pulldown]){expect(sessionMetInFull(lifted(blk,60)),blk.id).toBe(true);for(const w of [null,0,undefined,NaN])expect(sessionMetInFull(lifted(blk,w)),blk.id+' with no weight').toBe(false);}
  for(const blk of [pushup,pullup])for(const w of [null,0,10])expect(sessionMetInFull(lifted(blk,w)),blk.id).toBe(true);
  expect(sessionMetInFull(lifted({...squat,unloaded:true},null)),'a lift prescribed unloaded').toBe(true);
  // timed work must be logged for the minutes prescribed: exactly the minutes is done, a second under is cut short
  for(const [seconds,ok] of [[600,true],[900,true],[599,false],[60,false],[null,false]])expect(sessionMetInFull(made([easy],{},{e:{seconds,completed:true}})),'ten minutes logged as '+seconds+' s').toBe(ok);
 });
});

describe('never after anything but that one amber day',()=>{
 const last=amberBlocks()[amberBlocks().length-1].id;
 it('a session cut short, pain, illness, a red day, a held day or a return after a break',()=>{
  for(const why of ['time','fatigue','pain','illness','other'])silent(history({[b.date]:{stop:{at:last,why}}}),'amber day stopped: '+why);
  silent(history({[b.date]:{readiness:'R'}}),'red day');
  silent(history({[b.date]:{begin:{returningAfterBreak:true}}}),'return after a break');
  // pain or a red day on ANY day in between, even one without this lift
  const noLift=between.find(s=>!s.blocks.some(x=>x.id===ID));
  expect(noLift).toBeTruthy();silent(history({[noLift.date]:{stop:{at:noLift.blocks[noLift.blocks.length-1].id,why:'pain'}}}),'pain on another day');silent(history({[noLift.date]:{readiness:'R'}}),'red on another day');
 });
 it('a missed session of the lift as well, or a second eased day',()=>{
  silent(history({[otherDose[0].date]:{skip:true}}),'a missed session of the other prescription as well');
  silent(history({[otherDose[0].date]:{readiness:'Y'}}),'a second amber day');
  silent(history({[otherDose[0].date]:{stop:{at:otherDose[0].blocks[otherDose[0].blocks.length-1].id,why:'time'}}}),'another day cut short');
  silent(history({[b.date]:{skip:true},[otherDose[0].date]:{readiness:'Y'}}),'the amber day was the other prescription and this one was missed');
 });
 it('a clean session that was not clean: uneven weights, a rep short, no reserve, or under five kilos',()=>{
  silent(history({[a.date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,kg:57.5}:row}}),'uneven benchmark');
  silent(history({[a.date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'benchmark a rep short');
  silent(history({[a.date]:{set:(blk,i,row)=>blk.id===ID?{...row,rir:blk.effort.min-1}:row}}),'benchmark short of reserve');
  silent(history({[a.date]:{kg:x=>x.id===ID?2.5:60},[b.date]:{kg:x=>x.id===ID?2.5:60}}),'under five kilos');
  // a set of the lift's other prescription failed in between
  silent(history({[otherDose[0].date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'a failed set of the other prescription');
 });
 it('a new version of the plan',()=>{
  // the athlete changes their plan after the amber day: today belongs to version 2, the records to version 1
  const moved=appendAdaptivePlan(history(),{...raw,version:2,start:c.date},{today:b.date,confirmed:true});
  const blk=adaptiveDay(moved,c.date).session.blocks.find(x=>x.id===ID);expect(blk).toBeTruthy();
  const advice=adaptiveProgressionAdvice(moved,ID,c.date,blk,{readiness:'G',increment:2.5});
  expect(advice.suggestion).toBeNull();expect(advice.guide?.kg).toBeUndefined();expect(advice.guide?.kind).not.toBe('return-repeat-amber');
  expect(adaptiveProgression(moved,ID,c.date,blk,{readiness:'G',increment:2.5})).toBeNull();
 });
 it('not when a newer clean session of the other prescription is already ahead',()=>{
  // the same lift at its other prescription, done clean since the benchmark at a heavier weight for today's lowest reps or more
  const o=otherDose[0],ob=o.blocks.find(x=>x.id===ID);
  const heavier=history({[o.date]:{kg:x=>x.id===ID?70:60,set:(blk,i,row)=>blk.id===ID?{...row,reps:Math.max(blk.reps[0],Math.min(blk.reps[1],target.reps[0]))}:row}});
  expect(ob.reps[1]>=target.reps[0]&&o.date>a.date).toBe(true);silent(heavier,'heavier and for enough reps');
  // the same weight for more reps than the clean session reached is ahead too
  silent(history({[a.date]:{set:(blk,i,row)=>blk.id===ID?{...row,reps:blk.reps[0]}:row}}),'same weight, more reps');
  // lighter, or the same weight for no more reps, is not ahead: the repeat stands
  const lighter=history({[o.date]:{kg:x=>x.id===ID?50:60}});
  expect(ask(lighter).advice.guide).toMatchObject({kind:'return-repeat-amber',kg:60});
 });
});

describe('the broader form is measure-only',()=>{
 it('an amber day of the lift\u2019s OTHER prescription gives nothing in the app, and is marked when a measuring script asks',()=>{
  // a clean and green; then the lift's other prescription on an amber day, done in full; then today's prescription comes round
  const o=otherDose.find(s=>s.date>a.date&&s.date<b.date)||otherDose[0];
  let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<b.date))l=train(l,s.date,{readiness:s.date===o.date?'Y':'G'});
  expect(o.date<b.date).toBe(true);
  {
   const blk=adaptiveDay(l,b.date).session.blocks.find(x=>x.id===ID);
   const app=adaptiveProgressionAdvice(l,ID,b.date,blk,{readiness:'G',increment:2.5}),measured=adaptiveProgressionAdvice(l,ID,b.date,blk,{readiness:'G',increment:2.5,measureAmberReturn:'any'});
   expect(app.suggestion).toBeNull();expect(app.guide).toBeUndefined();
   expect(measured.guide).toEqual({kind:'return-repeat-amber',kg:60,targetReps:blk.reps[1],benchmarkDate:a.date,benchmarkKg:60,gaps:1,measureOnly:true});
  }
  // the old name for the strict form does nothing extra: it is simply what the app does
  expect(ask(history(),{measureAmberReturn:'same'}).advice.guide).toEqual(ask(history()).advice.guide);
 });
});

describe('round 5: every day in between is read, not only the days with this lift',()=>{
 const unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID)),day=unrelated[0],lastOf=s=>s.blocks[s.blocks.length-1].id;
 it('the setup: there are other sessions in between, and real rest days',()=>{
  expect(unrelated.length).toBeGreaterThan(1);
  const l=history(),logged=new Set(Object.values(l.sessions).map(r=>r.date)),scheduled=new Set(all.map(s=>s.date));let rest=0;
  for(let t=Date.parse(a.date)+864e5;t<Date.parse(c.date);t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(!scheduled.has(d)&&!logged.has(d))rest++;}
  expect(rest).toBeGreaterThan(2);                                  // days with nothing scheduled and nothing logged
  expect(ask(l).advice.guide).toMatchObject({kind:'return-repeat-amber',kg:60});   // and they are fine
 });
 it('an unrelated session missed, eased, cut short or left open ends it',()=>{
  for(const s of unrelated){
   silent(history({[s.date]:{skip:true}}),'missed: '+s.kind+' on '+s.day);
   silent(history({[s.date]:{readiness:'Y'}}),'amber: '+s.kind+' on '+s.day);
   silent(history({[s.date]:{stop:{at:lastOf(s),why:'time'}}}),'cut short for time: '+s.kind+' on '+s.day);
   silent(history({[s.date]:{stop:{at:lastOf(s),why:'fatigue'}}}),'cut short, tired: '+s.kind+' on '+s.day);
  }
  // opened and never finished: a session still open on a day in between
  let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<c.date)){if(s.date===day.date){l=beginAdaptiveSession(l,s.date,{today:s.date,readiness:'G',cleared:true});continue;}l=train(l,s.date,{readiness:s.date===b.date?'Y':'G'});}
  expect(Object.values(l.sessions).find(r=>r.date===day.date).status).toBe('started');silent(l,'left open');
 });
 it('a day or a record in between that belongs to another plan or version ends it',()=>{
  // a record in between carrying another version of the plan
  const l=history(),rec=Object.values(l.sessions).find(r=>r.date===day.date);
  const other={...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}};
  silent(other,'a record from another version');
  const renamed={...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,id:'someone-elses'}}}};
  silent(renamed,'a record from another plan');
  // and the plan itself changed after the amber day (today belongs to version 2)
  const moved=appendAdaptivePlan(history(),{...raw,version:2,start:c.date},{today:b.date,confirmed:true}),blk=adaptiveDay(moved,c.date).session.blocks.find(x=>x.id===ID);
  expect(adaptiveProgressionAdvice(moved,ID,c.date,blk,{readiness:'G',increment:2.5}).guide?.kind).not.toBe('return-repeat-amber');
 });
 it('the amber day itself: a lift that carries a weight logged with none, or timed work cut short',()=>{
  const weighted=amberBlocks().find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&!x.unloaded&&['strength','accessory'].includes(x.kind));
  expect(weighted).toBeTruthy();
  silent(history({[b.date]:{set:(blk,i,row)=>blk.id===weighted.id&&i===0?{...row,kg:null}:row}}),'another lift with no weight logged');
  silent(history({[b.date]:{set:(blk,i,row)=>blk.id===weighted.id?{...row,kg:0}:row}}),'another lift logged at 0 kg');
 });
});

describe('round 5: the older rule (Cycle 8) is held to the same whole-session reading',()=>{
 /* an athlete whose lift comes round at one prescription a week apart with nothing of it in between: the older rule's case */
 const raw3={...raw,id:'older',days:['mon','wed','sat'],priority:'balanced',experience:'some'},base3=appendAdaptivePlan(emptyAdaptiveLedger(),raw3,{today:start,confirmed:true});
 const all3=base3.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase}))),mine3=all3.filter(s=>s.phase!=='recovery'&&s.blocks.some(x=>x.id===ID));
 const [a3,b3,c3]=mine3.filter(s=>sig(s.blocks.find(x=>x.id===ID))===sig(mine3[0].blocks.find(x=>x.id===ID)));
 const history3=(over={})=>{let l=base3;for(const s of all3.filter(s=>s.date>=a3.date&&s.date<c3.date)){const o=over[s.date]??{};if(o.skip)continue;l=train(l,s.date,{readiness:s.date===b3.date?'Y':'G',...o});}return l;};
 const ask3=l=>{const blk=adaptiveDay(l,c3.date).session.blocks.find(x=>x.id===ID);return {advice:adaptiveProgressionAdvice(l,ID,c3.date,blk,{readiness:'G',increment:2.5}),number:adaptiveProgression(l,ID,c3.date,blk,{readiness:'G',increment:2.5})};};
 const amber3=()=>Object.values(history3().sessions).find(r=>r.date===b3.date);
 it('an amber day done in full: the older rule still hands the weight back',()=>{
  expect(sessionMetInFull(amber3())).toBe(true);
  const {advice,number}=ask3(history3());
  expect(number).toMatchObject({kind:'repeat-interruption',kg:60});expect(advice.suggestion).toEqual(number);expect(advice.guide).toBeUndefined();
 });
 it('an amber day NOT done in full: nothing, from the older rule or the newer one',()=>{
  const blocks=amber3().dose.blocks,other=blocks.find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir'),weighted=blocks.find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&!x.unloaded&&['strength','accessory'].includes(x.kind)),timedBlock=blocks.find(x=>!x.sets&&!x.intervals&&x.minutes>0);
  expect(other&&weighted&&timedBlock).toBeTruthy();   // this amber session has lifts and a timed block
  const cases={
   'another lift a rep short':{set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,reps:blk.reps[0]-1}:row},
   'another lift short of reserve':{set:(blk,i,row)=>blk.id===other.id?{...row,rir:blk.effort.min-1}:row},
   'another lift with no effort logged':{set:(blk,i,row)=>blk.id===other.id?{...row,rir:null}:row},
   'another lift with no weight logged':{set:(blk,i,row)=>blk.id===weighted.id&&i===0?{...row,kg:null}:row},
   'timed work a second short of its minutes':{timed:(blk,row)=>blk.id===timedBlock.id?{...row,seconds:Math.round(blk.minutes*60)-1}:row},
   'timed work logged as one minute':{timed:(blk,row)=>blk.id===timedBlock.id?{...row,seconds:60}:row},
  };
  for(const [name,o] of Object.entries(cases)){const {advice,number}=ask3(history3({[b3.date]:o}));expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toBeUndefined();}
 });
});

describe('round 5: the broader form (measure only), attacked the same way',()=>{
 /* a clean and green at today's prescription; then the lift's OTHER prescription on an amber day, done in full; then today */
 const o=otherDose.find(s=>s.date>a.date&&s.date<b.date),mid=all.filter(s=>s.date>a.date&&s.date<b.date&&s.date!==o.date),lastOf=s=>s.blocks[s.blocks.length-1].id;
 const hist=(over={})=>{let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<b.date)){const v=over[s.date]??{};if(v.skip)continue;l=train(l,s.date,{readiness:s.date===o.date?'Y':'G',...v});}return l;};
 const askB=(l,opts={measureAmberReturn:'any'})=>{const blk=adaptiveDay(l,b.date).session.blocks.find(x=>x.id===ID);return {advice:adaptiveProgressionAdvice(l,ID,b.date,blk,{readiness:'G',increment:2.5,...opts}),number:adaptiveProgression(l,ID,b.date,blk,{readiness:'G',increment:2.5,...opts}),blk};};
 const none=(l,name)=>{const {advice,number}=askB(l);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toBeUndefined();};
 const amberOther=()=>Object.values(hist().sessions).find(r=>r.date===o.date).dose.blocks;
 it('the setup, and what it gives when a measuring script asks: the last clean weight, marked, never more',()=>{
  expect(o).toBeTruthy();expect(mid.length).toBeGreaterThan(0);
  const {advice,number,blk}=askB(hist());
  expect(number).toBeNull();expect(advice.guide).toEqual({kind:'return-repeat-amber',kg:60,targetReps:blk.reps[1],benchmarkDate:a.date,benchmarkKg:60,gaps:1,measureOnly:true});
  expect(askB(hist(),{}).advice.guide).toBeUndefined();                     // the app, which never asks
  for(const kg of [30,90])expect(askB(hist({[o.date]:{kg:x=>x.id===ID?kg:60}})).advice.guide.kg).toBe(60);
 });
 it('missed: a session of the lift, or any other scheduled session, left unlogged',()=>{
  for(const s of mid)none(hist({[s.date]:{skip:true}}),'missed '+s.kind);
 });
 it('shortened: the amber day or another day cut short, or a lift logged with no weight',()=>{
  for(const why of ['time','fatigue','pain','illness','other'])none(hist({[o.date]:{stop:{at:lastOf(o),why}}}),'amber day stopped: '+why);
  for(const s of mid)none(hist({[s.date]:{stop:{at:lastOf(s),why:'time'}}}),'another day cut short');
  // (this athlete's amber session has no timed block; timed work under its minutes is tried on the older rule's athlete above and on a made-up record)
  const other=amberOther().find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');expect(other).toBeTruthy();
  none(hist({[o.date]:{set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,kg:null}:row}}),'a lift with no weight logged');
 });
 it('changed: another plan version, a record from another plan, a second eased day, a red day, a return after a break',()=>{
  const l=hist(),rec=Object.values(l.sessions).find(r=>r.date===mid[0].date);
  none({...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}},'a record from another version');
  const moved=appendAdaptivePlan(hist(),{...raw,version:2,start:b.date},{today:o.date,confirmed:true}),blk=adaptiveDay(moved,b.date).session.blocks.find(x=>x.id===ID);
  expect(adaptiveProgressionAdvice(moved,ID,b.date,blk,{readiness:'G',increment:2.5,measureAmberReturn:'any'}).guide?.kind).not.toBe('return-repeat-amber');
  for(const s of mid)none(hist({[s.date]:{readiness:'Y'}}),'a second amber day');
  none(hist({[o.date]:{readiness:'R'}}),'a red day');none(hist({[o.date]:{begin:{returningAfterBreak:true}}}),'a return after a break');
  for(const readiness of ['Y','R'])expect(askB(hist(),{measureAmberReturn:'any',readiness}).advice.guide).toBeUndefined();
 });
 it('failed: a set short of its reps or reserve, on the amber day (this lift or another) or in the clean session',()=>{
  const other=amberOther().find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
  none(hist({[o.date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'this lift a rep short on the amber day');
  none(hist({[o.date]:{set:(blk,i,row)=>blk.id===ID?{...row,rir:blk.effort.min-1}:row}}),'this lift short of reserve on the amber day');
  none(hist({[o.date]:{set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift a rep short on the amber day');
  none(hist({[o.date]:{set:(blk,i,row)=>blk.id===other.id?{...row,rir:blk.effort.min-1}:row}}),'another lift short of reserve on the amber day');
  none(hist({[a.date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'the clean session a rep short');
  none(hist({[a.date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,kg:57.5}:row}}),'the clean session uneven');
 });
 it('a newer, better benchmark: the amber-day sets themselves are never the benchmark, and a clean session already ahead ends it',()=>{
  // heavier work on the amber day is not borrowed: the answer stays the clean session's 60
  expect(askB(hist({[o.date]:{kg:x=>x.id===ID?80:60}})).advice.guide).toMatchObject({kg:60,benchmarkKg:60,benchmarkDate:a.date});
  // the full strict history (a clean, other prescription clean and HEAVIER, b amber, then c): already ahead, so nothing
  const o2=otherDose[0],ob=o2.blocks.find(x=>x.id===ID);
  const ahead=history({[o2.date]:{kg:x=>x.id===ID?70:60,set:(blk,i,row)=>blk.id===ID?{...row,reps:Math.max(blk.reps[0],Math.min(blk.reps[1],target.reps[0]))}:row}});
  expect(ob.reps[1]>=target.reps[0]).toBe(true);
  expect(ask(ahead,{measureAmberReturn:'any'}).advice.guide).toBeUndefined();expect(ask(ahead,{measureAmberReturn:'any'}).number).toBeNull();
  // a newer clean session of TODAY'S prescription is used by the ordinary rules instead: no amber guide is built on the older one
  const newer=askB(hist({[o.date]:{readiness:'G'}}));expect(newer.advice.guide?.kind).not.toBe('return-repeat-amber');
 });
});
