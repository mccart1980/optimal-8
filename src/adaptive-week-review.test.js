import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {rememberAdaptiveLoadStep} from './adaptive-load-steps.js';
import {markAdaptiveShort,finishAdaptiveShort} from './adaptive-records.js';
import {exerciseTitle} from './exercise-how.js';
import {weekReview,focusBlock,nextGymDay,nextOffers,FOCUS_NAME} from './adaptive-week-review.js';

/* YOUR FOCUS and YOUR WEEK (market-research priorities 2 and 4, Claude, 1 January 2027). Invented athletes.
   Both are read from the athlete's own record and the plan. These tests hold the boundaries: what comes next is the
   app's own answer and nothing worked out here; going over the app's number is not called progress; under 18 sees no
   weights; what held you back is a plain fact said once; and reading changes nothing. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'week',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}};
const make=(over={})=>appendAdaptivePlan(emptyAdaptiveLedger(),{...raw,...over},{today:start,confirmed:true});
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
const base=make(),weeks=base.plans[0].weeks,all=weeks.flatMap(w=>w.sessions),[mon1,wed1,fri1,mon2,wed2]=all,SQUAT='back-squat';
const week1=()=>[mon1,wed1,fri1].reduce((l,s)=>train(l,s.date),base);
const text=x=>(x||[]).map(y=>y.text),A={adult:true};
const squatName=exerciseTitle(mon2.blocks.find(b=>b.id===SQUAT));
const everyLine=r=>r?[...text(r.well),...text(r.held),...text(r.next)]:[];

describe('Your week: which week, and what went well',()=>{
 it('nothing done this week or last: no review at all',()=>{
  expect(weekReview(base,mon1.date,A)).toBeNull();
  expect(weekReview(base,'2027-01-20',A)).toBeNull();
 });
 it('after the first workout: this week so far, in plain lines',()=>{
  const r=weekReview(train(base,mon1.date),mon1.date,A);
  expect(r.title).toBe('This week so far');
  expect(text(r.well)).toEqual(['You trained on 1 of 3 planned gym days so far this week.',`First time logged: ${mon1.blocks.filter(b=>b.sets).length} exercises.`]);
  expect(text(r.held)).toEqual(['Nothing in your record held you back.']);
  expect(text(r.next)[0]).toBe('Next gym day: Wed 30 Dec.');
 });
 it('a full week, and on the Monday after it the review is of last week',()=>{
  const l=week1(),sun=weekReview(l,'2027-01-03',A),mon=weekReview(l,mon2.date,A);
  expect(text(sun.well).slice(0,2)).toEqual(['You trained on 3 of 3 planned gym days so far this week.','Every workout was finished.']);
  expect(mon.title).toBe('Last week');
  expect(text(mon.well).slice(0,2)).toEqual(['You trained on 3 of 3 planned gym days.','Every workout was finished.']);
  expect(text(mon.next)[0]).toBe('Next gym day: today.');
 });
 it('a lift up inside the app’s number is named; one taken over the number is not',()=>{
  const stepped=rememberAdaptiveLoadStep(week1(),SQUAT,2.5);
  const inside=weekReview(train(stepped,mon2.date,{kg:b=>b.id===SQUAT?62.5:60}),mon2.date,A);
  expect(text(inside.well)).toContain(`Up from last time: ${squatName}.`);
  const over=weekReview(train(stepped,mon2.date,{kg:b=>b.id===SQUAT?65:60}),mon2.date,A);
  expect(text(over.well).some(x=>/^Up from/.test(x))).toBe(false);
 });
});

describe('Your week: what held you back, as plain facts',()=>{
 it('an easier day after the readiness check',()=>{
  const r=weekReview(train(week1(),mon2.date,{readiness:'Y',kg:()=>50}),mon2.date,A);
  expect(text(r.held)).toEqual(['1 easier day after your readiness check.']);
 });
 it('a workout cut short for time, and one stopped for pain',()=>{
  const time=weekReview(train(base,mon1.date,{stop:{at:mon1.blocks[1].id,why:'time'}}),mon1.date,A);
  expect(text(time.well)[0]).toBe('You trained on 1 of 3 planned gym days so far this week.');
  const cut=train(base,mon1.date,{stop:{at:mon1.blocks[1].id,why:'time'}});
  expect(text(focusBlock(cut,mon1.date,A).lines)[1]).toBe('Trained on 1 of 1 planned gym day so far.');
  expect(everyLine(time).join(' ')).not.toMatch(/gym days done|On plan|Every workout was finished/);
  expect(text(time.held)).toEqual(['1 workout cut short for time.']);
  const pain=weekReview(train(train(base,mon1.date),wed1.date,{stop:{at:wed1.blocks[1].id,why:'pain'}}),wed1.date,A);
  expect(text(pain.held)).toEqual(['1 workout stopped for pain.']);
  expect(text(pain.well).some(x=>/Every workout was finished/.test(x))).toBe(false);
 });
 it('a planned gym day with nothing logged is said once it has passed, and never before',()=>{
  const l=train(base,mon1.date);
  expect(text(weekReview(l,wed1.date,A).held)).toEqual(['Nothing in your record held you back.']);
  expect(text(weekReview(l,'2026-12-31',A).held)).toEqual(['1 planned gym day had nothing logged.']);
  expect(text(weekReview(l,mon2.date,A).held)).toEqual(['2 planned gym days had nothing logged.']);
  expect(text(weekReview(l,mon2.date,A).well)[0]).toBe('You trained on 1 of 3 planned gym days.');
 });
});

describe('Your week: a short session',()=>{
 const shortDay=(l,date,finish=true)=>{let out=markAdaptiveShort(beginAdaptiveSession(l,date,{today:date,readiness:'G',cleared:true}),adaptiveDay(l,date).session.id);const id=adaptiveDay(out,date).session.id,r=out.sessions[id];
  for(const blk of r.dose.blocks.slice(0,finish?r.short.keep:0))for(let i=0;i<blk.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:blk.id,index:i,kg:60,reps:blk.reps[1],rir:blk.effort.min+1,completed:true});
  return finish?finishAdaptiveShort(out,id):stopAdaptiveSession(out,id,'time');};
 it('one that was finished is something done, and is not said to have held the athlete back',()=>{
  const r=weekReview(shortDay(base,mon1.date),mon1.date,A);
  expect(text(r.well)).toContain('1 short session finished.');
  expect(text(r.held)).toEqual(['Nothing in your record held you back.']);
  expect(text(r.well)[0]).toBe('You trained on 1 of 3 planned gym days so far this week.');
 });
 it('one that was abandoned is a workout cut short, like any other',()=>{
  const l=train(base,mon1.date),r=weekReview(shortDay(l,wed1.date,false),wed1.date,A);
  expect(text(r.well).some(x=>/short session/.test(x))).toBe(false);
  expect(text(r.held)).toEqual(['1 workout cut short for time.']);
 });
});

describe('Your week: what comes next is the app’s own answer',()=>{
 it('a weight going up is the number the workout card will show, and nothing worked out here',()=>{
  const l=rememberAdaptiveLoadStep(week1(),SQUAT,2.5),day=nextGymDay(l,mon2.date),offers=nextOffers(l,day);
  expect(day.date).toBe(mon2.date);
  for(const x of offers.up){
   const b=day.session.blocks.find(y=>y.id===x.id),card=adaptiveProgressionAdvice(l,x.id,day.date,b,{readiness:'G',increment:2.5}).suggestion;
   expect(card.kind).toBe('increase');expect(x.kg).toBe(card.kg);
  }
  expect(offers.up.map(x=>x.id)).toContain(SQUAT);
  const next=text(weekReview(l,mon2.date,A).next);
  expect(next.some(x=>x.startsWith('Potential increase if ready (recheck on the day): ')&&x.includes(squatName+' 62.5 kg'))).toBe(true);
 });
 it('with no weight step confirmed it says the lifts are waiting, and names no weight',()=>{
  const next=text(weekReview(week1(),mon2.date,A).next);
  expect(next.some(x=>/^Going up/.test(x))).toBe(false);
  const waiting=next.find(x=>x.startsWith('Confirm your available weight step on the day before advice: '));
  expect(waiting).toContain(squatName);expect(waiting).not.toMatch(/kg/);
 });
 it('nothing is offered for a workout already open, and the next gym day skips closed ones',()=>{
  const l=week1(),begun=beginAdaptiveSession(l,mon2.date,{today:mon2.date,readiness:'G',cleared:true});
  expect(nextOffers(begun,nextGymDay(begun,mon2.date))).toEqual({up:[],waiting:[]});
  expect(text(weekReview(begun,mon2.date,A).next)[0]).toBe('Today’s workout is open.');
  expect(nextGymDay(train(l,mon2.date),mon2.date).date).toBe(wed2.date);
 });
 it('the planned lighter week is announced the week before, and the return the week it ends',()=>{
  const i=weeks.findIndex(w=>w.phase==='recovery'),before=weeks[i-1].sessions[0],during=weeks[i].sessions[0];
  expect(text(weekReview(train(base,before.date),before.date,A).next)).toContain('Next week is a planned lighter week.');
  expect(text(weekReview(train(base,during.date),during.date,A).next)).toContain('Next week the normal weeks start again.');
  expect(text(weekReview(train(base,mon1.date),mon1.date,A).next).some(x=>/Next week/.test(x))).toBe(false);
 });
});

describe('Your focus: where you are in the programme',()=>{
 it('names the focus chosen at set-up',()=>{
  for(const priority of Object.keys(FOCUS_NAME))expect(focusBlock(make({priority}),start,A).title,priority).toBe('Your focus: '+FOCUS_NAME[priority]);
 });
 it('before anything is done: the week, the first gym day and the next point in the plan',()=>{
  const lighter=weeks.find(w=>w.phase==='recovery').sessions[0].date;
  expect(text(focusBlock(base,start,A).lines)).toEqual(['Week 1 of 12.','Your first gym day is today.',`Next in the plan: your planned lighter week, from ${new Date(lighter+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})}.`]);
  expect(text(focusBlock(make({start:'2027-01-04'}),start,A)?.lines||[]).some(x=>/^Week/.test(x))).toBe(false);
 });
 it('counts planned gym days done so far, and says "on plan" only when all are',()=>{
  expect(text(focusBlock(train(base,mon1.date),mon1.date,A).lines)[1]).toBe('Trained on 1 of 1 planned gym day so far.');
  expect(text(focusBlock(week1(),mon2.date,A).lines)[1]).toBe('Trained on 3 of 3 planned gym days so far.');
  expect(text(focusBlock(train(train(base,mon1.date),fri1.date),mon2.date,A).lines)[1]).toBe('Trained on 2 of 3 planned gym days so far.');
 });
 it('a lift is shown from its first set to its latest only when that is inside the app’s number',()=>{
  const stepped=rememberAdaptiveLoadStep(week1(),SQUAT,2.5);
  const inside=text(focusBlock(train(stepped,mon2.date,{kg:b=>b.id===SQUAT?62.5:60}),mon2.date,A).lines);
  expect(inside).toContain(`${squatName}: from 60 kg × 8 to 62.5 kg × 8 (latest comparable session).`);
  const over=text(focusBlock(train(stepped,mon2.date,{kg:b=>b.id===SQUAT?65:60}),mon2.date,A).lines);
  expect(over.some(x=>x.startsWith(squatName+':'))).toBe(false);
  const same=text(focusBlock(train(stepped,mon2.date),mon2.date,A).lines);
  expect(same.some(x=>/ from .* to /.test(x))).toBe(false);
 });
 it('the last week says so',()=>{
  const last=weeks[weeks.length-1].sessions[0].date;
  expect(text(focusBlock(base,last,A).lines)).toContain('This is the last week of the programme.');
 });
});

describe('Your focus and Your week: the boundaries',()=>{
 const busy=()=>{let l=rememberAdaptiveLoadStep(week1(),SQUAT,2.5);l=train(l,mon2.date,{kg:b=>b.id===SQUAT?62.5:60});return train(l,wed2.date,{readiness:'Y',kg:()=>50});};
 it('under 18: no weights, no lifts going up, no lifts waiting',()=>{
  const l=busy(),lines=[...everyLine(weekReview(l,wed2.date,{adult:false})),...text(focusBlock(l,wed2.date,{adult:false}).lines),...everyLine(weekReview(l,wed2.date)),...everyLine(weekReview(rememberAdaptiveLoadStep(week1(),SQUAT,2.5),mon2.date,{adult:false}))];
  expect(lines.length).toBeGreaterThan(8);
  for(const x of lines)expect(x).not.toMatch(/kg|Going up|Ready to go up|Up from last time| from .* to /);
 });
 it('no verdict on the athlete, no streaks, no forecast of a lift',()=>{
  const l=busy(),skipped=train(base,mon1.date);
  const lines=[...everyLine(weekReview(l,wed2.date,A)),...text(focusBlock(l,wed2.date,A).lines),...everyLine(weekReview(skipped,mon2.date,A)),...text(focusBlock(skipped,mon2.date,A).lines)];
  for(const x of lines)expect(x).not.toMatch(/streak|fail|behind|should|lazy|only \d|missed|well done|great|by (Mon|Tue|Wed|Thu|Fri|Sat|Sun) /i);
 });
 it('reading changes nothing in the record',()=>{
  const l=busy(),before=JSON.stringify(l);
  weekReview(l,wed2.date,A);focusBlock(l,wed2.date,A);nextOffers(l,nextGymDay(l,wed2.date));
  expect(JSON.stringify(l)).toBe(before);
 });
 it('a record it cannot read gives nothing, and no error',()=>{
  const odd={plans:[{id:'local',version:1}],sessions:{a:{id:'s',date:start,status:'completed',plan:{id:'local',version:1},dose:{actualDose:'normal'},sets:{a:{completed:true,weight:30}}}}};
  expect(weekReview(odd,start,A)).toBeNull();expect(focusBlock(odd,start,A)).toBeNull();
  expect(weekReview(null,start,A)).toBeNull();expect(focusBlock(undefined,start,A)).toBeNull();expect(nextGymDay({},start)).toBeNull();
 });
});
