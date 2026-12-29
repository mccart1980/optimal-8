// Cycle 8, exactly three hard combat days: move the lifting off a day between two hard days, to a day after one.
// Approved by the owner on 29 December 2026 as an OFFER the athlete accepts, never an automatic move.
// The athlete's accepted choice is one field of their choices, liftAfterHardDay: true. It is recorded on the plan itself
// (plan.liftAfterHardDay), never in the plan's profile, so an older build can still open the saved record. The builder builds the
// programme both ways and keeps the moved one only if every check passes; otherwise the athlete gets exactly the
// programme the app builds without it.
import {expect,it} from 'vitest';
import {createAdaptivePrescription,doseForReadiness,liftMoveEffects} from './adaptive-prescription-core.js';
import {allocateTrainingWeek,normalizeSchedule,WEEKDAYS} from './adaptive-schedule.js';
import {liftAfterHardDayOffer} from './adaptive-availability-option.js';
import {appendAdaptivePlan,adaptiveDay,beginAdaptiveSession} from './adaptive-ledger.js';
import {emptyAdaptiveLedger} from './adaptive-plan-identity.js';
import {validateAdaptiveLedger,validateAdaptiveBackup} from './adaptive-backup-schema.js';

const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const dumbbells=['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'];
// Hard on Tuesday, Thursday and Saturday; gym on Wednesday, Friday and Sunday. Friday sits between two hard days.
const base={id:'athlete-local',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['wed','fri','sun'],minutes:60,priority:'balanced',experience:'some',equipment:full,combat:{tue:'hard',thu:'hard',sat:'hard'},combatMinutes:{tue:90,thu:90,sat:90}};
const accepted=raw=>({...raw,liftAfterHardDay:true});
const three=(hard,days,extra={})=>({...base,days,combat:Object.fromEntries(hard.map(d=>[d,'hard'])),combatMinutes:Object.fromEntries(hard.map(d=>[d,90])),...extra});
const next=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+1)%7],prev=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+6)%7];
const layout=plan=>plan.weeks[0].sessions.map(s=>s.day+' '+(s.stress==='easy'?'easy':'training'));
// Cycle 9: the day after hard combat may hold a third set where the day between two hard days may not, so the moved week
// can hold MORE of an exercise. It may never hold less of any, and never an exercise the athlete's own week lacks.
const nothingLess=(moved,own)=>{expect(Object.keys(moved).sort()).toEqual(Object.keys(own).sort());for(const k of Object.keys(own))expect(moved[k]).toBeGreaterThanOrEqual(own[k]);};
const work=w=>{const o={};for(const b of w.sessions.flatMap(s=>s.blocks))o[b.id]=(o[b.id]||0)+(b.sets||b.minutes||0);return o;};
const loadedSetsOn=(w,days)=>w.sessions.filter(s=>days.includes(s.day)).flatMap(s=>s.blocks).filter(b=>['strength','accessory'].includes(b.kind)&&!b.unloaded).reduce((n,b)=>n+b.sets,0);

it('never moves anything on its own: without the athlete\'s choice the week is laid out as the app always laid it out',()=>{
 const plan=createAdaptivePrescription(base);
 expect(layout(plan)).toEqual(['wed training','fri training','sun easy']);
 expect(plan.liftAfterHardDay).toBeUndefined();expect(plan.profile.liftAfterHardDay).toBeUndefined();
 expect(plan.warnings.some(t=>t.startsWith('As you chose'))).toBe(false);
 // anything but the value true is the same as leaving it out
 for(const value of [false,'yes',1,null,undefined])expect(createAdaptivePrescription({...base,liftAfterHardDay:value})).toEqual(plan);
});

it('with the athlete\'s choice, the lifting moves from the day between two hard days to the day after the last one, with the same work in every week',()=>{
 const own=createAdaptivePrescription(base),moved=createAdaptivePrescription(accepted(base));
 expect(layout(moved)).toEqual(['wed training','fri easy','sun training']);
 expect(moved.liftAfterHardDay).toBe(true);
 // the profile is exactly the profile of the programme without the swap: nothing an older build does not know
 expect(moved.profile).toEqual(own.profile);
 expect(Object.keys(moved.profile).sort()).toEqual(['combat','combatMinutes','days','experience','minutes','priority']);
 expect(moved.warnings.at(-1)).toBe('As you chose, your lifting is on Sunday, after hard combat on Saturday, and Friday between two hard days is your easy visit. Your gym days, time and planned work are the same. Your actual workout still depends on your readiness.');
 moved.weeks.forEach((w,i)=>{
  // every exercise has exactly the sets or minutes it had, in every one of the 12 weeks
  nothingLess(work(w),work(own.weeks[i]));
  for(const s of w.sessions){expect(s.minutes).toBe(60);expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);}
  // Friday is between two hard days and the day before one; Wednesday is too. Loaded sets there fall, never rise.
  expect(loadedSetsOn(w,['fri'])).toBe(0);
  expect(loadedSetsOn(w,['wed','fri'])).toBeLessThan(loadedSetsOn(own.weeks[i],['wed','fri']));
  // no explosive work next to a hard day, and no heavy low-rep block (Rule B is untouched)
  expect(w.sessions.flatMap(s=>s.blocks).some(b=>b.kind==='power'&&!b.techniqueOnly||b.loadingIntent==='primary-strength')).toBe(false);
 });
});

