import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgression,adaptiveProgressionAdvice,GUIDE_RECOVERY_SHARE} from './adaptive-ledger.js';

/* Cycle 10 guides. Invented athletes. A guide is a plain repeat after rest, a ceiling for a recovery week, or a way to
   find a first weight. It is never progression, and it never appears where a set failed or a symptom was recorded. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const fresh=(o={})=>appendAdaptivePlan(emptyAdaptiveLedger(),{id:'cycle10',version:1,start,age:30,days:['mon','wed','fri','sat'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{},...o},{today:start,confirmed:true});
const sig=b=>JSON.stringify([b.sets,b.reps,b.restSeconds,b.effort,b.loadingIntent,b.progression]);
/* do one day. kg(b) gives the weight for a lift; readiness and stop change the day. */
const train=(l,date,{kg=()=>40,readiness='G',stop=null,reps=b=>b.reps[1],spare=2}={})=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
 for(const b of rec.dose.blocks){
  if(stop&&b.id===stop.at){return stopAdaptiveSession(out,id,stop.why);}
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg(b),reps:b.reps?reps(b):null,rir:b.effort?.method==='rir'?b.effort.min+spare:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
  else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});   // (round 6) timed work for its full minutes: a session must be done in full to be built on
 }
 return completeAdaptiveSession(out,id);
};
const sessions=l=>l.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase})));
const withLift=(l,id)=>sessions(l).filter(s=>s.blocks.some(b=>b.id===id));
const ask=(l,date,id,opts={})=>{const b=adaptiveDay(l,date).session.blocks.find(x=>x.id===id);return {advice:adaptiveProgressionAdvice(l,id,date,b,{readiness:'G',increment:2.5,...opts}),number:adaptiveProgression(l,id,date,b,{readiness:'G',increment:2.5,...opts}),block:b};};
/* a lift that comes round twice a week at two different prescriptions, in a normal week */
const twoDose=l=>{const week=l.plans[0].weeks[0];for(const s of week.sessions)for(const b of s.blocks){if(b.unloaded||b.effort?.method!=='rir'||b.progression!=='double-progression')continue;const other=week.sessions.find(x=>x!==s&&x.blocks.some(y=>y.id===b.id&&sig(y)!==sig(b)));if(other)return b.id;}return null;};

describe('the first time a loaded lift is done',()=>{
 it('gives the day\u2019s reps and reserve and a way to find the weight, and never a weight',()=>{
  const l=fresh(),day=sessions(l)[0],loaded=day.blocks.filter(b=>!b.unloaded&&b.effort?.method==='rir'&&b.progression==='double-progression');expect(loaded.length).toBeGreaterThan(1);
  for(const b of loaded){const {advice,number}=ask(l,day.date,b.id);expect(number).toBeNull();expect(advice.suggestion).toBeNull();expect(advice.context).toBe('first-record');
   expect(advice.guide).toEqual({kind:'calibrate',reps:b.reps,reserve:[b.effort.min,b.effort.max]});expect('kg' in advice.guide).toBe(false);}
 });
 it('says nothing extra for a bodyweight lift, or on an amber or red day',()=>{
  const l=fresh(),day=sessions(l)[0];
  for(const b of day.blocks.filter(b=>b.unloaded))expect(ask(l,day.date,b.id).advice.guide).toBeUndefined();
  const b=day.blocks.find(b=>!b.unloaded&&b.effort?.method==='rir');
  for(const readiness of ['Y','R'])expect(adaptiveProgressionAdvice(l,b.id,day.date,b,{readiness}).guide).toBeUndefined();
 });
});

