import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgression,adaptiveProgressionAdvice,sessionMetInFull,REPEAT_MISSED_VISITS_CAP,savedDoseIsThePrescribedOne} from './adaptive-ledger.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';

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
/* (owner's decision, 1 January 2027, 13:18) A TOP WEIGHT AFTER EASED DAYS. Where the strict return is not given, but
   everything on the lift since its clean session is an amber day done in full and every other day meets the plain
   repeat's standard, the app now shows the clean session's weight as a LIMIT. `limited` expects exactly that and no
   number; `silent` still expects nothing at all. */
const LIMIT='limit-after-amber';
const limited=(l,name,days=1)=>{const {advice,number}=ask(l);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toEqual({kind:LIMIT,kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,acrossAmberDays:days});};
/* (owner's go-ahead, 1 January 2027, 14:51) THE LIMIT'S OTHER TWO PARTS. After rest only, where more was missed than
   the same-weight repeat allows ("limit-after-rest"); and where a session of the lift was cut short for time or
   tiredness AFTER the lift was finished in full ("limit-after-stop"). The same weight, the same standard, a limit. */
const REST='limit-after-rest',STOP='limit-after-stop';
const limitedRest=(l,name,missedSessionsOfTheLift,missedVisits)=>{const {advice,number}=ask(l);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toEqual({kind:REST,kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,missedSessionsOfTheLift,missedVisits});};
const limitedStop=(l,name,stops=1,ambers=0)=>{const {advice,number}=ask(l);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toEqual({kind:STOP,kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,acrossStoppedSessions:stops,acrossAmberDays:ambers});};
/* (owner's instruction, 1 January 2027, 22:10) THE LIMIT'S FOURTH PART: EASED WORK AND REST TOGETHER. Valid eased or
   stopped work on the lift AND rest in between (a session of the lift left unlogged, the plan's lighter week, or more
   other sessions left unlogged than decision B's one). Each alone earned a limit; together they earned nothing. Now
   the same clean weight is shown as the most to lift. Every place below that used to expect nothing for exactly this
   reason now expects this, and says so. `silent` still expects nothing at all. */
const BOTH='limit-after-eased-and-rest';
const limitedBoth=(l,name,{ambers=1,stops=0,lift=0,visits=lift}={},opts={})=>{const {advice,number}=ask(l,opts);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toEqual({kind:BOTH,kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,acrossAmberDays:ambers,acrossStoppedSessions:stops,missedSessionsOfTheLift:lift,missedVisits:visits});};
/* the same, for the later sections' own histories: the fourth part, the clean weight, and never a number */
const fourth=({advice,number},name)=>{expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toMatchObject({kind:BOTH,kg:60,benchmarkKg:60});expect(advice.guide.targetReps,name).toBeLessThanOrEqual(target.reps[1]+2);};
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
  // Round 6. A dose with nothing in it proves nothing; nor does a block with no name, no real set count, or no minutes
  for(const blocks of [[],[{sets:1,reps:[5,8]}],[{id:'',sets:1}],[{id:'x',sets:0}],[{id:'x',sets:1.5}],[{id:'x'}],[{id:'x',minutes:0}],[{id:'x',intervals:{count:0,workSeconds:30,restSeconds:30}}]])expect(sessionMetInFull({status:'completed',dose:{blocks},sets:{},blocks:{x:{completed:true,seconds:600,metPrescription:true}}}),JSON.stringify(blocks)).toBe(false);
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
  // (1 January 2027, 22:10) an amber day and a missed session of the lift: still not the strict return; now the limit's fourth part
  limitedBoth(history({[otherDose[0].date]:{skip:true}}),'a missed session of the other prescription as well',{ambers:1,lift:1});
  // (1 January 2027) a second amber day on the lift, also done in full: still not the strict return, now the clean weight as a limit
  limited(history({[otherDose[0].date]:{readiness:'Y'}}),'a second amber day',2);
  // (1 January 2027, 14:51) the lift's other session cut short for time AFTER the lift was finished: still not the
  // strict return; the clean weight is now shown as a limit. Cut short BEFORE the lift was finished: nothing.
  limitedStop(history({[otherDose[0].date]:{stop:{at:otherDose[0].blocks[otherDose[0].blocks.length-1].id,why:'time'}}}),'another day cut short after the lift',1,1);
  silent(history({[otherDose[0].date]:{stop:{at:ID,why:'time'}}}),'another day cut short before the lift');
  // (1 January 2027, 22:10) never the strict return; now the limit's fourth part
  limitedBoth(history({[b.date]:{skip:true},[otherDose[0].date]:{readiness:'Y'}}),'the amber day was the other prescription and this one was missed',{ambers:1,lift:1});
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