it('returns exactly the app\'s own programme, with no trace of the request, when there is no clean day to move to',()=>{
 const same=raw=>expect(createAdaptivePrescription(accepted(raw))).toEqual(createAdaptivePrescription(raw));
 // ChatGPT's wider audit: hard Monday, Tuesday, Thursday with gym on Wednesday, Friday, Saturday. Moving the lifting
 // off Wednesday would put it on Friday and Saturday, back to back.
 for(const minutes of [30,60])for(const priority of ['balanced','strength','power','engine'])same(three(['mon','tue','thu'],['wed','fri','sat'],{minutes,priority}));
 // no gym day that follows a hard day with a free day after it
 same(three(['mon','wed','fri'],['tue','thu','sun']));
 // fewer than three hard days
 same({...base,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}});
 same({...base,combat:{},combatMinutes:{}});
});

it('is never applied for an athlete of 65 or over, someone new to training, or a combat week of unknown length or near-daily load',()=>{
 const same=raw=>{const own=createAdaptivePrescription(raw);expect(createAdaptivePrescription(accepted(raw))).toEqual(own);expect(liftAfterHardDayOffer(raw,own)).toBeNull();};
 same({...base,age:65});same({...base,age:80});
 same({...base,experience:'new'});
 same({...base,combatMinutes:{tue:null,thu:null,sat:null}});
 same({...base,combat:{mon:'moderate',tue:'hard',wed:'moderate',thu:'hard',fri:'moderate',sat:'hard'},combatMinutes:{mon:60,tue:90,wed:60,thu:90,fri:60,sat:90}});
});

it('unequal visit lengths: every moved visit must fit its own day, and nothing may be lost, or the original week is kept',()=>{
 // Hard Monday, Tuesday, Thursday; gym Wednesday (between), Friday (after the last hard day), Sunday.
 const cal=minutes=>three(['mon','tue','thu'],['wed','fri','sun'],{minutes});
 // two 30-minute days and a 60: the 30-minute lifting visit moves to the other 30-minute day and loses nothing
 const ok=cal({wed:30,fri:30,sun:60}),own=createAdaptivePrescription(ok),moved=createAdaptivePrescription(accepted(ok));
 expect(layout(own)).toEqual(['wed training','fri easy','sun training']);
 expect(layout(moved)).toEqual(['wed easy','fri training','sun training']);
 moved.weeks.forEach((w,i)=>{nothingLess(work(w),work(own.weeks[i]));for(const s of w.sessions){expect(s.minutes).toBe(ok.minutes[s.day]);expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);}});
 // 30, 60 and 90: the visits are different lengths, moving one would change what fits, so the app's own week stays
 for(const m of [{wed:30,fri:60,sun:90},{wed:60,fri:30,sun:90},{wed:90,fri:30,sun:60},{wed:60,fri:90,sun:30}]){
  const raw=cal(m),plan=createAdaptivePrescription(accepted(raw));
  expect(plan).toEqual(createAdaptivePrescription(raw));
  for(const w of plan.weeks)for(const s of w.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(m[s.day]);
 }
});

it('kit and experience limits: offered with dumbbells and a bench and to an experienced athlete, never with no kit at all',()=>{
 const cal=extra=>three(['mon','wed','fri'],['tue','thu','sat'],extra);
 for(const extra of [{equipment:dumbbells},{experience:'experienced'},{equipment:dumbbells,experience:'experienced',minutes:45}]){
  const raw=cal(extra),own=createAdaptivePrescription(raw),moved=createAdaptivePrescription(accepted(raw));
  expect(layout(own)).toEqual(['tue training','thu training','sat easy']);
  expect(layout(moved)).toEqual(['tue training','thu easy','sat training']);
  moved.weeks.forEach((w,i)=>nothingLess(work(w),work(own.weeks[i])));
 }
 const none=cal({equipment:['space','outdoor-route']});
 expect(createAdaptivePrescription(accepted(none))).toEqual(createAdaptivePrescription(none));
});

