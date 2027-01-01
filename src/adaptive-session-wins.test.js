import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {rememberAdaptiveLoadStep,loadStepKey} from './adaptive-load-steps.js';
import {exerciseTitle} from './exercise-how.js';
import {sessionWins,winsLines,progressLines,gymWeek,gymDaysTrained,trainedIn} from './adaptive-session-wins.js';

/* AFTER A WORKOUT: WHAT THE RECORD SAYS BACK (market-research priority 1, Claude, 1 January 2027). Invented athletes.
   The lines are read from the athlete's own record and change nothing. These tests hold the boundaries:
   going over the app's number is never called progress; under 18 sees no weights; a stop for pain or illness gets no
   lines; and nothing says what was missed. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'wins',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}};
const fresh=()=>appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:start,confirmed:true});
const train=(l,date,{kg=()=>60,readiness='G',stop=null}={})=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
 for(const b of rec.dose.blocks){
  if(stop&&b.id===stop.at)return stopAdaptiveSession(out,id,stop.why);
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg(b),reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
  else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
 }
 return stop?out:completeAdaptiveSession(out,id);
};
const base=fresh(),all=base.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase})));
const rec=(l,date)=>l.sessions[adaptiveDay(l,date).session.id];
const say=(l,date,opts={adult:true})=>winsLines(sessionWins(l,rec(l,date),opts)).map(x=>x.text);
/* the plan this athlete gets: two lifting days and an easy day a week; the Monday lifts come round again a week on */
const [mon1,wed1,fri1,mon2]=all,SQUAT='back-squat';
const week1=()=>[mon1,wed1,fri1].reduce((l,s)=>train(l,s.date),base);
const squat=mon2.blocks.find(b=>b.id===SQUAT),squatName=exerciseTitle(squat);
const NEVER=/miss|streak|behind|overdue|fail|should have|only \d/i;

describe('After a workout: the first week',()=>{
 it('the plan is the one these tests were written for',()=>{
  expect(mon1.blocks.some(b=>b.id===SQUAT)&&mon2.blocks.some(b=>b.id===SQUAT)).toBe(true);
  expect(mon2.date>fri1.date&&fri1.blocks.every(b=>!b.sets)).toBe(true);
 });
 it('first workout, adult: the day count, what was logged, and the first records',()=>{
  const l=train(base,mon1.date),r=rec(l,mon1.date),sets=Object.values(r.sets).filter(x=>x.completed),kg=sets.reduce((n,x)=>n+(x.weight||0)*x.reps,0);
  expect(say(l,mon1.date)).toEqual(['Gym day 1 of 3 this week.',`${sets.length} sets logged. Total lifted: ${kg.toLocaleString('en-GB')} kg.`,`First time logged: ${mon1.blocks.filter(b=>b.sets).length} exercises. The app now has your own numbers to work from.`]);
  expect(sessionWins(l,r,{adult:true}).totalKg).toBe(kg);
 });
 it('under 18: turning up and finishing, and no weights',()=>{
  const l=train(base,mon1.date),lines=say(l,mon1.date,{adult:false});
  expect(lines[0]).toBe('Gym day 1 of 3 this week.');
  expect(lines.join(' ')).not.toMatch(/kg/);
  expect(say(l,mon1.date,{})).toEqual(lines);
 });
 it('an easy day with no sets still counts as a gym day',()=>{
  expect(say(week1(),fri1.date)).toEqual(['That is all 3 gym days done this week.']);
 });
 it('a one-day week says the day is done',()=>{
  const one=appendAdaptivePlan(emptyAdaptiveLedger(),{...raw,id:'one',days:['mon']},{today:start,confirmed:true}),l=train(one,start);
  expect(say(l,start)[0]).toBe('This week’s gym day is done.');
 });
 it('one first-time lift is named',()=>{
  const l=train(base,mon1.date,{stop:{at:mon1.blocks[1].id,why:'time'}});
  expect(say(l,mon1.date)).toEqual(['Gym day 1 of 3 this week.',`${mon1.blocks[0].sets} sets logged. Total lifted: ${(mon1.blocks[0].sets*60*mon1.blocks[0].reps[1]).toLocaleString('en-GB')} kg.`,`First time logged: ${exerciseTitle(mon1.blocks[0])}. The app now has your own numbers to work from.`]);
 });
});