describe('1 January 2027: a top weight after eased days (the limit)',()=>{
 /* two amber days on the lift since the clean session: the lift's other prescription, then today's own. Both done in full. */
 const second=otherDose[0],unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID)),lastOf=s=>s.blocks[s.blocks.length-1].id;
 const two=(over={})=>history({[second.date]:{readiness:'Y'},...over});
 const liftOn=(l,date)=>Object.values(l.sessions).find(r=>r.date===date).dose.blocks;
 it('the setup: both amber days kept the lift and were done in full; one amber day alone is still the strict return',()=>{
  const l=two();
  for(const d of [second.date,b.date]){const rec=Object.values(l.sessions).find(r=>r.date===d);expect(rec.readiness).toBe('Y');expect(rec.dose.actualDose).toBe('reduced');expect(rec.status).toBe('completed');expect(sessionMetInFull(rec)).toBe(true);expect(rec.dose.blocks.some(x=>x.id===ID)).toBe(true);}
  expect(unrelated.length).toBeGreaterThan(1);
  expect(ask(history()).advice.guide.kind).toBe('return-repeat-amber');
 });
 it('gives the clean session\u2019s own weight as the most to lift: never more, never the amber day\u2019s weight, no more reps than were done, never a number',()=>{
  limited(two(),'two amber days',2);
  // whatever was on the bar on the amber days, lighter or heavier, the limit is the clean session's weight
  for(const kg of [30,50,90]){const g=ask(two({[second.date]:{readiness:'Y',kg:x=>x.id===ID?kg:60},[b.date]:{kg:x=>x.id===ID?kg:60}})).advice.guide;expect(g,'amber days at '+kg+' kg').toEqual({kind:LIMIT,kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,acrossAmberDays:2});}
  // the clean session reached only the bottom of the range: the limit asks for no more reps than that
  // (the lift's other prescription is kept lighter, so that it is not already ahead)
  const low=ask(history({[a.date]:{set:(blk,i,row)=>blk.id===ID?{...row,reps:blk.reps[0]}:row},...Object.fromEntries(otherDose.map((o,i)=>[o.date,{kg:x=>x.id===ID?50:60,...(i===0?{readiness:'Y'}:{})}]))})).advice.guide;
  expect(low).toMatchObject({kind:LIMIT,kg:60,benchmarkKg:60,targetReps:target.reps[0],acrossAmberDays:2});
  // a guide, never a progression number, on every weight step the athlete might have
  for(const increment of [null,1,2.5,5]){const {advice,number}=ask(two(),{increment});expect(number).toBeNull();expect(advice.suggestion).toBeNull();expect(advice.guide.kind).toBe(LIMIT);}
 });
 it('only on a green day, and only for the planned dose',()=>{
  const l=two(),blk=adaptiveDay(l,c.date).session.blocks.find(x=>x.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,ID,c.date,blk,{readiness}).guide).toBeUndefined();
  expect(adaptiveProgressionAdvice(l,ID,c.date,{...blk,sets:1},{readiness:'G'}).guide).toBeUndefined();   // an eased version of today's block
 });
 it('one other session left unlogged is rest; an eased session elsewhere that was done in full does not block it',()=>{
  for(const s of unrelated)limited(two({[s.date]:{skip:true}}),'one other session missed: '+s.day,2);
  for(const s of unrelated)limited(two({[s.date]:{readiness:'Y'}}),'another session eased and done in full: '+s.day,2);
 });
 it('two other sessions missed, or a session of the lift missed: never the limit after eased days; since 1 January 2027, 22:10, the limit\u2019s fourth part',()=>{
  for(let i=0;i<unrelated.length;i++)for(let j=i+1;j<unrelated.length;j++){const l=two({[unrelated[i].date]:{skip:true},[unrelated[j].date]:{skip:true}});expect(ask(l).advice.guide?.kind,'two other sessions missed').not.toBe(LIMIT);limitedBoth(l,'two other sessions missed',{ambers:2,lift:0,visits:2});}
  limitedBoth(history({[second.date]:{skip:true}}),'the other amber day missed instead',{ambers:1,lift:1});
  limitedBoth(two({[b.date]:{skip:true}}),'today\u2019s own prescription missed and the other one on an amber day',{ambers:1,lift:1});
 });
 it('nothing at all: an amber day on the lift that was not done in full, was cut short, or had a set of the lift short',()=>{
  const other=liftOn(two(),second.date).find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');expect(other).toBeTruthy();
  silent(two({[second.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift a rep short on an amber day');
  silent(two({[second.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===other.id?{...row,rir:blk.effort.min-1}:row}}),'another lift short of reserve on an amber day');
  silent(two({[second.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,kg:null}:row}}),'another lift with no weight logged on an amber day');
  silent(two({[second.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'this lift a rep short on an amber day');
  silent(two({[second.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===ID?{...row,rir:blk.effort.min-1}:row}}),'this lift short of reserve on an amber day');
  for(const why of ['time','fatigue'])silent(two({[second.date]:{readiness:'Y',stop:{at:lastOf(second),why}}}),'an amber day cut short: '+why);
  // (14:51 go-ahead) a GREEN session of the lift cut short for time or tiredness after the lift was finished is the
  // limit's third part: the clean weight as a limit. Cut short before the lift was finished: nothing.
  for(const why of ['time','fatigue'])limitedStop(two({[second.date]:{stop:{at:lastOf(second),why}}}),'a green session of the lift cut short after the lift: '+why,1,1);
  for(const why of ['time','fatigue'])silent(two({[second.date]:{stop:{at:ID,why}}}),'a green session of the lift cut short before the lift: '+why);
 });
 it('nothing at all: another session cut short, left open, or finished but not done in full',()=>{
  for(const s of unrelated){
   silent(two({[s.date]:{stop:{at:lastOf(s),why:'time'}}}),'another session cut short: '+s.day);
   const lift=s.blocks.find(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
   if(lift)silent(two({[s.date]:{set:(blk,i,row)=>blk.id===lift.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another session with a lift a rep short: '+s.day);
  }
  expect(unrelated.some(s=>s.blocks.some(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir'))).toBe(true);
  // a session opened and never finished
  const day=unrelated[0];let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<c.date)){if(s.date===day.date){l=beginAdaptiveSession(l,s.date,{today:s.date,readiness:'G',cleared:true});continue;}l=train(l,s.date,{readiness:s.date===b.date||s.date===second.date?'Y':'G'});}
  expect(Object.values(l.sessions).find(r=>r.date===day.date).status).toBe('started');silent(l,'another session left open');
  // the clean session itself not done in full: another lift in it a rep short
  const inA=a.blocks.find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');expect(inA).toBeTruthy();
  silent(two({[a.date]:{set:(blk,i,row)=>blk.id===inA.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift short in the clean session');
 });
 it('nothing at all: pain, illness, a red day or a return after a break anywhere in between, or a record that cannot be trusted',()=>{
  const noLift=unrelated[0];
  for(const why of ['pain','illness','other'])silent(two({[second.date]:{readiness:'Y',stop:{at:lastOf(second),why}}}),'an amber day stopped: '+why);
  silent(two({[second.date]:{readiness:'R'}}),'a red day on the lift');
  silent(two({[noLift.date]:{readiness:'R'}}),'a red day on another session');
  silent(two({[noLift.date]:{stop:{at:lastOf(noLift),why:'pain'}}}),'pain on another session');
  silent(two({[second.date]:{readiness:'Y',begin:{returningAfterBreak:true}}}),'a return after a break');
  // a record in between carrying another version of the plan, and one that is not its day's scheduled session
  const l=two(),rec=Object.values(l.sessions).find(r=>r.date===noLift.date);
  silent({...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}},'a record from another version of the plan');
  const amber=Object.values(l.sessions).find(r=>r.date===second.date);
  silent({...l,sessions:{...l.sessions,[amber.id]:{...amber,plan:{...amber.plan,version:amber.plan.version+1}}}},'the amber record from another version of the plan');
 });
 it('nothing at all when a newer clean session of the lift\u2019s other prescription is already ahead',()=>{
  const later=otherDose.filter(o=>o.date!==second.date);
  if(later.length){
   // a newer clean session of the other prescription at a heavier weight for at least today's lowest reps
   silent(two({[later[0].date]:{kg:x=>x.id===ID?70:60}}),'the other prescription already heavier');
   limited(two({[later[0].date]:{kg:x=>x.id===ID?50:60}}),'the other prescription lighter',2);
  }
  // the amber days themselves never count as ahead, whatever was on the bar
  limited(two({[second.date]:{readiness:'Y',kg:x=>x.id===ID?90:60}}),'a heavier amber day is not a clean session',2);
 });
});

describe('1 January 2027, 14:51: the limit after rest (more missed than the same-weight repeat allows)',()=>{
 const unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID)),lastOf=s=>s.blocks[s.blocks.length-1].id;
 /* today's own session of the lift missed, AND the lift's other session missed: two sessions of the lift, nothing eased */
 const o=otherDose[0],two=(over={})=>history({[b.date]:{skip:true},[o.date]:{skip:true},...over});
 /* one session of the lift missed and two other visits missed: over the cap on missed visits */
 const overCap=(over={})=>history({[b.date]:{skip:true},[unrelated[0].date]:{skip:true},[unrelated[1].date]:{skip:true},...over});
 const laterOther=otherDose.filter(x=>x.date!==o.date);
 it('the setup: without the extra miss it is the plain same-weight repeat, as before',()=>{
  expect(unrelated.length).toBeGreaterThanOrEqual(3);expect(REPEAT_MISSED_VISITS_CAP).toBe(2);
  expect(ask(history({[b.date]:{skip:true}})).advice.guide).toMatchObject({kind:'return-repeat',kg:60,gaps:1});
  expect(ask(history({[b.date]:{skip:true},[unrelated[0].date]:{skip:true}})).advice.guide).toMatchObject({kind:'return-repeat',kg:60});
 });
 it('gives the clean session\u2019s own weight as the most to lift: never more, no more reps than were done, never a number',()=>{
  limitedRest(two(),'two sessions of the lift missed',2,2);
  limitedRest(overCap(),'one session of the lift and two other visits missed',1,3);
  limitedRest(two({[unrelated[0].date]:{skip:true}}),'two sessions of the lift and one other visit missed',2,3);
  // the clean session reached only the bottom of the range: no more reps than that
  expect(ask(overCap({[a.date]:{set:(blk,i,row)=>blk.id===ID?{...row,reps:blk.reps[0]}:row},...Object.fromEntries(otherDose.map(x=>[x.date,{kg:q=>q.id===ID?50:60}]))})).advice.guide).toMatchObject({kind:REST,kg:60,targetReps:target.reps[0]});
  for(const increment of [null,1,2.5,5]){const {advice,number}=ask(overCap(),{increment});expect(number).toBeNull();expect(advice.suggestion).toBeNull();expect(advice.guide.kind).toBe(REST);}
  // an eased session elsewhere that WAS done in full does not block it, as it does not block the plain repeat
  limitedRest(overCap({[unrelated[2].date]:{readiness:'Y'}}),'and another session eased in full',1,3);
 });
 it('only on a green day, and only for the planned dose',()=>{
  const l=overCap(),blk=adaptiveDay(l,c.date).session.blocks.find(x=>x.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,ID,c.date,blk,{readiness}).guide).toBeUndefined();
  expect(adaptiveProgressionAdvice(l,ID,c.date,{...blk,sets:1},{readiness:'G'}).guide).toBeUndefined();
 });
 it('nothing at all when nothing has been logged for seven days or more: the app\u2019s own starting-back question comes first',()=>{
  const daysTo=d=>Math.round((Date.parse(c.date)-Date.parse(d))/864e5);
  // every session in the seven days before today left unlogged (today's own session of the lift is one of them)
  const week=Object.fromEntries(all.filter(s=>s.date>a.date&&s.date<c.date&&daysTo(s.date)<=7).map(s=>[s.date,{skip:true}]));
  expect(Object.keys(week)).toContain(b.date);expect(Object.keys(week).length).toBeGreaterThan(REPEAT_MISSED_VISITS_CAP);
  silent(history(week),'nothing logged for seven days');
  // the same misses with one session trained six days before today: the limit
  const six=all.find(s=>s.date>a.date&&s.date<c.date&&daysTo(s.date)<=6&&!s.blocks.some(x=>x.id===ID));expect(six).toBeTruthy();
  const {[six.date]:trained,...rest}=week;void trained;
  expect(ask(history(rest)).advice.guide?.kind).toBe(Object.keys(rest).filter(d=>all.find(s=>s.date===d).phase!=='recovery').length>REPEAT_MISSED_VISITS_CAP?REST:'return-repeat');
 });
 it('nothing at all: another session cut short, left open, or finished but not done in full',()=>{
  const u=unrelated[2],lift=u.blocks.find(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
  silent(overCap({[u.date]:{stop:{at:lastOf(u),why:'time'}}}),'another session cut short');
  if(lift)silent(overCap({[u.date]:{set:(blk,i,row)=>blk.id===lift.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another session with a lift a rep short');
  let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<c.date)){if([b.date,unrelated[0].date,unrelated[1].date].includes(s.date))continue;if(s.date===u.date){l=beginAdaptiveSession(l,s.date,{today:s.date,readiness:'G',cleared:true});continue;}l=train(l,s.date);}
  silent(l,'another session left open');
  const inA=a.blocks.find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
  silent(overCap({[a.date]:{set:(blk,i,row)=>blk.id===inA.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift short in the clean session');
 });
 it('nothing at all: pain, illness, a red day or a return after a break in between, an eased day on the lift, or a record that cannot be trusted',()=>{
  const u=unrelated[2];
  silent(overCap({[u.date]:{readiness:'R'}}),'a red day');
  silent(overCap({[u.date]:{stop:{at:lastOf(u),why:'pain'}}}),'a pain stop');
  silent(overCap({[u.date]:{stop:{at:lastOf(u),why:'illness'}}}),'an illness stop');
  silent(overCap({[u.date]:{begin:{returningAfterBreak:true}}}),'a return after a break');
  // an amber day on the lift as well as the misses: never the limit after rest. (1 January 2027, 22:10) It is now the limit's fourth part.
  limitedBoth(history({[o.date]:{skip:true}}),'an amber day on the lift and a missed session of the lift',{ambers:1,lift:1});
  limitedBoth(history({[unrelated[0].date]:{skip:true},[unrelated[1].date]:{skip:true}}),'an amber day on the lift and two other visits missed',{ambers:1,lift:0,visits:2});
  const l=overCap(),rec=Object.values(l.sessions).find(r=>r.date===u.date);
  silent({...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}},'a record from another version of the plan');
 });
 it('nothing at all when a newer clean session of the lift\u2019s other prescription is already ahead',()=>{
  expect(ask(overCap({[o.date]:{kg:x=>x.id===ID?70:60}})).advice.guide).toBeUndefined();
  limitedRest(overCap({[o.date]:{kg:x=>x.id===ID?50:60}}),'the other prescription lighter',1,3);
  if(laterOther.length)expect(ask(two({[laterOther[0].date]:{kg:x=>x.id===ID?70:60}})).advice.guide).toBeUndefined();
 });
});

describe('1 January 2027, 14:51: the limit after a session cut short for time or tiredness, once the lift was finished',()=>{
 const unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID)),lastOf=s=>s.blocks[s.blocks.length-1].id;
 const after=s=>s.blocks[s.blocks.findIndex(x=>x.id===ID)+1]?.id,o=otherDose[0];
 /* today's own session of the lift green, and cut short after the lift was finished; everything else clean */
 const cut=(why='time',over={})=>history({[b.date]:{readiness:'G',stop:{at:after(b),why}},...over});
 it('the setup: the lift finished in full, then the session cut short, with nothing else wrong',()=>{
  expect(after(b)).toBeTruthy();expect(after(o)).toBeTruthy();expect(unrelated.length).toBeGreaterThanOrEqual(2);
  // This lift comes round at two prescriptions, so the older rule has no number here (it needs the one prescription
  // with nothing else of the lift in between: that case is in the round 6 fixture below, where its number still comes
  // first). Before 1 January nothing was shown; now the clean weight is shown as a limit.
  for(const why of ['time','fatigue']){const {advice,number}=ask(cut(why));expect(number).toBeNull();expect(advice.context).toBe('reduced-or-incomplete');limitedStop(cut(why),why+', nothing else wrong');}
 });
 it('where that number is withheld for a missed or an eased session elsewhere: the clean weight as the most to lift',()=>{
  for(const why of ['time','fatigue']){
   for(const s of unrelated)limitedStop(cut(why,{[s.date]:{skip:true}}),why+', and one other session missed: '+s.day);
   for(const s of unrelated)limitedStop(cut(why,{[s.date]:{readiness:'Y'}}),why+', and another session eased in full: '+s.day);
  }
  // with an amber day on the lift as well, and with two such stopped sessions
  limitedStop(cut('time',{[o.date]:{readiness:'Y'}}),'and an amber day on the lift',1,1);
  limitedStop(cut('time',{[o.date]:{stop:{at:after(o),why:'fatigue'}}}),'two sessions of the lift cut short after the lift',2,0);
  // whatever was on the bar in the stopped session, if it was not ahead, the limit is the clean session's weight
  expect(ask(cut('time',{[b.date]:{readiness:'G',kg:x=>x.id===ID?40:60,stop:{at:after(b),why:'time'}},[unrelated[0].date]:{skip:true}})).advice.guide).toMatchObject({kind:STOP,kg:60,benchmarkKg:60});
  for(const increment of [null,1,2.5,5]){const {advice,number}=ask(cut('time',{[unrelated[0].date]:{skip:true}}),{increment});expect(number).toBeNull();expect(advice.suggestion).toBeNull();expect(advice.guide.kind).toBe(STOP);}
 });
 it('nothing at all where the lift was not finished before the stop, or the stop was for pain, illness or an unnamed reason',()=>{
  const miss={[unrelated[0].date]:{skip:true}};
  silent(history({[b.date]:{readiness:'G',stop:{at:ID,why:'time'}},...miss}),'stopped before the lift');
  silent(history({[b.date]:{readiness:'G',stop:{at:after(b),why:'time'},set:(blk,i,row)=>blk.id===ID&&i===blk.sets-1?{...row,reps:blk.reps[0]-1}:row},...miss}),'a set of the lift a rep short before the stop');
  silent(history({[b.date]:{readiness:'G',stop:{at:after(b),why:'time'},set:(blk,i,row)=>blk.id===ID&&i===0?{...row,kg:55}:row},...miss}),'the lift at two weights before the stop');
  for(const why of ['pain','illness','other'])silent(cut(why,miss),'stopped: '+why);
  silent(history({[b.date]:{readiness:'Y',stop:{at:lastOf(b),why:'time'}},...miss}),'an AMBER day cut short is not this');
 });
 it('nothing at all where the lift in the stopped session was already ahead of the clean session',()=>{
  const miss={[unrelated[0].date]:{skip:true}};
  expect(ask(cut('time',{[b.date]:{readiness:'G',kg:x=>x.id===ID?70:60,stop:{at:after(b),why:'time'}},...miss})).advice.guide).toBeUndefined();
  // the same weight for more reps than the clean session reached is ahead too (the other prescription kept lighter)
  const lowA={[a.date]:{set:(blk,i,row)=>blk.id===ID?{...row,reps:blk.reps[0]}:row},...Object.fromEntries(otherDose.map(x=>[x.date,{kg:q=>q.id===ID?50:60}]))};
  if(target.reps[1]>target.reps[0])expect(ask(cut('time',{...lowA,...miss})).advice.guide).toBeUndefined();
 });
 it('nothing at all: two other sessions missed, a session of the lift missed, another session cut short, left open or not done in full',()=>{
  const [u0,u1]=unrelated,lift=u1.blocks.find(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
  // (1 January 2027, 22:10) rest as well as the stopped session: never the limit after a stop; now the limit's fourth part
  limitedBoth(cut('time',{[u0.date]:{skip:true},[u1.date]:{skip:true}}),'two other sessions missed',{ambers:0,stops:1,lift:0,visits:2});
  limitedBoth(cut('time',{[o.date]:{skip:true}}),'a session of the lift missed',{ambers:0,stops:1,lift:1});
  silent(cut('time',{[u0.date]:{skip:true},[u1.date]:{stop:{at:lastOf(u1),why:'time'}}}),'another session cut short');
  if(lift)silent(cut('time',{[u0.date]:{skip:true},[u1.date]:{set:(blk,i,row)=>blk.id===lift.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another session with a lift a rep short');
  silent(cut('time',{[u0.date]:{skip:true},[u1.date]:{readiness:'R'}}),'a red day');
  const l=cut('time',{[u0.date]:{skip:true}}),rec=Object.values(l.sessions).find(r=>r.date===u1.date);
  silent({...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}},'a record from another version of the plan');
 });
 it('only on a green day, for the planned dose, and not when nothing has been logged for seven days',()=>{
  const l=cut('time',{[unrelated[0].date]:{skip:true}}),blk=adaptiveDay(l,c.date).session.blocks.find(x=>x.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,ID,c.date,blk,{readiness}).guide).toBeUndefined();
  expect(adaptiveProgressionAdvice(l,ID,c.date,{...blk,sets:1},{readiness:'G'}).guide).toBeUndefined();
  const daysTo=d=>Math.round((Date.parse(c.date)-Date.parse(d))/864e5);
  // the stopped session is the lift's other one, more than seven days back; everything in the last seven days unlogged
  const lastWeek=Object.fromEntries(all.filter(s=>s.date>a.date&&s.date<c.date&&daysTo(s.date)<=7).map(s=>[s.date,{skip:true}]));
  silent(history({...lastWeek}),'nothing logged for seven days');
 });
});

describe('the broader form is measure-only',()=>{
 it('an amber day of the lift\u2019s OTHER prescription: the app never gives the broader return (since 1 January it shows the clean weight as a limit), and the return is marked when a measuring script asks',()=>{
  // a clean and green; then the lift's other prescription on an amber day, done in full; then today's prescription comes round
  const o=otherDose.find(s=>s.date>a.date&&s.date<b.date)||otherDose[0];
  let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<b.date))l=train(l,s.date,{readiness:s.date===o.date?'Y':'G'});
  expect(o.date<b.date).toBe(true);
  {
   const blk=adaptiveDay(l,b.date).session.blocks.find(x=>x.id===ID);
   const app=adaptiveProgressionAdvice(l,ID,b.date,blk,{readiness:'G',increment:2.5}),measured=adaptiveProgressionAdvice(l,ID,b.date,blk,{readiness:'G',increment:2.5,measureAmberReturn:'any'});
   // (1 January 2027) the app never gives the broader RETURN. It now shows the clean weight as a limit.
   expect(app.suggestion).toBeNull();expect(app.guide).toEqual({kind:LIMIT,kg:60,targetReps:blk.reps[1],benchmarkDate:a.date,benchmarkKg:60,acrossAmberDays:1});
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
 it('owner\u2019s decision B: ONE other session missed in between counts as rest and the weight still comes back; two do not',()=>{
  for(const s of unrelated)expect(ask(history({[s.date]:{skip:true}})).advice.guide,'one missed: '+s.kind+' on '+s.day).toEqual({kind:'return-repeat-amber',kg:60,targetReps:expect.any(Number),benchmarkDate:a.date,benchmarkKg:60,gaps:1});
  // two other sessions missed: the weight does NOT come back as a target (decision B's count stands).
  // (1 January 2027, 22:10) It is now shown as a limit: the limit's fourth part.
  expect(unrelated.length).toBeGreaterThan(1);
  for(let i=0;i<unrelated.length;i++)for(let j=i+1;j<unrelated.length;j++){const l=history({[unrelated[i].date]:{skip:true},[unrelated[j].date]:{skip:true}}),name='two missed: '+unrelated[i].day+' and '+unrelated[j].day;expect(ask(l).advice.guide?.kind,name).not.toBe('return-repeat-amber');limitedBoth(l,name,{ambers:1,lift:0,visits:2});}
  // one missed and something else wrong on another day: nothing
  const [m,n]=unrelated;
  // (1 January 2027) one missed, and another session eased but done in full: not the strict return; the clean weight as a limit
  limited(history({[m.date]:{skip:true},[n.date]:{readiness:'Y'}}),'one missed and another session on an amber day');
  silent(history({[m.date]:{skip:true},[n.date]:{stop:{at:lastOf(n),why:'time'}}}),'one missed and another session cut short');
  // the weight is the last clean weight, never more, whatever was lifted on the amber day
  for(const kg of [40,80])expect(ask(history({[m.date]:{skip:true},[b.date]:{kg:x=>x.id===ID?kg:60}})).advice.guide.kg,'amber day at '+kg).toBe(60);
 });
 it('an unrelated session eased, cut short or left open ends the strict return; only the eased one, done in full, leaves the limit (1 January 2027)',()=>{
  for(const s of unrelated){
   limited(history({[s.date]:{readiness:'Y'}}),'amber: '+s.kind+' on '+s.day);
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
  // the app, which never asks: never the broader return. Since 1 January 2027 it shows the clean weight as a limit.
  expect(askB(hist(),{}).advice.guide).toEqual({kind:LIMIT,kg:60,targetReps:blk.reps[1],benchmarkDate:a.date,benchmarkKg:60,acrossAmberDays:1});
  for(const kg of [30,90])expect(askB(hist({[o.date]:{kg:x=>x.id===ID?kg:60}})).advice.guide.kg).toBe(60);
 });
 it('missed: a session of the lift left unlogged, or two other sessions; ONE other missed session is rest here as in the app (owner\u2019s decision B)',()=>{
  const withLift=mid.filter(s=>s.blocks.some(x=>x.id===ID)),without=mid.filter(s=>!s.blocks.some(x=>x.id===ID));
  // never the broader return. (1 January 2027, 22:10) An amber day and rest together are now the limit's fourth part.
  for(const s of withLift){const x=askB(hist({[s.date]:{skip:true}}));expect(x.advice.guide?.kind,'missed a session of the lift: '+s.kind).not.toBe('return-repeat-amber');fourth(x,'missed a session of the lift: '+s.kind);}
  for(const s of without)expect(askB(hist({[s.date]:{skip:true}})).advice.guide,'one other session missed: '+s.kind).toMatchObject({kind:'return-repeat-amber',kg:60,measureOnly:true});
  for(let i=0;i<without.length;i++)for(let j=i+1;j<without.length;j++){const x=askB(hist({[without[i].date]:{skip:true},[without[j].date]:{skip:true}}));expect(x.advice.guide?.kind,'two other sessions missed').not.toBe('return-repeat-amber');fourth(x,'two other sessions missed');}
  // and the app still never gives the broader form (owner's decision C: not yet)
  for(const s of without)expect(askB(hist({[s.date]:{skip:true}}),{}).advice.guide,'the app, one other session missed').toEqual({kind:LIMIT,kg:60,targetReps:expect.any(Number),benchmarkDate:a.date,benchmarkKg:60,acrossAmberDays:1});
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
  // a second eased day: never the return, asked for or not. (1 January 2027) Where that day was done in full and kept
  // the lift (or never had it), the clean weight is shown as a limit; where the eased dose dropped the lift, nothing.
  for(const s of mid){const l=hist({[s.date]:{readiness:'Y'}}),rec=Object.values(l.sessions).find(r=>r.date===s.date),had=s.blocks.some(x=>x.id===ID),kept=rec.dose.blocks.some(x=>x.id===ID);
   for(const opts of [{},{measureAmberReturn:'any'}]){const g=askB(l,opts).advice.guide;
    if(had&&!kept)expect(g,'a second eased day that dropped the lift').toBeUndefined();
    else expect(g,'a second amber day').toEqual({kind:LIMIT,kg:60,targetReps:expect.any(Number),benchmarkDate:a.date,benchmarkKg:60,acrossAmberDays:had?2:1});}}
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

describe('round 6: every other logged session in between must itself have been done in full',()=>{
 const unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID));
 const liftOf=s=>s.blocks.find(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir'&&!x.unloaded&&['strength','accessory'].includes(x.kind));
 const timedOf=s=>s.blocks.find(x=>!x.sets&&!x.intervals&&x.minutes>0);
 it('the positive control: everything else done in full, with true rest days, and the weight comes back',()=>{
  const l=history();
  for(const r of Object.values(l.sessions).filter(r=>r.date>a.date&&r.date<c.date&&r.date!==b.date))expect(sessionMetInFull(r),r.date).toBe(true);
  expect(ask(l).advice.guide).toMatchObject({kind:'return-repeat-amber',kg:60});
 });
 it('an unrelated session that was logged, finished, green and at the normal dose, but underperformed',()=>{
  const withLift=unrelated.filter(liftOf),withTimed=unrelated.filter(timedOf);expect(withLift.length).toBeGreaterThan(0);expect(withTimed.length).toBeGreaterThan(0);
  for(const s of withLift){const id=liftOf(s).id;
   silent(history({[s.date]:{set:(blk,i,row)=>blk.id===id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'a set a rep short on '+s.day);
   silent(history({[s.date]:{set:(blk,i,row)=>blk.id===id?{...row,rir:blk.effort.min-1}:row}}),'short of reserve on '+s.day);
   silent(history({[s.date]:{set:(blk,i,row)=>blk.id===id?{...row,rir:null}:row}}),'no effort logged on '+s.day);
   silent(history({[s.date]:{set:(blk,i,row)=>blk.id===id&&i===0?{...row,kg:null}:row}}),'no weight logged on '+s.day);
  }
  for(const s of withTimed){const id=timedOf(s).id;
   silent(history({[s.date]:{timed:(blk,row)=>blk.id===id?{...row,seconds:Math.round(blk.minutes*60)-1}:row}}),'timed work a second short on '+s.day);
   silent(history({[s.date]:{timed:(blk,row)=>blk.id===id?{...row,seconds:60}:row}}),'timed work logged as a minute on '+s.day);
  }
  // the session of the lift's other prescription, with ANOTHER lift in it short
  const o=otherDose[0],other=o.blocks.find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');expect(other).toBeTruthy();
  silent(history({[o.date]:{set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift short in the other-prescription session');
 });
 it('the clean session itself: another lift in it short, a weight missing, or timed work cut short',()=>{
  const other=a.blocks.find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir'&&!x.unloaded);expect(other).toBeTruthy();
  silent(history({[a.date]:{set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift a rep short in the clean session');
  silent(history({[a.date]:{set:(blk,i,row)=>blk.id===other.id?{...row,rir:blk.effort.min-1}:row}}),'another lift short of reserve in the clean session');
  silent(history({[a.date]:{set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,kg:null}:row}}),'another lift with no weight in the clean session');
 });
 it('a record that is not that day\u2019s scheduled session, or sits on a day with nothing scheduled',()=>{
  const l=history(),day=unrelated[0],rec=Object.values(l.sessions).find(r=>r.date===day.date);
  // the same work logged under another session's name
  const {[rec.id]:gone,...rest}=l.sessions;void gone;
  silent({...l,sessions:{...rest,'some-other-session':{...rec,id:'some-other-session'}}},'a record under another session id');
  // an extra record on a rest day
  const scheduled=new Set(all.map(s=>s.date)),logged=new Set(Object.values(l.sessions).map(r=>r.date));let restDay=null;
  for(let t=Date.parse(a.date)+864e5;t<Date.parse(c.date);t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(!scheduled.has(d)&&!logged.has(d)){restDay=d;break;}}
  expect(restDay).toBeTruthy();
  silent({...l,sessions:{...l.sessions,extra:{...rec,id:'extra',date:restDay}}},'an extra record on a rest day');
 });
});

describe('round 6: the plain repeat after rest is not handed back stale',()=>{
 /* a clean; the lift's other prescription clean; today's prescription MISSED once; today */
 const missed=(over={})=>history({[b.date]:{skip:true},...over});
 it('one missed session and nothing else: the last clean weight again, never more',()=>{
  const {advice,number}=ask(missed());expect(number).toBeNull();
  expect(advice.guide).toEqual({kind:'return-repeat',kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,gaps:1});
  // only on a green day
  const l=missed(),blk=adaptiveDay(l,c.date).session.blocks.find(x=>x.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,ID,c.date,blk,{readiness}).guide).toBeUndefined();
 });
 it('the cap: one other missed visit can be rest; with two other visits missed the weight is not handed back as a target (since 1 January, 14:51, it is shown as a limit)',()=>{
  const unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID));expect(unrelated.length).toBeGreaterThanOrEqual(2);
  expect(ask(missed({[unrelated[0].date]:{skip:true}})).advice.guide).toMatchObject({kind:'return-repeat',kg:60});
  // (14:51 go-ahead) over the cap the weight is still NOT handed back as a target. It is shown as the most to lift.
  const over=ask(missed({[unrelated[0].date]:{skip:true},[unrelated[1].date]:{skip:true}}));
  expect(over.number).toBeNull();expect(over.advice.suggestion).toBeNull();expect(over.advice.context).toBe('missing-log');
  expect(over.advice.guide).toEqual({kind:REST,kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,missedSessionsOfTheLift:1,missedVisits:3});
 });
 it('the latest successful session of today\u2019s prescription is the one repeated, not an older one',()=>{
  // three sessions of the prescription before today: the first at 50, the second at 60, the third missed
  // (the last phase of the plan has the prescription four weeks running)
  const [p0,p1,p2,p3]=all.filter(s=>s.phase==='consolidate'&&s.kind===a.kind&&s.blocks.some(x=>x.id===ID));expect(p3).toBeTruthy();
  expect((Date.parse(p3.date)-Date.parse(p1.date))/864e5).toBeLessThanOrEqual(14);
  let l=base;for(const s of all.filter(s=>s.date>=p0.date&&s.date<p3.date)){if(s.date===p2.date)continue;l=train(l,s.date,{kg:x=>x.id===ID&&s.date===p0.date?50:60});}
  const blk=adaptiveDay(l,p3.date).session.blocks.find(x=>x.id===ID),g=adaptiveProgressionAdvice(l,ID,p3.date,blk,{readiness:'G',increment:2.5}).guide;
  expect(g).toMatchObject({kind:'return-repeat',kg:60,benchmarkDate:p1.date,benchmarkKg:60});   // built on the latest clean session, never on the 50 before it
 });
 it('not when a newer clean session of the other prescription is already ahead',()=>{
  const o=otherDose[0];
  silent(missed({[o.date]:{kg:x=>x.id===ID?70:60,set:(blk,i,row)=>blk.id===ID?{...row,reps:Math.max(blk.reps[0],Math.min(blk.reps[1],target.reps[0]))}:row}}),'heavier, for today\u2019s lowest reps or more');
  silent(missed({[a.date]:{set:(blk,i,row)=>blk.id===ID?{...row,reps:blk.reps[0]}:row}}),'the same weight for more reps than the clean session reached');
  // lighter is not ahead: the repeat stands
  expect(ask(missed(Object.fromEntries(otherDose.map(o=>[o.date,{kg:x=>x.id===ID?50:60}])))).advice.guide).toMatchObject({kind:'return-repeat',kg:60});
 });
});

describe('round 6: what blocks the plain repeat after a missed session, and what does not',()=>{
 const unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID)),u=unrelated[0],last=u.blocks[u.blocks.length-1].id,lift=u.blocks.find(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
 const after=m=>ask(history({[b.date]:{skip:true},[u.date]:m}));
 it('blocked by another session that was NOT finished: cut short for time or tiredness',()=>{
  for(const why of ['time','fatigue']){const x=after({stop:{at:last,why}});expect(x.number,why).toBeNull();expect(x.advice.suggestion,why).toBeNull();expect(x.advice.guide,why).toBeUndefined();expect(x.advice.context).toBe('missing-log');}
 });
 it('blocked by a record that is not the scheduled session of its day (see also the prescribed-dose tests below)',()=>{
  const l=history({[b.date]:{skip:true}}),rec=Object.values(l.sessions).find(r=>r.date===u.date),{[rec.id]:gone,...rest}=l.sessions;void gone;
  expect(ask({...l,sessions:{...rest,elsewhere:{...rec,id:'elsewhere'}}}).advice.guide).toBeUndefined();
  expect(ask({...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}}).advice.guide).toBeUndefined();
 });
 it('NOT blocked by another session that was an amber day DONE IN FULL: the same weight, never more',()=>{
  const x=after({readiness:'Y'});expect(x.number).toBeNull();expect(x.advice.suggestion).toBeNull();
  expect(x.advice.guide).toEqual({kind:'return-repeat',kg:60,targetReps:target.reps[1],benchmarkDate:a.date,benchmarkKg:60,gaps:1});
  // and never on a day that is not green
  const l=history({[b.date]:{skip:true},[u.date]:{readiness:'Y'}}),blk=adaptiveDay(l,c.date).session.blocks.find(q=>q.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,ID,c.date,blk,{readiness}).guide).toBeUndefined();
 });
 it('blocked by another session that was finished but NOT done in full, at the normal dose or eased: a set short, reserve short, no effort, no weight, timed work short',()=>{
  expect(lift).toBeTruthy();const timed=u.blocks.find(x=>!x.sets&&!x.intervals&&x.minutes>0);
  const short={'a set a rep short':{set:(blk,i,row)=>blk.id===lift.id&&i===blk.sets-1?{...row,reps:blk.reps[0]-1}:row},'short of reserve':{set:(blk,i,row)=>blk.id===lift.id?{...row,rir:blk.effort.min-1}:row},'no effort logged':{set:(blk,i,row)=>blk.id===lift.id?{...row,rir:null}:row},'no weight logged':{set:(blk,i,row)=>blk.id===lift.id&&i===0?{...row,kg:null}:row},...(timed?{'timed work a second short':{timed:(blk,row)=>blk.id===timed.id?{...row,seconds:Math.round(blk.minutes*60)-1}:row}}:{})};
  for(const [name,m] of Object.entries(short)){
   const x=after(m);expect(x.number,name).toBeNull();expect(x.advice.suggestion,name).toBeNull();expect(x.advice.guide,name).toBeUndefined();expect(x.advice.context,name).toBe('missing-log');
  }
  // an amber day on another session, finished, but with one set a rep short
  const amberLift=Object.values(history({[u.date]:{readiness:'Y'}}).sessions).find(r=>r.date===u.date).dose.blocks.find(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');expect(amberLift).toBeTruthy();
  const y=after({readiness:'Y',set:(blk,i,row)=>blk.id===amberLift.id&&i===0?{...row,reps:blk.reps[0]-1}:row});expect(y.number).toBeNull();expect(y.advice.guide).toBeUndefined();
 });
 it('for comparison (the measured proposal, not built): with the session NOT missed, the same histories earn an INCREASE from the ordinary rule',()=>{
  // asked on day b, after a clean and with the other session eased or a set short in between
  expect(u.date<b.date).toBe(true);
  for(const m of [{},{readiness:'Y'},{set:(blk,i,row)=>blk.id===lift.id&&i===blk.sets-1?{...row,reps:blk.reps[0]-1}:row}]){
   let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<b.date))l=train(l,s.date,s.date===u.date?m:{});
   const blk=adaptiveDay(l,b.date).session.blocks.find(x=>x.id===ID),n=adaptiveProgression(l,ID,b.date,blk,{readiness:'G',increment:2.5});
   expect(n).toMatchObject({kind:'increase',kg:62.5});
  }
 });
});

describe('round 6: the recovery-week ceiling needs a history that supports it',()=>{
 const rec=all.filter(s=>s.phase==='recovery'&&s.blocks.some(x=>x.id===ID)),r1=rec[0],r2=rec.find(s=>s.date>r1.date);
 const before=all.filter(s=>s.phase!=='recovery'&&s.date<r1.date&&s.blocks.some(x=>x.id===ID)),x2=before[before.length-1],x1=before[before.length-2];
 const upTo=(date,over={})=>{let l=base;for(const s of all.filter(s=>s.date>=x1.date&&s.date<date)){const o=over[s.date]??{};if(o.skip)continue;l=train(l,s.date,o);}return l;};
 const askR=(l,date)=>{const blk=adaptiveDay(l,date).session.blocks.find(x=>x.id===ID);return {guide:adaptiveProgressionAdvice(l,ID,date,blk,{readiness:'G',increment:2.5}).guide,number:adaptiveProgression(l,ID,date,blk,{readiness:'G',increment:2.5}),blk};};
 it('the setup, and the ceiling as it was: at least a tenth under the last clean weight',()=>{
  expect(r1&&x1&&x2).toBeTruthy();
  const {guide,number}=askR(upTo(r1.date),r1.date);expect(number).toBeNull();
  expect(guide).toMatchObject({kind:'recovery-load',benchmarkKg:60});expect(guide.kg).toBeLessThanOrEqual(54);expect(guide.kg).toBeGreaterThan(0);
 });
 it('owner\u2019s decision A: across an amber day on the lift the ceiling is kept, capped at the lighter of a tenth under the clean weight and the amber day\u2019s weight',()=>{
  const clean=askR(upTo(r1.date,{[x2.date]:{skip:true}}),r1.date).guide;   // the ceiling built on x1 alone
  // the amber day at the same weight as the clean session: the ceiling is the tenth under, as it would be without it
  const same=askR(upTo(r1.date,{[x2.date]:{readiness:'Y'}}),r1.date);
  expect(same.number).toBeNull();expect(same.guide).toEqual({kind:'recovery-load',kg:54,targetReps:clean.targetReps,benchmarkDate:x1.date,benchmarkKg:60,acrossAmberDays:1});
  // the amber day lighter than that: the ceiling is what was lifted on the amber day
  for(const kg of [50,40,20])expect(askR(upTo(r1.date,{[x2.date]:{readiness:'Y',kg:x=>x.id===ID?kg:60}}),r1.date).guide,'amber day at '+kg).toMatchObject({kind:'recovery-load',kg,benchmarkDate:x1.date,benchmarkKg:60,acrossAmberDays:1});
  // the amber day heavier than the clean session: never above the tenth under the clean weight
  for(const kg of [55,60,70,100])expect(askR(upTo(r1.date,{[x2.date]:{readiness:'Y',kg:x=>x.id===ID?kg:60}}),r1.date).guide.kg,'amber day at '+kg).toBe(54);
  // the benchmark is the clean session, never the amber day: the weight named as "your last full session" is the clean one
  expect(same.guide.benchmarkDate).toBe(x1.date);expect(same.guide.kg).toBeLessThan(same.guide.benchmarkKg);
  // never on a day that is not green
  {const l=upTo(r1.date,{[x2.date]:{readiness:'Y'}}),blk=adaptiveDay(l,r1.date).session.blocks.find(q=>q.id===ID);
   for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,ID,r1.date,blk,{readiness}).guide,readiness).toBeUndefined();}
 });
 it('decision A, two amber days on the lift: the lowest of the two caps the ceiling; an amber day with the lift at two weights gives no ceiling',()=>{
  const x3=before[before.length-3];expect(x3).toBeTruthy();expect((Date.parse(r1.date)-Date.parse(x3.date))/864e5).toBeLessThanOrEqual(14);
  const from=(over)=>{let l=base;for(const s of all.filter(s=>s.date>=x3.date&&s.date<r1.date)){const o=over[s.date]??{};if(o.skip)continue;l=train(l,s.date,o);}return l;};
  const two=askR(from({[x1.date]:{readiness:'Y',kg:x=>x.id===ID?45:60},[x2.date]:{readiness:'Y',kg:x=>x.id===ID?50:60}}),r1.date).guide;
  expect(two).toMatchObject({kind:'recovery-load',kg:45,benchmarkDate:x3.date,benchmarkKg:60,acrossAmberDays:2});
  expect(askR(from({[x1.date]:{readiness:'Y',kg:x=>x.id===ID?50:60},[x2.date]:{readiness:'Y',kg:x=>x.id===ID?45:60}}),r1.date).guide.kg).toBe(45);
  // the lift at two different weights on the amber day: the history does not say what was lifted, so no number
  const today=adaptiveDay(upTo(r1.date),r1.date).session.blocks.find(x=>x.id===ID),noNumber={kind:'calibrate',reps:[...today.reps],reserve:[today.effort.min,today.effort.max]};
  const amberSets=Object.values(upTo(r1.date,{[x2.date]:{readiness:'Y'}}).sessions).find(r=>r.date===x2.date).dose.blocks.find(x=>x.id===ID)?.sets;
  if(amberSets>1)expect(askR(upTo(r1.date,{[x2.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===ID&&i===0?{...row,kg:50}:row}}),r1.date).guide).toEqual(noNumber);
  // an amber day AND a session cut short on the lift: no ceiling
  const lastBlock=x2.blocks[x2.blocks.length-1].id;
  expect(askR(from({[x1.date]:{readiness:'Y'},[x2.date]:{stop:{at:lastBlock,why:'time'}}}),r1.date).guide).toEqual(noNumber);
 });
 it('decision A does not reach a failed set, pain, illness or a red day on the amber day, or a record that cannot be trusted',()=>{
  const lastBlock=x2.blocks[x2.blocks.length-1].id,amber=(more={})=>askR(upTo(r1.date,{[x2.date]:{readiness:'Y',...more}}),r1.date).guide;
  expect(amber({set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row})).toBeUndefined();   // a set of the lift a rep short
  expect(amber({set:(blk,i,row)=>blk.id===ID?{...row,rir:blk.effort.min-1}:row})).toBeUndefined();            // short of the eased day's reserve
  expect(amber({set:(blk,i,row)=>blk.id===ID&&i===0?{...row,kg:null}:row})).toBeUndefined();                  // no weight logged
  expect(amber({stop:{at:lastBlock,why:'pain'}})).toBeUndefined();expect(amber({stop:{at:lastBlock,why:'illness'}})).toBeUndefined();
  // the amber session finished, this lift done in full, but ANOTHER lift in it a rep short or short of reserve: not a
  // valid amber record, so no ceiling. The no-number guide stands in.
  const today=adaptiveDay(upTo(r1.date),r1.date).session.blocks.find(x=>x.id===ID),noNumber={kind:'calibrate',reps:[...today.reps],reserve:[today.effort.min,today.effort.max]};
  const other=Object.values(upTo(r1.date,{[x2.date]:{readiness:'Y'}}).sessions).find(r=>r.date===x2.date).dose.blocks.find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');expect(other).toBeTruthy();
  expect(amber({set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,reps:blk.reps[0]-1}:row})).toEqual(noNumber);
  expect(amber({set:(blk,i,row)=>blk.id===other.id?{...row,rir:blk.effort.min-1}:row})).toEqual(noNumber);
  expect(amber({set:(blk,i,row)=>blk.id===other.id?{...row,rir:null}:row})).toEqual(noNumber);
  // the amber record under another plan version, or with a saved dose that is not the one the plan prescribes: nothing
  const l=upTo(r1.date,{[x2.date]:{readiness:'Y'}}),recd=Object.values(l.sessions).find(r=>r.date===x2.date);
  expect(askR({...l,sessions:{...l.sessions,[recd.id]:{...recd,plan:{...recd.plan,version:recd.plan.version+1}}}},r1.date).guide).toBeUndefined();
  expect(askR({...l,sessions:{...l.sessions,[recd.id]:{...recd,dose:{...recd.dose,blocks:recd.dose.blocks.slice(0,-1)}}}},r1.date).guide).toBeUndefined();
 });
 it('decision A does not also bridge a missed session of the same lift: an amber day AND a missed session of the lift give no ceiling; a missed session alone still does (review of 865e6a8)',()=>{
  const x3=before[before.length-3];expect(x3).toBeTruthy();expect((Date.parse(r1.date)-Date.parse(x3.date))/864e5).toBeLessThanOrEqual(14);
  const from=(over)=>{let l=base;for(const s of all.filter(s=>s.date>=x3.date&&s.date<r1.date)){const o=over[s.date]??{};if(o.skip)continue;l=train(l,s.date,o);}return l;};
  const today=adaptiveDay(upTo(r1.date),r1.date).session.blocks.find(x=>x.id===ID),noNumber={kind:'calibrate',reps:[...today.reps],reserve:[today.effort.min,today.effort.max]};
  // clean at 60, the next session of the lift missed, then a fully completed amber day, then the recovery week: no ceiling
  expect(askR(from({[x1.date]:{skip:true},[x2.date]:{readiness:'Y'}}),r1.date).guide).toEqual(noNumber);
  // the other way round (amber day, then the lift's session missed): no ceiling either
  expect(askR(from({[x1.date]:{readiness:'Y'},[x2.date]:{skip:true}}),r1.date).guide).toEqual(noNumber);
  // unchanged from before decision A: missed sessions of the lift with NO amber day are rest, and the ceiling stands
  expect(askR(from({[x2.date]:{skip:true}}),r1.date).guide).toMatchObject({kind:'recovery-load',kg:54,benchmarkDate:x1.date,benchmarkKg:60});
  expect(askR(from({[x1.date]:{skip:true},[x2.date]:{skip:true}}),r1.date).guide).toMatchObject({kind:'recovery-load',kg:54,benchmarkDate:x3.date,benchmarkKg:60});
  expect(askR(from({[x2.date]:{skip:true}}),r1.date).guide.acrossAmberDays).toBeUndefined();
  // and the amber day alone, with a session ELSEWHERE missed, keeps its capped ceiling (the recovery ceiling never read other sessions' misses)
  const elsewhere=all.find(s=>s.date>x2.date&&s.date<r1.date&&!s.blocks.some(x=>x.id===ID))||all.find(s=>s.date>x1.date&&s.date<x2.date&&!s.blocks.some(x=>x.id===ID));
  if(elsewhere)expect(askR(from({[x2.date]:{readiness:'Y'},[elsewhere.date]:{skip:true}}),r1.date).guide).toMatchObject({kind:'recovery-load',kg:54,acrossAmberDays:1});
 });
 it('still no ceiling across a session of the lift that was cut short since the last clean session',()=>{
  const lastBlock=x2.blocks[x2.blocks.length-1].id;
  // no number, and not silence either: the no-number guide (start light, small steps, stop at the reserve prescribed)
  const today=adaptiveDay(upTo(r1.date),r1.date).session.blocks.find(x=>x.id===ID),noNumber={kind:'calibrate',reps:[...today.reps],reserve:[today.effort.min,today.effort.max]};
  for(const eased of [{stop:{at:lastBlock,why:'time'}},{stop:{at:lastBlock,why:'fatigue'}}]){
   const {guide,number}=askR(upTo(r1.date,{[x2.date]:eased}),r1.date);
   expect(number).toBeNull();expect(guide).toEqual(noNumber);expect(guide.kg).toBeUndefined();
  }
  // pain, illness, a red day, a failed set: nothing, as before
  expect(askR(upTo(r1.date,{[x2.date]:{stop:{at:lastBlock,why:'pain'}}}),r1.date).guide).toBeUndefined();
  expect(askR(upTo(r1.date,{[x2.date]:{readiness:'R'}}),r1.date).guide).toBeUndefined();
  expect(askR(upTo(r1.date,{[x2.date]:{set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row}}),r1.date).guide).toBeUndefined();
  // a missed session is rest: the ceiling stands, built on the clean session before it
  expect(askR(upTo(r1.date,{[x2.date]:{skip:true}}),r1.date).guide).toMatchObject({kind:'recovery-load',benchmarkDate:x1.date});
 });
 it('(1 January 2027) the no-number guide is not lost: a valid amber day nearer than a clean session whose reps do not reach the recovery range',()=>{
  const x3=before[before.length-3],x4=before[before.length-4],today=adaptiveDay(upTo(r1.date),r1.date).session.blocks.find(x=>x.id===ID);
  expect(x4).toBeTruthy();expect((Date.parse(r1.date)-Date.parse(x4.date))/864e5).toBeLessThanOrEqual(14);
  const low=x1.blocks.find(x=>x.id===ID).reps[0];expect(low).toBeLessThan(today.reps[0]);
  const fewReps={set:(blk,i,row)=>blk.id===ID?{...row,reps:low}:row},noNumber={kind:'calibrate',reps:[...today.reps],reserve:[today.effort.min,today.effort.max]};
  // only x1 (clean, too few reps for the recovery range) and x2 (an amber day done in full) are on record: before
  // decision A this was the no-number guide; at e70a080 it fell through to nothing; it is the no-number guide again
  const amberThenNothingOlder=askR(upTo(r1.date,{[x1.date]:fewReps,[x2.date]:{readiness:'Y'}}),r1.date);
  expect(amberThenNothingOlder.number).toBeNull();expect(amberThenNothingOlder.guide).toEqual(noNumber);
  // the same with no amber day at all (x2 missed): nothing, as it has always been
  expect(askR(upTo(r1.date,{[x1.date]:fewReps,[x2.date]:{skip:true}}),r1.date).guide).toBeUndefined();
  // and where an older clean session does reach the range, the capped ceiling of decision A is given, built on that session
  const from4=over=>{let l=base;for(const q of all.filter(q=>q.date>=x4.date&&q.date<r1.date)){const o=over[q.date]??{};if(o.skip)continue;l=train(l,q.date,o);}return l;};
  const older=askR(from4({[x1.date]:fewReps,[x2.date]:{readiness:'Y'}}),r1.date).guide;
  expect(older).toMatchObject({kind:'recovery-load',benchmarkDate:x3.date,benchmarkKg:60,acrossAmberDays:1});expect(older.kg).toBeLessThanOrEqual(54);
  // an older session cut short beyond the passed-over one: the no-number guide, as before decision A
  const after=x3.blocks[x3.blocks.findIndex(x=>x.id===ID)+1]?.id;expect(after).toBeTruthy();
  expect(askR(from4({[x1.date]:fewReps,[x2.date]:{readiness:'Y'},[x3.date]:{stop:{at:after,why:'fatigue'}}}),r1.date).guide).toEqual(noNumber);
 });
 it('a nearer clean session whose reps do not reach the recovery range is passed over; eased work beyond it still withholds the number',()=>{
  // before the recovery session: x4 clean at the top of its range, x3 cut short for tiredness after the lift,
  // x1 clean but for fewer reps than the recovery range starts at, x2 missed
  const x3=before[before.length-3],x4=before[before.length-4],today=adaptiveDay(upTo(r1.date),r1.date).session.blocks.find(x=>x.id===ID);
  expect(x4).toBeTruthy();expect((Date.parse(r1.date)-Date.parse(x4.date))/864e5).toBeLessThanOrEqual(14);
  const low=x1.blocks.find(x=>x.id===ID).reps[0];expect(low).toBeLessThan(today.reps[0]);   // x1's lowest reps are under the recovery range
  const fewReps={set:(blk,i,row)=>blk.id===ID?{...row,reps:low}:row},after=x3.blocks[x3.blocks.findIndex(x=>x.id===ID)+1]?.id;expect(after).toBeTruthy();
  const from4=over=>{let l=base;for(const q of all.filter(q=>q.date>=x4.date&&q.date<r1.date)){const o=over[q.date]??{};if(o.skip)continue;l=train(l,q.date,o);}return l;};
  const eased=askR(from4({[x2.date]:{skip:true},[x1.date]:fewReps,[x3.date]:{stop:{at:after,why:'fatigue'}}}),r1.date);
  expect(eased.number).toBeNull();expect(eased.guide).toEqual({kind:'calibrate',reps:[...today.reps],reserve:[today.effort.min,today.effort.max]});
  // the same history with x3 done clean: a ceiling, built on x3 (x1 is passed over), at least a tenth under it and not above x1's weight
  const clean=askR(from4({[x2.date]:{skip:true},[x1.date]:fewReps}),r1.date);
  expect(clean.guide).toMatchObject({kind:'recovery-load',benchmarkDate:x3.date,benchmarkKg:60});expect(clean.guide.kg).toBeLessThanOrEqual(54);
 });
 it('never above a more recent clean exposure of the lift that was lower',()=>{
  expect(r2).toBeTruthy();   // the lift comes round twice in the recovery week
  const first=askR(upTo(r1.date),r1.date).guide.kg;
  // the athlete did the first recovery session well under the ceiling
  const light=Math.min(first-10,40),l=upTo(r2.date,{[r1.date]:{kg:x=>x.id===ID?light:60}}),g=askR(l,r2.date).guide;
  if(g){expect(g.kind).toBe('recovery-load');expect(g.kg).toBeLessThanOrEqual(light);}
  // and at the ceiling: the second ceiling is no higher than the first
  const g2=askR(upTo(r2.date,{[r1.date]:{kg:x=>x.id===ID?first:60}}),r2.date).guide;
  if(g2)expect(g2.kg).toBeLessThanOrEqual(first);
  expect(g||g2).toBeTruthy();
 });
});

describe('round 6: the older rule after an amber day or a session cut short reads every day too',()=>{
 const raw3={...raw,id:'older6',days:['mon','wed','sat'],priority:'balanced',experience:'some'},base3=appendAdaptivePlan(emptyAdaptiveLedger(),raw3,{today:start,confirmed:true});
 const all3=base3.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase}))),mine3=all3.filter(s=>s.phase!=='recovery'&&s.blocks.some(x=>x.id===ID));
 const [a3,b3,c3]=mine3.filter(s=>sig(s.blocks.find(x=>x.id===ID))===sig(mine3[0].blocks.find(x=>x.id===ID)));
 const others=all3.filter(s=>s.date>a3.date&&s.date<c3.date&&s.date!==b3.date);
 const hist3=(over={},interruption={readiness:'Y'})=>{let l=base3;for(const s of all3.filter(s=>s.date>=a3.date&&s.date<c3.date)){const o=over[s.date]??(s.date===b3.date?interruption:{});if(o.skip)continue;l=train(l,s.date,o);}return l;};
 const ask3=l=>{const blk=adaptiveDay(l,c3.date).session.blocks.find(x=>x.id===ID);return {advice:adaptiveProgressionAdvice(l,ID,c3.date,blk,{readiness:'G',increment:2.5}),number:adaptiveProgression(l,ID,c3.date,blk,{readiness:'G',increment:2.5})};};
 const none3=(l,name)=>{const {advice,number}=ask3(l);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toBeUndefined();};
 // (1 January 2027) the older rule's NUMBER is still withheld; after an amber day done in full the clean weight is shown as a limit
 // (14:51 go-ahead) after a session cut short for time or tiredness once the lift was finished: the clean weight as a limit
 const stopLimited3=(l,name)=>{const {advice,number}=ask3(l);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toEqual({kind:STOP,kg:60,targetReps:expect.any(Number),benchmarkDate:a3.date,benchmarkKg:60,acrossStoppedSessions:1,acrossAmberDays:0});};
 const limited3=(l,name)=>{const {advice,number}=ask3(l);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide,name).toEqual({kind:LIMIT,kg:60,targetReps:expect.any(Number),benchmarkDate:a3.date,benchmarkKg:60,acrossAmberDays:1});};
 const lastOf=s=>s.blocks[s.blocks.length-1].id,liftOf=s=>s.blocks.find(x=>x.id!==ID&&x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
 // cut short for time AFTER this lift's sets were all done: stop at the block that follows the lift
 const afterLift=b3.blocks[b3.blocks.findIndex(x=>x.id===ID)+1]?.id;
 it('the setup: other sessions sit in between, and with everything else clean the weight still comes back',()=>{
  expect(others.length).toBeGreaterThan(1);expect(afterLift).toBeTruthy();
  expect(ask3(hist3()).number).toMatchObject({kind:'repeat-interruption',kg:60});
  expect(ask3(hist3({},{stop:{at:afterLift,why:'time'}})).number).toMatchObject({kind:'repeat-interruption',kg:60});
  expect(ask3(hist3({},{stop:{at:afterLift,why:'fatigue'}})).number).toMatchObject({kind:'repeat-interruption',kg:60});
 });
 for(const [label,interruption] of [['an amber day',{readiness:'Y'}],['a session cut short for time',{stop:{at:'AFTER',why:'time'}}],['a session cut short, tired',{stop:{at:'AFTER',why:'fatigue'}}]]){
  const how=()=>interruption.stop?{stop:{...interruption.stop,at:afterLift}}:interruption;
  it(label+': no number when another session in between was eased, cut short, left short, or from another plan (an eased session done in full, or one missed session, leaves the limit of 1 January 2027); '+(interruption.readiness==='Y'?'one other missed session is rest (owner\u2019s decision B), two are not':'nor a number when another session was missed'),()=>{
   for(const s of others){
    // owner's decision B is for the amber day only: after a session cut short the stricter rule stands
    if(interruption.readiness==='Y')expect(ask3(hist3({[s.date]:{skip:true}},how())).number,'one other session missed ('+s.day+')').toEqual({kind:'repeat-interruption',kg:60,targetReps:expect.any(Number)});
    else stopLimited3(hist3({[s.date]:{skip:true}},how()),'another session missed ('+s.day+')');   // no number; (14:51) the limit
    (interruption.readiness==='Y'?limited3:stopLimited3)(hist3({[s.date]:{readiness:'Y'}},how()),'another session on an amber day ('+s.day+')');
    none3(hist3({[s.date]:{stop:{at:lastOf(s),why:'time'}}},how()),'another session cut short ('+s.day+')');
    const lift=liftOf(s);
    if(lift){none3(hist3({[s.date]:{set:(blk,i,row)=>blk.id===lift.id&&i===0?{...row,reps:blk.reps[0]-1}:row}},how()),'another lift logged a rep short ('+s.day+')');
     none3(hist3({[s.date]:{set:(blk,i,row)=>blk.id===lift.id?{...row,rir:blk.effort.min-1}:row}},how()),'another lift short of reserve ('+s.day+')');}
   }
   expect(others.some(liftOf)).toBe(true);
   // two other sessions missed: no NUMBER, after an amber day as after anything else. (1 January 2027, 22:10) The
   // clean weight is now shown as a limit: the limit's fourth part.
   // Where those two misses leave nothing at all logged in the seven days before today, nothing is shown, as for every limit.
   let shown=0,held=0;
   for(let i=0;i<others.length;i++)for(let j=i+1;j<others.length;j++){const l=hist3({[others[i].date]:{skip:true},[others[j].date]:{skip:true}},how()),x=ask3(l),name='two other sessions missed: '+others[i].day+' and '+others[j].day;
    expect(x.number,name).toBeNull();expect(x.advice.suggestion,name).toBeNull();
    const last=Object.values(l.sessions).filter(r=>r.date<c3.date&&(Object.values(r.sets||{}).some(t=>t.completed)||Object.values(r.blocks||{}).some(t=>t.completed||Object.values(t.intervals||{}).some(v=>v.completed)))).map(r=>r.date).sort().pop(),days=(Date.parse(c3.date+'T12:00:00Z')-Date.parse(last+'T12:00:00Z'))/86400000;
    if(days>=7){held++;expect(x.advice.guide,name).toBeUndefined();}else{shown++;expect(x.advice.guide,name).toMatchObject({kind:BOTH,kg:60,benchmarkKg:60});}}
   expect(shown).toBeGreaterThan(0);expect(held).toBeGreaterThan(0);
   // one missed and something else wrong on another day: nothing
   if(others.length>1){(interruption.readiness==='Y'?limited3:stopLimited3)(hist3({[others[0].date]:{skip:true},[others[1].date]:{readiness:'Y'}},how()),'one missed and another session on an amber day');
    none3(hist3({[others[0].date]:{skip:true},[others[1].date]:{stop:{at:lastOf(others[1]),why:'time'}}},how()),'one missed and another session cut short');}
   // another lift short in the BENCHMARK session
   const inA=liftOf(a3);expect(inA).toBeTruthy();
   none3(hist3({[a3.date]:{set:(blk,i,row)=>blk.id===inA.id&&i===0?{...row,reps:blk.reps[0]-1}:row}},how()),'another lift short in the benchmark session');
   // a record in between from another version of the plan, and one under another session id
   const l=hist3({},how()),rec=Object.values(l.sessions).find(r=>r.date===others[0].date);
   none3({...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}},'a record from another version');
   const {[rec.id]:gone,...rest}=l.sessions;void gone;
   none3({...l,sessions:{...rest,elsewhere:{...rec,id:'elsewhere'}}},'a record under another session id');
  });
 }
 it('an older benchmark is superseded: the weight handed back is the latest clean session\u2019s, never an earlier one',()=>{
  // two clean sessions before the amber day: 50 first, then 60
  const [p0,p1,p2,p3]=all3.filter(s=>s.phase==='consolidate'&&s.blocks.some(x=>x.id===ID));expect(p3).toBeTruthy();
  let l=base3;for(const s of all3.filter(s=>s.date>=p0.date&&s.date<p3.date))l=train(l,s.date,{kg:x=>x.id===ID&&s.date===p0.date?50:60,readiness:s.date===p2.date?'Y':'G'});
  const blk=adaptiveDay(l,p3.date).session.blocks.find(x=>x.id===ID),n=adaptiveProgression(l,ID,p3.date,blk,{readiness:'G',increment:2.5});
  expect(n).toMatchObject({kind:'repeat-interruption',kg:60});
  expect(adaptiveProgressionAdvice(l,ID,p3.date,blk,{readiness:'G',increment:2.5}).benchmarkDate).toBe(p1.date);
 });
 it('a single MISSED exposure is still a plain repeat of the last weight, never more, on a green day',()=>{
  const l=hist3({[b3.date]:{skip:true}}),n=ask3(l).number;expect(n).toMatchObject({kind:'repeat-interruption',kg:60});
  const blk=adaptiveDay(l,c3.date).session.blocks.find(x=>x.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgression(l,ID,c3.date,blk,{readiness,increment:2.5})).toBeNull();
  // with one other session missed as well it still stands (that may be rest)
  expect(REPEAT_MISSED_VISITS_CAP).toBe(2);
  expect(ask3(hist3({[b3.date]:{skip:true},[others[0].date]:{skip:true}})).number).toMatchObject({kind:'repeat-interruption',kg:60});
 });
 it('the cap on missed visits: with more sessions missed than the cap, no weight is handed back as a target by the older rule or by the guide (since 1 January, 14:51, it is shown as a limit)',()=>{
  expect(others.length).toBeGreaterThanOrEqual(2);
  const {number,advice}=ask3(hist3({[b3.date]:{skip:true},[others[0].date]:{skip:true},[others[1].date]:{skip:true}}));
  expect(number).toBeNull();expect(advice.suggestion).toBeNull();
  expect(advice.context).toBe('missing-log');   // no number, and the same weight is not handed back as a target
  // (14:51 go-ahead) it is shown as the most to lift: a limit
  expect(advice.guide).toEqual({kind:REST,kg:60,targetReps:expect.any(Number),benchmarkDate:a3.date,benchmarkKg:60,missedSessionsOfTheLift:1,missedVisits:3});
  // one missed session of the lift, and another session an amber day DONE IN FULL: no number from the older rule; the
  // return guide still names the same weight, never more
  const o0=others[0],lift0=liftOf(o0);expect(lift0).toBeTruthy();
  {const x=ask3(hist3({[b3.date]:{skip:true},[o0.date]:{readiness:'Y'}}));
   expect(x.number).toBeNull();expect(x.advice.suggestion).toBeNull();expect(x.advice.guide).toMatchObject({kind:'return-repeat',kg:60,benchmarkKg:60});}
  // and another session finished with a lift a rep short: no weight from either
  none3(hist3({[b3.date]:{skip:true},[o0.date]:{set:(blk,i,row)=>blk.id===lift0.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another session with a lift a rep short');
  // and another session NOT finished (cut short for time or tiredness): no weight from either; the screen shows the reason and the last record
  for(const why of ['fatigue','time'])none3(hist3({[b3.date]:{skip:true},[o0.date]:{stop:{at:lastOf(o0),why}}}),'another session cut short: '+why);
  // a red day, an illness stop or pain on ANY day in between ends both
  for(const bad of [{readiness:'R'},{stop:{at:lastOf(others[0]),why:'illness'}},{stop:{at:lastOf(others[0]),why:'pain'}}])none3(hist3({[b3.date]:{skip:true},[others[0].date]:bad}),JSON.stringify(bad));
 });
});

describe('round 6: the saved dose must be the one the plan prescribes for that day and readiness',()=>{
 const recOn=(l,date)=>Object.values(l.sessions).find(r=>r.date===date);
 const put=(l,r)=>({...l,sessions:{...l.sessions,[r.id]:r}});
 const unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID));
 // an unknown exercise with plausible rows, all ticked: the session still reads as "every block met"
 const withUnknown=r=>({...r,dose:{...r.dose,blocks:[...r.dose.blocks,{id:'made-up-lift',kind:'accessory',sets:2,reps:[8,10],effort:{method:'rir',min:2,max:3},minutes:4}]},sets:{...r.sets,'made-up-lift:0':{exerciseId:'made-up-lift',index:0,completed:true,reps:10,weight:20,rir:3},'made-up-lift:1':{exerciseId:'made-up-lift',index:1,completed:true,reps:10,weight:20,rir:3}}});
 // a prescribed block dropped, with what was logged for it
 const dropped=(r,id)=>({...r,dose:{...r.dose,blocks:r.dose.blocks.filter(x=>x.id!==id)},sets:Object.fromEntries(Object.entries(r.sets).filter(([,v])=>v.exerciseId!==id)),blocks:Object.fromEntries(Object.entries(r.blocks).filter(([k])=>k!==id))});
 it('is true of every session as the app records it: normal, amber, and cut short',()=>{
  const l=history({[unrelated[0].date]:{stop:{at:unrelated[0].blocks[unrelated[0].blocks.length-1].id,why:'time'}}});
  const all=Object.values(l.sessions);expect(all.length).toBeGreaterThan(3);
  for(const r of all)expect(savedDoseIsThePrescribedOne(l,r),r.date+' '+r.readiness).toBe(true);
  expect(all.some(r=>r.readiness==='Y'&&r.dose.actualDose==='reduced')).toBe(true);
 });
 it('is false when a block was dropped, an exercise added, a block changed, the readiness does not fit the dose, or the record is not that day\u2019s session',()=>{
  const l=history(),amber=recOn(l,b.date),clean=recOn(l,unrelated[0].date),other=amber.dose.blocks.find(x=>x.id!==ID);
  expect(savedDoseIsThePrescribedOne(put(l,dropped(amber,other.id)),dropped(amber,other.id))).toBe(false);
  expect(savedDoseIsThePrescribedOne(put(l,withUnknown(amber)),withUnknown(amber))).toBe(false);
  expect(savedDoseIsThePrescribedOne(put(l,dropped(clean,clean.dose.blocks[0].id)),dropped(clean,clean.dose.blocks[0].id))).toBe(false);
  const fewer={...clean,dose:{...clean.dose,blocks:clean.dose.blocks.map((x,i)=>i===0&&x.sets>1?{...x,sets:x.sets-1}:x)}};
  if(clean.dose.blocks[0].sets>1)expect(savedDoseIsThePrescribedOne(put(l,fewer),fewer)).toBe(false);
  expect(savedDoseIsThePrescribedOne(l,{...clean,readiness:'Y'})).toBe(false);          // a normal dose saved as an amber day
  expect(savedDoseIsThePrescribedOne(l,{...clean,id:'another-session'})).toBe(false);
  expect(savedDoseIsThePrescribedOne(l,{...clean,date:'2031-01-01'})).toBe(false);
  for(const nothing of [null,undefined,{},{id:clean.id,date:clean.date}])expect(savedDoseIsThePrescribedOne(l,nothing)).toBe(false);
 });
 it('reads the WHOLE dose, not only its blocks: another phase, kind, day, id, minutes or warm-up is not the prescribed dose; only the advisory note may differ',()=>{
  const l=history();
  for(const r of [recOn(l,b.date),recOn(l,unrelated[0].date)]){
   expect(savedDoseIsThePrescribedOne(l,r)).toBe(true);
   const changes={phase:r.dose.phase==='recovery'?'foundation':'recovery',kind:r.dose.kind+'-x',id:r.dose.id+'-x',date:'2031-01-01',plannedMinutes:(r.dose.plannedMinutes||0)+1,warmUpMinutes:(r.dose.warmUpMinutes||0)+1,coolDownMinutes:(r.dose.coolDownMinutes||0)+1,minutes:(r.dose.minutes||0)+1,stress:r.dose.stress==='easy'?'hard':'easy',actualDose:r.dose.actualDose==='normal'?'reduced':'normal'};
   for(const [field,value] of Object.entries(changes))expect(savedDoseIsThePrescribedOne(l,{...r,dose:{...r.dose,[field]:value}}),r.readiness+' '+field).toBe(false);
   expect(savedDoseIsThePrescribedOne(l,{...r,dose:{...r.dose,somethingExtra:true}}),'an extra field').toBe(false);
   expect(savedDoseIsThePrescribedOne(l,{...r,dose:{...r.dose,note:'other wording'}}),'the note').toBe(true);
  }
  // and the return itself: the amber day saved with another phase, or with other planned minutes, gives no weight back
  const amber=recOn(l,b.date);
  silent(put(l,{...amber,dose:{...amber.dose,phase:'recovery'}}),'the amber dose claims another phase');
  silent(put(l,{...amber,dose:{...amber.dose,plannedMinutes:amber.dose.plannedMinutes+5}}),'the amber dose claims other planned minutes');
  silent(put(l,{...amber,dose:{...amber.dose,kind:'full-body-z'}}),'the amber dose claims another kind of session');
 });
 it('the amber day: a dropped unrelated block, or an unknown exercise with its sets all logged, and no weight comes back',()=>{
  const l=history(),amber=recOn(l,b.date),other=amber.dose.blocks.find(x=>x.id!==ID);expect(other).toBeTruthy();
  // both still read as "every block of the saved dose met": it is the dose itself that is wrong
  expect(sessionMetInFull(dropped(amber,other.id))).toBe(true);expect(sessionMetInFull(withUnknown(amber))).toBe(true);
  silent(put(l,dropped(amber,other.id)),'the amber dose lost a prescribed block');
  silent(put(l,withUnknown(amber)),'the amber dose gained an unknown exercise with completed sets');
 });
 it('the same on another day in between, and in the clean session itself',()=>{
  const l=history(),u=recOn(l,unrelated[0].date),first=recOn(l,a.date),otherInA=first.dose.blocks.find(x=>x.id!==ID);
  silent(put(l,dropped(u,u.dose.blocks[0].id)),'another session lost a prescribed block');
  silent(put(l,withUnknown(u)),'another session gained an unknown exercise');
  silent(put(l,dropped(first,otherInA.id)),'the clean session lost a prescribed block');
  silent(put(l,withUnknown(first)),'the clean session gained an unknown exercise');
 });
 it('after a missed session too: the plain repeat and the older rule give nothing across such a record',()=>{
  const l=history({[b.date]:{skip:true}}),u=recOn(l,unrelated[0].date);expect(ask(l).advice.guide).toMatchObject({kind:'return-repeat',kg:60});
  for(const bad of [dropped(u,u.dose.blocks[0].id),withUnknown(u),{...u,plan:{...u.plan,version:u.plan.version+1}}]){const x=ask(put(l,bad));expect(x.number).toBeNull();expect(x.advice.suggestion).toBeNull();expect(x.advice.guide).toBeUndefined();}
  // under another session's name
  const {[u.id]:gone,...rest}=l.sessions;void gone;const moved=ask({...l,sessions:{...rest,'another-session':{...u,id:'another-session'}}});expect(moved.advice.guide).toBeUndefined();expect(moved.number).toBeNull();
 });
 it('the storage check refuses most of these on every save and import; an eased dose with a block dropped is the one it lets through',()=>{
  const l=history(),amber=recOn(l,b.date),u=recOn(l,unrelated[0].date),other=amber.dose.blocks.find(x=>x.id!==ID);
  expect(()=>validateAdaptiveLedger(l)).not.toThrow();
  expect(()=>validateAdaptiveLedger(put(l,withUnknown(amber)))).toThrow();                       // an exercise the plan never held
  expect(()=>validateAdaptiveLedger(put(l,withUnknown(u)))).toThrow();
  expect(()=>validateAdaptiveLedger(put(l,dropped(u,u.dose.blocks[0].id)))).toThrow();          // a NORMAL dose must equal the planned session
  expect(()=>validateAdaptiveLedger(put(l,{...u,plan:{...u.plan,version:u.plan.version+1}}))).toThrow();   // another version than the one in force that day
  {const {[u.id]:gone,...rest}=l.sessions;void gone;expect(()=>validateAdaptiveLedger({...l,sessions:{...rest,'another-session':{...u,id:'another-session'}}})).toThrow();}   // not a scheduled session
  expect(()=>validateAdaptiveLedger(put(l,{...amber,dose:{...amber.dose,blocks:[]},sets:{},blocks:{}}))).toThrow();   // an eased dose with nothing in it
  // The gap the app's own check now closes: an EASED dose only has to be "no more than the plan" to pass storage, so
  // an amber day whose dose lost a prescribed block is accepted there. The app refuses to build on it.
  expect(()=>validateAdaptiveLedger(put(l,dropped(amber,other.id)))).not.toThrow();
  expect(savedDoseIsThePrescribedOne(put(l,dropped(amber,other.id)),dropped(amber,other.id))).toBe(false);
  silent(put(l,dropped(amber,other.id)),'passes storage, refused by the app');
 });
});

/* (owner's instruction, 1 January 2027, 22:10) THE LIMIT'S FOURTH PART, ATTACKED. Valid eased or stopped work on the
   lift AND rest in between. The history: a clean and green, b an amber day done in full, the lift's other session in
   between MISSED, everything else clean. Each alone earned a limit; together they earned nothing until now. */
describe('1 January 2027, 22:10: the limit\u2019s fourth part (eased work and rest together)',()=>{
 const unrelated=between.filter(s=>!s.blocks.some(x=>x.id===ID)),lastOf=s=>s.blocks[s.blocks.length-1].id,o=otherDose[0];
 const mixed=(over={})=>history({[o.date]:{skip:true},...over});
 it('the setup: without the missed session it is the strict same-weight return; with it, the clean weight as a limit',()=>{
  expect(unrelated.length).toBeGreaterThan(1);
  expect(ask(history()).advice.guide).toMatchObject({kind:'return-repeat-amber',kg:60});
  limitedBoth(mixed(),'an amber day and a missed session of the lift',{ambers:1,lift:1});
 });
 it('it is the clean session\u2019s own weight: never more, never the amber day\u2019s weight, never a number',()=>{
  for(const amberKg of [40,50,60,70]){const {advice,number}=ask(mixed({[b.date]:{readiness:'Y',kg:x=>x.id===ID?amberKg:60}}));
   expect(number,'amber day at '+amberKg).toBeNull();expect(advice.suggestion,'amber day at '+amberKg).toBeNull();
   expect(advice.guide,'amber day at '+amberKg).toMatchObject({kind:BOTH,kg:60,benchmarkKg:60,benchmarkDate:a.date});expect(advice.guide.targetReps).toBeLessThanOrEqual(target.reps[1]);}
 });
 it('only on a green day, and only for the planned dose',()=>{
  const l=mixed(),blk=adaptiveDay(l,c.date).session.blocks.find(x=>x.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,ID,c.date,blk,{readiness}).guide).toBeUndefined();
  expect(adaptiveProgressionAdvice(l,ID,c.date,{...blk,sets:1},{readiness:'G'}).guide).toBeUndefined();
 });
 it('nothing at all: pain, illness, a red day or a return after a break anywhere in between',()=>{
  const u=unrelated[0];
  silent(mixed({[u.date]:{readiness:'R'}}),'a red day');
  silent(mixed({[u.date]:{stop:{at:lastOf(u),why:'pain'}}}),'a pain stop');
  silent(mixed({[u.date]:{stop:{at:lastOf(u),why:'illness'}}}),'an illness stop');
  silent(mixed({[u.date]:{begin:{returningAfterBreak:true}}}),'a return after a break');
 });
 it('nothing at all: another session cut short, or finished but not done in full, or a record that cannot be trusted',()=>{
  const u=unrelated[0],lift=u.blocks.find(x=>x.sets&&Array.isArray(x.reps)&&x.effort?.method==='rir');
  silent(mixed({[u.date]:{stop:{at:lastOf(u),why:'time'}}}),'another session cut short');
  if(lift){silent(mixed({[u.date]:{set:(blk,i,row)=>blk.id===lift.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift a rep short');
   silent(mixed({[u.date]:{set:(blk,i,row)=>blk.id===lift.id?{...row,rir:blk.effort.min-1}:row}}),'another lift short of reserve');}
  expect(lift).toBeTruthy();
  const l=mixed(),rec=Object.values(l.sessions).find(r=>r.date===u.date);
  silent({...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}},'a record from another version of the plan');
 });
 it('nothing at all where the eased work on the lift was not valid: a set of the lift short, another lift of the amber day short, or the amber day cut short',()=>{
  const other=anotherLift();
  silent(mixed({[b.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===ID&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'a set of the lift a rep short on the amber day');
  silent(mixed({[b.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===ID&&i===0?{...row,kg:55}:row}}),'the lift at two weights on the amber day');
  if(other)silent(mixed({[b.date]:{readiness:'Y',set:(blk,i,row)=>blk.id===other.id&&i===0?{...row,reps:blk.reps[0]-1}:row}}),'another lift of the amber day a rep short');
  silent(mixed({[b.date]:{readiness:'Y',stop:{at:ID,why:'time'}}}),'the amber day cut short before the lift');
 });
 it('nothing at all when nothing has been logged for seven days or more: the app\u2019s own starting-back question comes first',()=>{
  const later=all.filter(s=>s.date>b.date&&s.date<c.date);
  expect(later.length).toBeGreaterThan(0);
  silent(history(Object.fromEntries(later.map(s=>[s.date,{skip:true}]))),'everything after the amber day missed');
 });
 it('nothing at all when a newer clean session of the lift\u2019s other prescription is already ahead',()=>{
  const rest={[unrelated[0].date]:{skip:true},[unrelated[1].date]:{skip:true}};
  limitedBoth(history(rest),'the same rest, not ahead',{ambers:1,lift:0,visits:2});
  const {advice,number}=ask(history({...rest,[o.date]:{kg:x=>x.id===ID?70:60}}));
  expect(number).toBeNull();expect(advice.suggestion).toBeNull();expect(advice.guide).toBeUndefined();
 });
 it('rest alone and eased work alone are unchanged: each still gives its own answer',()=>{
  expect(ask(history({[unrelated[0].date]:{skip:true}})).advice.guide).toMatchObject({kind:'return-repeat-amber',kg:60});   // one other miss is rest (decision B)
  limited(history({[o.date]:{readiness:'Y'}}),'two amber days and nothing missed',2);
 });
});