it('every visit of the moved programme also builds as a normal, an easier (amber) and a recovery (red) session inside its time',()=>{
 for(const raw of [base,three(['mon','tue','thu'],['wed','fri','sun'],{minutes:{wed:30,fri:30,sun:60}}),three(['mon','wed','fri'],['tue','thu','sat'],{equipment:dumbbells})]){
  const moved=createAdaptivePrescription(accepted(raw));expect(moved.liftAfterHardDay).toBe(true);
  for(const w of moved.weeks)for(const s of w.sessions){
   const green=doseForReadiness(s,'G',{equipment:raw.equipment}),amber=doseForReadiness(s,'Y',{equipment:raw.equipment}),red=doseForReadiness(s,'R',{equipment:raw.equipment});
   expect(green.actualDose).toBe('normal');expect(green.blocks).toEqual(s.blocks);
   expect(amber.plannedMinutes).toBeLessThanOrEqual(s.minutes);
   expect(amber.blocks.some(b=>['power','interval'].includes(b.kind))).toBe(false);
   expect(amber.blocks.reduce((n,b)=>n+(b.sets||0),0)).toBeLessThanOrEqual(s.blocks.reduce((n,b)=>n+(b.sets||0),0));
   expect(red.plannedMinutes).toBeLessThanOrEqual(s.minutes);
  }
 }
});

it('the offer states where the lifting goes and what changes, is made only when the builder would keep the move, and never alters the programme it is given',()=>{
 const own=createAdaptivePrescription(base),frozen=JSON.stringify(own),offer=liftAfterHardDayOffer(base,own);
 expect(JSON.stringify(own)).toBe(frozen);
 expect(offer).toMatchObject({liftAfterHardDay:true,from:'fri',to:'sun',normalWeeks:9,nothingLost:true,losses:[]});
 expect(offer.swaps.down).toEqual([]);
 // what it states is what the two programmes hold
 const moved=createAdaptivePrescription(accepted(base)),normal=p=>p.weeks.filter(w=>w.phase!=='recovery'),sum=(p,days)=>normal(p).reduce((n,w)=>n+loadedSetsOn(w,days),0);
 expect(offer.betweenHardDays).toEqual({before:sum(own,['wed','fri']),after:sum(moved,['wed','fri'])});
 expect(offer.betweenHardDays.after).toBeLessThan(offer.betweenHardDays.before);
 expect(offer.dayBeforeHardDay.after).toBeLessThan(offer.dayBeforeHardDay.before);
 expect(liftMoveEffects(own,moved)).toMatchObject({from:'fri',to:'sun'});
 // no second offer once it is accepted, and none where the builder keeps its own week
 expect(liftAfterHardDayOffer(accepted(base),moved)).toBeNull();
 const noDay=three(['mon','tue','thu'],['wed','fri','sat']);
 expect(liftAfterHardDayOffer(noDay,createAdaptivePrescription(noDay))).toBeNull();
 const twoHard={...base,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
 expect(liftAfterHardDayOffer(twoHard,createAdaptivePrescription(twoHard))).toBeNull();
});

it('across every three-hard-day calendar with three gym days: a move only ever lands on a gym day after a hard day with a free day following, and never puts training on more consecutive days',()=>{
 const triples=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<7;c++)triples.push([WEEKDAYS[a],WEEKDAYS[b],WEEKDAYS[c]]);
 let moved=0;
 for(const hard of triples)for(const days of triples){
  const raw=three(hard,days),app=allocateTrainingWeek(raw),sw=allocateTrainingWeek(accepted(raw));
  if(JSON.stringify(app.sessions)===JSON.stringify(sw.sessions))continue;
  moved++;
  const training=w=>w.sessions.filter(s=>s.stress!=='easy').map(s=>s.day),pairs=t=>t.filter(d=>t.includes(next(d))).length;
  expect(pairs(training(sw))).toBeLessThanOrEqual(pairs(training(app)));
  expect(sw.sessions.map(s=>s.kind+'/'+s.stress).sort()).toEqual(app.sessions.map(s=>s.kind+'/'+s.stress).sort());
  const gained=training(sw).filter(d=>!training(app).includes(d));
  expect(gained.length).toBeGreaterThan(0);
  for(const d of gained){expect(days.includes(d)).toBe(true);expect(hard.includes(d)).toBe(false);expect(hard.includes(prev(d))).toBe(true);expect(hard.includes(next(d))).toBe(false);}
 }
 expect(moved).toBe(7);
});