describe('a plain repeat after rest',()=>{
 it('one missed session of the lift\u2019s other prescription: the last clean session of today\u2019s prescription may be repeated, same weight, no more reps',()=>{
  let l=fresh();const id=twoDose(l);expect(id).toBeTruthy();
  const ds=withLift(l,id).filter(s=>s.phase!=='recovery'),[a,b,c]=ds;expect(sig(a.blocks.find(x=>x.id===id))).not.toBe(sig(b.blocks.find(x=>x.id===id)));expect(sig(a.blocks.find(x=>x.id===id))).toBe(sig(c.blocks.find(x=>x.id===id)));
  const onlyA=train(l,a.date,{kg:()=>60});   /* b is missed; every other session in between is done */
  l=onlyA;for(const s of sessions(l).filter(s=>s.date>a.date&&s.date<c.date&&s.date!==b.date))l=train(l,s.date,{kg:()=>60});
  const {advice,number,block}=ask(l,c.date,id);
  expect(number).toBeNull();expect(advice.suggestion).toBeNull();expect(advice.context).toBe('missing-log');
  expect(advice.guide).toEqual({kind:'return-repeat',kg:60,targetReps:block.reps[1],benchmarkDate:a.date,benchmarkKg:60,gaps:1});
  // (round 6) with every other session in between left unlogged as well, more were missed than the cap allows: no weight
  if(sessions(onlyA).filter(s=>s.date>a.date&&s.date<c.date&&s.phase!=='recovery').length>2)expect(ask(onlyA,c.date,id).advice.guide).toBeUndefined();
 });
 it('with nothing missed the ordinary rules speak and there is no guide',()=>{
  let l=fresh();const id=twoDose(l),[a,b,c]=withLift(l,id).filter(s=>s.phase!=='recovery');
  l=train(l,a.date,{kg:()=>60});l=train(l,b.date,{kg:()=>60});
  const {advice}=ask(l,c.date,id);expect(advice.suggestion).not.toBeNull();expect(advice.guide).toBeUndefined();
 });
 it('never after an eased day, a session cut short, pain, illness or a red day; never after a failed set',()=>{
  const base=fresh(),id=twoDose(base),[a,b,c]=withLift(base,id).filter(s=>s.phase!=='recovery'),first=train(base,a.date,{kg:()=>60});
  const firstOther=b.blocks.find(x=>x.id!==id&&x.sets)?.id;
  const cases={amber:train(first,b.date,{kg:()=>50,readiness:'Y'}),red:train(first,b.date,{readiness:'R'}),
   pain:train(first,b.date,{kg:()=>60,stop:{at:b.blocks[b.blocks.length-1].id,why:'pain'}}),illness:train(first,b.date,{kg:()=>60,stop:{at:b.blocks[b.blocks.length-1].id,why:'illness'}}),
   time:train(first,b.date,{kg:()=>60,stop:{at:b.blocks[b.blocks.length-1].id,why:'time'}}),
   failed:train(first,b.date,{kg:()=>60,reps:x=>x.id===id?x.reps[0]-1:x.reps[1]}),noReserve:train(first,b.date,{kg:()=>60,spare:-1})};
  expect(firstOther).toBeTruthy();
  // Never the plain repeat, and never a number. (1 January 2027, 22:10) After a valid amber day, or a session cut short
  // after the lift was finished, with other sessions missed as well, the clean weight is now shown as a limit (the
  // limit's fourth part). After pain, illness, a red day or a failed set: still nothing at all.
  const seen={};
  for(const [name,l] of Object.entries(cases)){const {advice,number}=ask(l,c.date,id);expect(number,name).toBeNull();expect(advice.suggestion,name).toBeNull();expect(advice.guide?.kind,name).not.toBe('return-repeat');seen[name]=advice.guide?.kind??null;
   if(advice.guide)expect(advice.guide,name).toMatchObject({kind:'limit-after-eased-and-rest',kg:60,benchmarkKg:60});}
  expect(seen).toEqual({amber:'limit-after-eased-and-rest',red:null,pain:null,illness:null,time:seen.time,failed:null,noReserve:null});
  expect([null,'limit-after-eased-and-rest']).toContain(seen.time);
  /* Round 4. The amber day here was the lift's OTHER prescription, so the app says nothing (the loop above). The strict
     form the app does give, the broader measure-only form, and the attempts to break both, are in
     adaptive-cycle10-amber-return.test.js.
     Round 5. In this history only two days were trained: every other scheduled session in between was missed. So even
     a measuring script that asks for the broader form never gets that return: it gets what the app gives, no more. */
  for(const name of ['amber','red','pain','illness','time','failed','noReserve']){const g=ask(cases[name],c.date,id,{measureAmberReturn:'any'}).advice.guide;expect(g?.kind,name).not.toBe('return-repeat-amber');expect(g?.measureOnly,name).toBeUndefined();expect(g?.kind??null,name).toBe(seen[name]);}
 });
 it('a second missed normal-week session ends it',()=>{
  let l=fresh();const id=twoDose(l),ds=withLift(l,id).filter(s=>s.phase!=='recovery'),a=ds[0],later=ds.slice(1).filter(s=>sig(s.blocks.find(x=>x.id===id))===sig(a.blocks.find(x=>x.id===id)));
  l=train(l,a.date,{kg:()=>60});
  /* a is two exposures of this prescription back: both exposures in between are missed, and so is the other prescription twice */
  const {advice}=ask(l,later[1].date,id);expect(advice.suggestion).toBeNull();expect(advice.guide).toBeUndefined();
 });
});