describe('After a workout: up from last time, only inside the app’s own number',()=>{
 const stepped=()=>rememberAdaptiveLoadStep(week1(),SQUAT,2.5);
 const offer=l=>adaptiveProgressionAdvice(l,SQUAT,mon2.date,squat,{readiness:'G',increment:l.loadSteps?.barbell??null}).suggestion;
 it('what the app offers here: 62.5 kg with a confirmed 2.5 kg step, 60 kg without one',()=>{
  expect(offer(stepped())).toMatchObject({kind:'increase',kg:62.5});
  expect(offer(week1())).toMatchObject({kg:60});
 });
 it('lifting the offered weight is said, with both numbers and the date',()=>{
  const l=train(stepped(),mon2.date,{kg:b=>b.id===SQUAT?62.5:60}),lines=say(l,mon2.date);
  expect(lines).toContain(`Up from last time: ${squatName}, 62.5 kg × ${squat.reps[1]} (was 60 kg × ${squat.reps[1]} on 28 Dec).`);
  expect(lines.filter(x=>/^Up from/.test(x))).toHaveLength(1);
  expect(lines.some(x=>/^First time/.test(x))).toBe(false);
  expect(lines[0]).toBe('Gym day 1 of 3 this week.');
 });
 it('going over the app’s number is never called progress',()=>{
  const l=train(stepped(),mon2.date,{kg:b=>b.id===SQUAT?65:60});
  expect(say(l,mon2.date).some(x=>/^Up from/.test(x))).toBe(false);
 });
 it('adding weight without a step confirmed in the app is outside its number too',()=>{
  const l=train(week1(),mon2.date,{kg:b=>b.id===SQUAT?62.5:60});
  expect(say(l,mon2.date).some(x=>/^Up from/.test(x))).toBe(false);
 });
 it('the same weight again says nothing about the lift',()=>{
  const l=train(stepped(),mon2.date);
  expect(say(l,mon2.date).some(x=>/^Up from/.test(x))).toBe(false);
 });
 it('under 18 never sees it, inside the number or not',()=>{
  const l=train(stepped(),mon2.date,{kg:b=>b.id===SQUAT?62.5:60});
  expect(say(l,mon2.date,{adult:false}).join(' ')).not.toMatch(/Up from|kg/);
 });
 it('an eased (amber) day is not compared, and the day after it is not compared with the eased day',()=>{
  const amber=train(stepped(),mon2.date,{readiness:'Y',kg:()=>50});
  expect(rec(amber,mon2.date).dose.actualDose).not.toBe('normal');
  expect(say(amber,mon2.date).some(x=>/^Up from/.test(x))).toBe(false);
  const mon3=all.find(s=>s.date>mon2.date&&s.blocks.some(b=>b.id===SQUAT)),between=all.filter(s=>s.date>mon2.date&&s.date<mon3.date);
  const after=train(between.reduce((l,s)=>train(l,s.date),amber),mon3.date,{kg:()=>60});
  expect(say(after,mon3.date).some(x=>/^Up from/.test(x))).toBe(false);
 });
 it('more than three lifts up: three named, the rest counted',()=>{
  const weighted=mon2.blocks.filter(b=>b.sets&&!b.unloaded&&loadStepKey(b.id));expect(weighted.length).toBeGreaterThan(3);
  let l=week1();for(const b of weighted)l=rememberAdaptiveLoadStep(l,b.id,2.5);
  const lines=say(train(l,mon2.date,{kg:()=>62.5}),mon2.date),ups=lines.filter(x=>/^Up from/.test(x));
  expect(ups).toHaveLength(3);
  const n=weighted.length-3;expect(lines).toContain(`And ${n} more ${n===1?'lift':'lifts'} up from last time.`);
 });
});

