// Cycle 10 (1 January 2027). THE SMALL STRENGTH DOSE ON A HARD SPARRING DAY, behind the athlete's own switch.
// Owner's decision of 1 January 2027, 13:18: "Yes, ask at set-up". First measured as a test version in Cycle 9.
// The switch is "sparring-day-strength" among the athlete's own choices, kept with the equipment like the others.
// Off, which is how every plan starts, nothing changes. On, one visit on a hard sparring day becomes a small dose.
// Invented athletes only. These tests hold the limits.
import {describe,expect,it} from 'vitest';
import {createAdaptivePrescription,doseForReadiness,SPARRING_DAY_NOTE,SPARRING_DAY_SWITCH} from './adaptive-prescription-core.js';
import {preferenceIds,equipmentIds,equipmentLabel,isChoiceId,nextPlanChoices} from './adaptive-catalog.js';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,savedDoseIsThePrescribedOne,sessionMetInFull} from './adaptive-ledger.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';

const ON=SPARRING_DAY_SWITCH,CLEAR='clear-day-support';
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const fighter={id:'c10-dose',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','thu'],minutes:45,priority:'strength',experience:'some',equipment:full,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
const make=createAdaptivePrescription,on=raw=>make({...raw,equipment:[...raw.equipment,ON]});
const strength=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength').reduce((n,b)=>n+b.sets,0);
const liftsOnAHardDay=(p,combat)=>p.weeks.some(w=>w.sessions.some(s=>combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength')));

describe('the switch is the athlete\u2019s own choice, asked at set-up',()=>{
 it('is one of the choices set-up lists, with plain words, and is carried into the next plan',()=>{
  expect(ON).toBe('sparring-day-strength');
  expect(preferenceIds).toContain(ON);expect(equipmentIds).toContain(ON);expect(isChoiceId(ON)).toBe(true);
  expect(equipmentLabel(ON)).toBe('A hard sparring day is my only gym day: give me a small strength dose on it (up to two easy sets each of a leg lift, a press and a pull)');
  expect(nextPlanChoices([...full,ON])).toContain(ON);
 });
 it('off, which is how every plan starts: no lifting on a hard sparring day, and the note is nowhere',()=>{
  const own=make(fighter);
  expect(liftsOnAHardDay(own,fighter.combat)).toBe(false);
  expect(own.weeks.flatMap(w=>w.sessions).some(s=>s.warnings.includes(SPARRING_DAY_NOTE))).toBe(false);
  expect(fighter.equipment).not.toContain(ON);
 });
});

describe('on: one small dose, and nothing else moves',()=>{
 it('turns the sparring-day visit into one leg lift, one press and one pull, two sets each at most, and changes no other visit',()=>{
  const own=make(fighter),p=on(fighter);
  expect(liftsOnAHardDay(p,fighter.combat)).toBe(true);
  // the profile is the same athlete: only the list of their own choices differs
  expect({...p.profile,equipment:null}).toEqual({...own.profile,equipment:null});
  p.weeks.forEach((w,i)=>{expect(w.sessions.find(s=>s.day==='mon')).toEqual(own.weeks[i].sessions.find(s=>s.day==='mon'));if(w.phase==='recovery'){expect(w).toEqual(own.weeks[i]);return;}
   const s=w.sessions.find(x=>x.day==='thu'),lifts=s.blocks.filter(b=>b.kind==='strength');
   expect(lifts.map(b=>b.pattern).sort()).toEqual(['hinge','pull','push']);
   expect(lifts.every(b=>b.sets<=2&&b.effort.method==='rir'&&b.effort.min>=3&&b.reps[1]>=8&&b.loadingIntent!=='primary-strength')).toBe(true);
   expect(s.blocks.some(b=>['power','interval'].includes(b.kind))).toBe(false);
   expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
   expect(s.warnings).toContain(SPARRING_DAY_NOTE);expect(SPARRING_DAY_NOTE).toMatch(/at least six hours/);expect(SPARRING_DAY_NOTE).toMatch(/because you chose this option/);
   // a red morning takes the lifting out; an amber morning still fits the visit
   expect(doseForReadiness(s,'R',{equipment:full}).blocks.every(b=>!b.sets)).toBe(true);
   expect(doseForReadiness(s,'Y',{equipment:full}).plannedMinutes).toBeLessThanOrEqual(s.minutes);
  });
 });
 it('never lets the week hold more strength than the same athlete with no sparring',()=>{
  for(const minutes of [30,45,60])for(const equipment of [full,['dumbbells','space','outdoor-route'],['space','outdoor-route']])for(const days of [['mon','thu'],['tue','thu'],['tue','sat']]){
   const raw={...fighter,minutes,equipment,days},p=on(raw),free=make({...raw,combat:{},combatMinutes:{}});
   p.weeks.forEach((w,i)=>{if(w.phase!=='recovery'&&free.weeks[i].phase===w.phase)expect(strength(w)).toBeLessThanOrEqual(strength(free.weeks[i]));});
  }
 });
 it('does nothing for a new or older athlete, two hard days running, a near-daily combat week, unknown combat length, or a week with no visit on a hard day',()=>{
  for(const change of [{experience:'new'},{age:66},{combat:{wed:'hard',thu:'hard'},combatMinutes:{wed:90,thu:90}},{combat:{mon:'hard',tue:'hard',wed:'moderate',thu:'hard',fri:'moderate',sat:'hard'},combatMinutes:{mon:90,tue:90,wed:60,thu:90,fri:60,sat:90}},{combatMinutes:{}},{days:['mon','sat']}]){
   const raw={...fighter,...change},a=on(raw),b=make(raw);
   expect(a.weeks,JSON.stringify(change)).toEqual(b.weeks);
  }
 });
 it('with the clear-day switch on as well: the dose counts those sets, the week still stays at or under the no-sparring plan, and no other visit changes',()=>{
  for(const raw of [{...fighter,days:['mon','thu','sat'],minutes:90,priority:'balanced',experience:'experienced',combat:{thu:'hard'},combatMinutes:{thu:90}},{...fighter,days:['mon','thu','sat'],minutes:60,combat:{thu:'hard'},combatMinutes:{thu:90}},fighter]){
   const c=make({...raw,equipment:[...raw.equipment,CLEAR]}),both=make({...raw,equipment:[...raw.equipment,CLEAR,ON]}),free=make({...raw,equipment:[...raw.equipment,CLEAR],combat:{},combatMinutes:{}});
   both.weeks.forEach((w,i)=>{
    w.sessions.forEach((s,j)=>{const doseDay=raw.combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength');
     if(!doseDay)expect(s).toEqual(c.weeks[i].sessions[j]);
     else{expect(s.blocks.filter(b=>b.kind==='strength').every(b=>b.sets<=2)).toBe(true);expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);}});
    if(w.phase!=='recovery'&&free.weeks[i].phase===w.phase&&w.sessions.some(s=>raw.combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength')))expect(strength(w)).toBeLessThanOrEqual(strength(free.weeks[i]));
   });
  }
 });
});

describe('the switch and the saved record',()=>{
 const plus=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 // do one day exactly as prescribed, at 40 kg
 const train=(l,date,readiness='G')=>{
  let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
  for(const b of rec.dose.blocks){
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
   else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:40,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
   else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
  }
  return completeAdaptiveSession(out,id);
 };
 const week=(l,monday)=>{const out=[];for(let d=monday;d<plus(monday,7);d=plus(d,1)){const s=adaptiveDay(l,d).session;if(s)out.push(s);}return out;};
 const start=fighter.start,w2=plus(start,7),w3=plus(start,14);
 // week 1 with the switch off, trained clean; the switch turned on from week 2, trained; off again from week 3
 const v1=appendAdaptivePlan(emptyAdaptiveLedger(),fighter,{today:start,confirmed:true});
 let afterWeek1=v1;for(const s of week(v1,start))afterWeek1=train(afterWeek1,s.date);
 const v2=appendAdaptivePlan(afterWeek1,{...fighter,version:2,start:w2,equipment:[...full,ON]},{today:week(v1,start).at(-1).date,confirmed:true});
 let afterWeek2=v2;for(const s of week(v2,w2))afterWeek2=train(afterWeek2,s.date);
 const v3=appendAdaptivePlan(afterWeek2,{...fighter,version:3,start:w3,equipment:nextPlanChoices([...full,ON]).filter(e=>e!==ON)},{today:week(v2,w2).at(-1).date,confirmed:true});
 it('turning it on makes a new version from a later Monday and never reaches back',()=>{
  const thu1=week(v2,start).find(s=>s.day==='thu'),thu2=week(v2,w2).find(s=>s.day==='thu');
  expect(thu1.blocks.some(b=>b.kind==='strength')).toBe(false);          // week 1 is still the plan it was trained under
  expect(thu2.blocks.filter(b=>b.kind==='strength').length).toBeGreaterThanOrEqual(2);expect(thu2.warnings).toContain(SPARRING_DAY_NOTE);
  for(const r of Object.values(afterWeek1.sessions))expect(v2.sessions[r.id]).toEqual(r);     // saved sessions untouched
  for(const r of Object.values(afterWeek1.sessions)){expect(savedDoseIsThePrescribedOne(v2,r)).toBe(true);expect(sessionMetInFull(r)).toBe(true);}
 });
 it('the dose day is trained, saved and trusted like any other; the record passes the backup check',()=>{
  const rec=Object.values(afterWeek2.sessions).find(r=>r.date===week(v2,w2).find(s=>s.day==='thu').date);
  expect(rec.status).toBe('completed');expect(rec.dose.blocks.filter(b=>b.kind==='strength').every(b=>b.sets<=2)).toBe(true);
  expect(savedDoseIsThePrescribedOne(afterWeek2,rec)).toBe(true);expect(sessionMetInFull(rec)).toBe(true);
  expect(()=>validateAdaptiveLedger(JSON.parse(JSON.stringify(afterWeek2)))).not.toThrow();
 });
 it('turning it off again: from the next Monday the hard-day visit is the easy one again, and what was trained stays',()=>{
  const thu3=week(v3,w3).find(s=>s.day==='thu');
  expect(thu3.blocks.some(b=>b.kind==='strength')).toBe(false);expect(thu3.warnings).not.toContain(SPARRING_DAY_NOTE);
  for(const r of Object.values(afterWeek2.sessions)){expect(v3.sessions[r.id]).toEqual(r);expect(savedDoseIsThePrescribedOne(v3,r)).toBe(true);}
  expect(()=>validateAdaptiveLedger(JSON.parse(JSON.stringify(v3)))).not.toThrow();
 });
 it('an amber morning eases the dose and a red morning removes the lifting, as for any other visit',()=>{
  const thu=week(v2,w2).find(s=>s.day==='thu').date;
  const amber=beginAdaptiveSession(v2,thu,{today:thu,readiness:'Y',cleared:true});
  const a=Object.values(amber.sessions).find(r=>r.date===thu);expect(a.dose.actualDose).toBe('reduced');expect(a.dose.blocks.filter(b=>b.kind==='strength').every(b=>b.sets<=2)).toBe(true);
  const red=doseForReadiness(week(v2,w2).find(s=>s.day==='thu'),'R',{equipment:[...full,ON]});expect(red.blocks.every(b=>!b.sets)).toBe(true);
 });
});