describe('the lift in a planned recovery week',()=>{
 const upTo=(l,date,kg)=>{for(const s of sessions(l).filter(x=>x.date<date))l=train(l,s.date,{kg});return l;};
 it('a ceiling a tenth under the last clean full session, for no more reps, on the recovery week\u2019s own sets and reserve',()=>{
  const plan=fresh({priority:'balanced',experience:'some'}),rec=sessions(plan).find(s=>s.phase==='recovery'&&s.blocks.some(b=>!b.unloaded&&b.effort?.method==='rir'));expect(rec).toBeTruthy();
  const l=upTo(plan,rec.date,()=>60);let seen=0;
  for(const b of rec.blocks.filter(b=>!b.unloaded&&b.effort?.method==='rir'&&Array.isArray(b.reps))){
   const {advice,number}=ask(l,rec.date,b.id);expect(b.progression).toBe('hold');expect(number).toBeNull();expect(advice.suggestion).toBeNull();
   const g=advice.guide;if(!g)continue;seen++;
   expect(g.kind).toBe('recovery-load');expect(g.benchmarkKg).toBe(60);expect(g.kg).toBe(54);expect(g.kg).toBeLessThanOrEqual(60*GUIDE_RECOVERY_SHARE);
   expect(g.targetReps).toBeLessThanOrEqual(b.reps[1]);expect(g.targetReps).toBeGreaterThanOrEqual(b.reps[0]);expect(g.benchmarkDate<rec.date).toBe(true);
  }
  expect(seen).toBeGreaterThan(1);
 });
 it('a heavy low-rep weight is never stretched to the recovery week\u2019s higher reps',()=>{
  const plan=fresh(),weeks=plan.plans[0].weeks,second=weeks.filter(w=>w.phase==='recovery')[1],rec=second.sessions.find(s=>s.blocks.some(b=>b.id==='back-squat'));
  const heavy=sessions(plan).filter(s=>s.date<rec.date&&s.blocks.some(b=>b.id==='back-squat'&&b.loadingIntent==='primary-strength'&&b.reps[0]<6));expect(heavy.length).toBeGreaterThan(0);
  /* every back squat before it is logged at the bottom of its range: the heavy days at under six reps, short of the recovery week's six to ten */
  let l=plan;for(const s of sessions(plan).filter(x=>x.date<rec.date))l=train(l,s.date,{kg:b=>b.loadingIntent==='primary-strength'?100:70,reps:b=>b.reps[0]});
  const b=rec.blocks.find(x=>x.id==='back-squat'),g=ask(l,rec.date,'back-squat').advice.guide;
  expect(b.reps[0]).toBe(6);expect(g.kind).toBe('recovery-load');expect(g.benchmarkKg).toBe(70);expect(g.kg).toBe(63);expect(g.targetReps).toBeGreaterThanOrEqual(b.reps[0]);
  /* with only the heavy days logged there is nothing to go by */
  let only=plan;for(const s of heavy)only=train(only,s.date,{kg:()=>100,reps:x=>x.reps[0]});
  expect(ask(only,rec.date,'back-squat').advice.guide).toBeUndefined();
 });
 it('not on an amber day, and not after a red day or a failed set',()=>{
  const plan=fresh({priority:'balanced',experience:'some'}),rec=sessions(plan).find(s=>s.phase==='recovery'&&s.blocks.some(b=>!b.unloaded&&b.effort?.method==='rir')),b=rec.blocks.find(x=>!x.unloaded&&x.effort?.method==='rir');
  const before=sessions(plan).filter(s=>s.date<rec.date),last=before[before.length-1];
  let clean=plan;for(const s of before)clean=train(clean,s.date,{kg:()=>60});
  expect(adaptiveProgressionAdvice(clean,b.id,rec.date,b,{readiness:'Y'}).guide).toBeUndefined();
  let red=plan;for(const s of before)red=train(red,s.date,s===last?{readiness:'R'}:{kg:()=>60});
  expect(ask(red,rec.date,b.id).advice.guide).toBeUndefined();
  const lastWith=[...before].reverse().find(s=>s.blocks.some(x=>x.id===b.id));
  let failed=plan;for(const s of before)failed=train(failed,s.date,{kg:()=>60,reps:x=>s===lastWith&&x.id===b.id?x.reps[0]-1:x.reps[1]});
  expect(ask(failed,rec.date,b.id).advice.guide).toBeUndefined();
 });
});

describe('a missed recovery week is rest',()=>{
 it('coming back after it, the last clean full session may be repeated; the app does not hand out a lighter weight',()=>{
  const plan=fresh({priority:'balanced',experience:'some'}),all=sessions(plan),recWeek=plan.plans[0].weeks.find(w=>w.phase==='recovery'),firstRec=recWeek.sessions[0].date;
  let l=plan;for(const s of all.filter(x=>x.date<firstRec))l=train(l,s.date,{kg:()=>60});
  const after=all.filter(s=>s.date>recWeek.sessions[recWeek.sessions.length-1].date&&s.phase!=='recovery')[0];let seen=0;
  for(const b of after.blocks.filter(b=>!b.unloaded&&b.effort?.method==='rir'&&b.progression==='double-progression')){
   const {advice}=ask(l,after.date,b.id);if(advice.suggestion||!advice.guide)continue;seen++;
   expect(advice.guide.kind).toBe('return-repeat');expect(advice.guide.kg).toBe(60);expect(advice.guide.benchmarkKg).toBe(60);
  }
  expect(seen).toBeGreaterThan(0);
 });
});