describe('After a workout: when nothing is said',()=>{
 it('a stop for pain or illness gets no lines',()=>{
  for(const why of ['pain','illness']){const l=train(base,mon1.date,{stop:{at:mon1.blocks[1].id,why}});expect(sessionWins(l,rec(l,mon1.date),{adult:true}),why).toBeNull();expect(say(l,mon1.date),why).toEqual([]);}
 });
 it('a stop for time keeps the count and the sets, and compares nothing',()=>{
  const l=train(rememberAdaptiveLoadStep(week1(),SQUAT,2.5),mon2.date,{kg:b=>b.id===SQUAT?62.5:60,stop:{at:mon2.blocks[1].id,why:'time'}}),lines=say(l,mon2.date);
  expect(lines[0]).toBe('Gym day 1 of 3 this week.');
  expect(lines.some(x=>/^Up from/.test(x))).toBe(false);
 });
 it('a workout not started, or started and not closed, or stopped with nothing done',()=>{
  expect(sessionWins(base,undefined,{adult:true})).toBeNull();
  const begun=beginAdaptiveSession(base,mon1.date,{today:mon1.date,readiness:'G',cleared:true});
  expect(sessionWins(begun,rec(begun,mon1.date),{adult:true})).toBeNull();
  const empty=stopAdaptiveSession(begun,rec(begun,mon1.date).id,'time');
  expect(trainedIn(rec(empty,mon1.date))).toBe(false);
  expect(sessionWins(empty,rec(empty,mon1.date),{adult:true})).toBeNull();
  expect(winsLines(null)).toEqual([]);
 });
 it('reading the record changes nothing in it',()=>{
  const l=train(rememberAdaptiveLoadStep(week1(),SQUAT,2.5),mon2.date,{kg:b=>b.id===SQUAT?62.5:60}),before=JSON.stringify(l);
  sessionWins(l,rec(l,mon2.date),{adult:true});progressLines(l,mon2.date);
  expect(JSON.stringify(l)).toBe(before);
 });
});

describe('Your workouts: the two lines at the top',()=>{
 it('a week with nothing done yet says what is planned, not what is missing',()=>{
  expect(progressLines(base,mon1.date).map(x=>x.text)).toEqual(['This week: 3 gym days planned.']);
 });
 it('counts this week and the days trained so far',()=>{
  const l=train(base,mon1.date);
  expect(progressLines(l,mon1.date).map(x=>x.text)).toEqual(['This week: 1 of 3 gym days done.','Gym days trained so far: 1.']);
  expect(progressLines(week1(),mon2.date).map(x=>x.text)).toEqual(['This week: 3 gym days planned.','Gym days trained so far: 3.']);
  expect(gymWeek(week1(),fri1.date)).toEqual({planned:3,done:3});
  expect(gymDaysTrained(week1(),wed1.date)).toBe(2);
 });
 it('a date the plan does not cover gives no week line and no error',()=>{
  expect(gymWeek(emptyAdaptiveLedger(),start)).toBeNull();
  expect(progressLines(emptyAdaptiveLedger(),start)).toEqual([]);
 });
 it('no line anywhere says what was missed',()=>{
  const l1=train(base,mon1.date),skipped=train(l1,fri1.date),later=train(rememberAdaptiveLoadStep(skipped,SQUAT,2.5),mon2.date,{kg:b=>b.id===SQUAT?62.5:60});
  const every=[...say(l1,mon1.date),...say(skipped,fri1.date),...say(later,mon2.date),...say(later,mon2.date,{adult:false}),...progressLines(skipped,fri1.date).map(x=>x.text),...progressLines(later,mon2.date).map(x=>x.text),...progressLines(base,mon2.date).map(x=>x.text)];
  expect(every.length).toBeGreaterThan(8);
  for(const x of every)expect(x).not.toMatch(NEVER);
  expect(say(skipped,fri1.date)[0]).toBe('Gym day 2 of 3 this week.');
 });
});