it('stays as the athlete confirmed it: saved, reopened and checked, the week is still the moved one, and a later programme does not rewrite it',()=>{
 const first=appendAdaptivePlan(emptyAdaptiveLedger(),accepted(base),{today:'2026-12-28',confirmed:true});
 const saved=first.plans[0];
 expect(saved.liftAfterHardDay).toBe(true);
 // nothing new in the profile: it is the same profile the programme without the swap has
 expect(saved.profile).toEqual(createAdaptivePrescription(base).profile);
 expect(layout(saved)).toEqual(['wed training','fri easy','sun training']);
 // the stored profile is exactly what the schedule rules make of it, so the saved-copy check accepts it
 expect(normalizeSchedule(saved.profile)).toEqual(saved.profile);
 // saved to text and read back, as the phone does on reopening: the same programme, accepted by the saved-copy check
 const reopened=validateAdaptiveLedger(JSON.parse(JSON.stringify(first)));
 expect(reopened.plans[0]).toEqual(saved);
 // the week the athlete is shown comes from the saved programme: Friday is the easy visit, Sunday the lifting
 expect(adaptiveDay(reopened,'2027-01-01').session.stress).toBe('easy');
 expect(adaptiveDay(reopened,'2027-01-03').session.stress).not.toBe('easy');
 // a backup that holds it is accepted and gives the same programme back
 expect(validateAdaptiveBackup({schema:1,revision:1,ledger:JSON.parse(JSON.stringify(first))}).ledger.plans[0]).toEqual(saved);
 // the athlete trains on it: Wednesday's workout is started from the saved programme
 const trained=beginAdaptiveSession(reopened,'2026-12-30',{today:'2026-12-30',readiness:'G',cleared:true}),records=JSON.stringify(trained.sessions);
 expect(Object.values(trained.sessions)).toHaveLength(1);
 // a new programme later, this time without the move, leaves the first one and its workout record exactly as they were
 const before=JSON.stringify(reopened.plans[0]);
 const second=appendAdaptivePlan(trained,{...base,version:2,start:'2027-01-25'},{today:'2027-01-04',confirmed:true});
 expect(JSON.stringify(second.plans[0])).toBe(before);expect(JSON.stringify(second.sessions)).toBe(records);
 expect(second.plans[1].liftAfterHardDay).toBeUndefined();
 expect(layout(second.plans[1])).toEqual(['wed training','fri training','sun easy']);
 // dates before the new programme starts still come from the first one
 expect(adaptiveDay(second,'2027-01-22').session.stress).toBe('easy');
 expect(adaptiveDay(second,'2027-01-29').session.stress).not.toBe('easy');
 expect(validateAdaptiveLedger(JSON.parse(JSON.stringify(second))).plans).toHaveLength(2);
});

it('names the actual preceding hard day, not the final day in the programme week, and never extends the offer to four hard days',()=>{
 const raw=three(['tue','thu','sun'],['mon','wed','fri'],{minutes:30});
 const own=createAdaptivePrescription(raw),moved=createAdaptivePrescription(accepted(raw));
 expect(moved.liftAfterHardDay).toBe(true);
 expect(liftAfterHardDayOffer(raw,own)).toMatchObject({from:'wed',to:'fri'});
 expect(moved.warnings.at(-1)).toContain('Friday, after hard combat on Thursday');
 expect(moved.warnings.at(-1)).not.toContain('last hard');
 const four=three(['tue','thu','sat','sun'],['mon','wed','fri'],{minutes:30,combatMinutes:{tue:30,thu:30,sat:30,sun:30}});
 expect(createAdaptivePrescription(accepted(four))).toEqual(createAdaptivePrescription(four));
 expect(liftAfterHardDayOffer(four,createAdaptivePrescription(four))).toBeNull();
});

it('planned work is equal, but matched day-level readiness can reduce delivered work on either calendar',()=>{
 const own=createAdaptivePrescription(base),moved=createAdaptivePrescription(accepted(base));
 const squatSets=(p,amber)=>p.weeks.filter(w=>w.phase!=='recovery').flatMap(w=>w.sessions)
  .flatMap(s=>doseForReadiness(s,amber.includes(s.day)?'Y':'G',{equipment:full}).blocks)
  .filter(b=>['strength','accessory'].includes(b.kind)&&b.pattern==='squat'&&!b.unloaded).reduce((n,b)=>n+b.sets,0);
 for(const [amber,a,b] of [[[],36,36],[['fri'],27,36],[['sun'],36,27],[['fri','sun'],27,27]]){
  expect(squatSets(own,amber)).toBe(a);expect(squatSets(moved,amber)).toBe(b);
 }
});
