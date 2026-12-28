import {describe,it,expect} from 'vitest';
import {createAdaptivePrescription,validateAdaptiveCatalogue,ADAPTIVE_CATALOG,suggestProgress,doseForReadiness} from './adaptive-prescription.js';
import {focusDelivery,powerDelivery} from './adaptive-focus-delivery.js';
import {WEEKDAYS,PRIORITIES} from './adaptive-schedule.js';
import {STUDIO_UNIFORM} from './studio-uniform.js';
const allGear=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space'];
const input=(override={})=>({id:'synthetic-athlete',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:45,priority:'balanced',experience:'some',equipment:allGear,combat:{},...override});
describe('adult adaptive programme: explicit prescription development',()=>{
 it('maps every catalogue name to a real library entry and each declared clip to the registered exercise',()=>{expect(validateAdaptiveCatalogue()).toBe(true);for(const e of ADAPTIVE_CATALOG)if(e.clip)expect(STUDIO_UNIFORM[e.clip]).toBeTruthy();});
 it('covers one to six gym days, five priorities, three experience levels, four durations, 12 weeks and recovery weeks',()=>{for(let n=1;n<=6;n++)for(const priority of PRIORITIES)for(const experience of ['new','some','experienced'])for(const minutes of [30,45,60,90]){const raw=input({days:WEEKDAYS.slice(0,n),priority,experience,minutes});const plan=createAdaptivePrescription(raw);expect(plan.weeks).toHaveLength(12);for(const [i,w] of plan.weeks.entries()){expect(w.sessions).toHaveLength(n);expect(w.sessions.map(s=>s.day)).toEqual(raw.days);for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(minutes);expect(new Set(s.blocks.map(b=>b.id)).size).toBe(s.blocks.length);expect(s.warmUpMinutes).toBeGreaterThanOrEqual(5);expect(s.coolDownMinutes).toBeGreaterThanOrEqual(3);if(w.phase==='recovery')expect(s.stress).not.toBe('hard');for(const b of s.blocks){if(b.sets)expect(b.restSeconds).toBeGreaterThanOrEqual(60);}}}}});
 it('retains lower, push and pull in a real 30 minute full-body slot with gym equipment',()=>{for(const experience of ['new','some','experienced'])for(const priority of PRIORITIES){const plan=createAdaptivePrescription(input({experience,priority,minutes:30}));for(const s of plan.weeks[0].sessions.filter(s=>s.kind.startsWith('full-body'))){const patterns=s.blocks.map(b=>b.pattern);expect(patterns.some(x=>['squat','hinge'].includes(x))).toBe(true);expect(patterns).toContain('push');expect(patterns).toContain('pull');}const weekly=plan.weeks[0].sessions.flatMap(s=>s.blocks.map(b=>b.pattern));expect(weekly).toEqual(expect.arrayContaining(['squat','hinge','push','pull']));}});
 it('uses honest missing-equipment warnings and limits hard-sparring-day gym work to recovery',()=>{const limited=createAdaptivePrescription(input({equipment:[],days:['mon','tue'],minutes:30,combat:{mon:'hard'}}));const mon=limited.weeks[0].sessions[0];expect(mon.stress).toBe('easy');expect(mon.blocks.every(b=>['aerobic','mobility'].includes(b.kind))).toBe(true);expect(limited.weeks[0].sessions[1].warnings.length).toBeGreaterThan(0);});
 it('priority and phase change actual prescriptions, not labels',()=>{const power=createAdaptivePrescription(input({priority:'power',days:['mon','thu','sat'],minutes:60}));expect(power.weeks[0].sessions.some(s=>s.blocks.some(b=>b.kind==='power'))).toBe(true);const engine=createAdaptivePrescription(input({priority:'engine',days:['mon','wed','fri','sun'],minutes:60}));expect(engine.weeks[0].sessions.some(s=>s.blocks.some(b=>b.intervals))).toBe(true);const twoEngine=createAdaptivePrescription(input({priority:'engine',days:['mon','thu'],minutes:45}));expect(twoEngine.weeks[0].sessions.every(s=>s.blocks.some(b=>['aerobic','interval'].includes(b.kind)))).toBe(true);expect(twoEngine.weeks[0].sessions.filter(s=>s.blocks.some(b=>b.intervals))).toHaveLength(1);const strength=createAdaptivePrescription(input({priority:'strength',experience:'experienced',minutes:60}));expect(strength.weeks[4].sessions.some(s=>s.blocks.some(b=>b.reps?.[1]===6))).toBe(true);});
 it('discloses when a novice power emphasis delivers no actual power, and verifies the supported alternative without adding unsafe work',()=>{
  const raw=input({age:31,experience:'new',priority:'power',minutes:{mon:30,thu:60},combat:{tue:'hard'},equipment:['space','dumbbells','bench-adjustable']});
  const limited=createAdaptivePrescription(raw),good=createAdaptivePrescription({...raw,equipment:[...raw.equipment,'medball','wall']});
  expect(powerDelivery(limited)).toMatchObject({limited:true,blocks:0,weeks:0});
  expect(limited.warnings).toContain(powerDelivery(limited).text);
  expect(powerDelivery(limited).text).toMatch(/medicine ball and a suitable wall/);
  expect(powerDelivery(good)).toMatchObject({limited:true,weeks:9,blocks:9});
  expect(powerDelivery(good).text).toMatch(/small introductory power dose/);
  expect(good.weeks[0].sessions.find(s=>s.day==='thu').blocks.some(b=>b.kind==='power')).toBe(true);
  for(const w of good.weeks)for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(raw.minutes[s.day]);if(s.day==='mon')expect(s.stress).not.toBe('hard');if(w.week%4===0)expect(s.blocks.some(b=>b.kind==='power')).toBe(false);}
  const congested=createAdaptivePrescription({...raw,equipment:[...raw.equipment,'medball','wall'],combat:{mon:'hard',thu:'hard'}});
  expect(powerDelivery(congested)).toMatchObject({limited:true,blocks:0});expect(powerDelivery(congested).text).toMatch(/available training time and workload/);
 });
 it('targets chest with actual chest work and never duplicates the same exercise ID in one session',()=>{const p=createAdaptivePrescription(input({priority:'physique',physiqueFocus:['chest'],minutes:90,experience:'some',days:['mon','wed','fri','sun']}));const blocks=p.weeks[4].sessions.flatMap(s=>s.blocks);expect(blocks.some(b=>b.id==='chest-fly')).toBe(true);expect(blocks.some(b=>b.id==='hammer')).toBe(true);for(const w of p.weeks)for(const s of w.sessions)expect(new Set(s.blocks.map(b=>b.id)).size).toBe(s.blocks.length);});
 it('rejects minors, invalid Monday, competition and medical hold instead of adapting past safety gates',()=>{for(const x of [{age:17},{start:'2026-12-29'},{competingSoon:true},{medicalHold:true}])expect(()=>createAdaptivePrescription(input(x))).toThrow();});
 it('reduces dose without mutating the versioned original, and holds illness/medical constraints',()=>{const plan=createAdaptivePrescription(input({priority:'power',minutes:60,experience:'experienced'})),s=plan.weeks[0].sessions[0],before=JSON.stringify(s);const reduced=doseForReadiness(s,'Y');expect(reduced.id).toBe(s.id);expect(reduced.blocks.every(b=>!['power','interval'].includes(b.kind))).toBe(true);expect(doseForReadiness(s,'R').blocks.every(b=>['mobility','aerobic'].includes(b.kind))).toBe(true);expect(doseForReadiness(s,'G',{medicalHold:true}).blocks).toEqual([]);expect(JSON.stringify(s)).toBe(before);});
 it('progresses only from completed same-exercise top-range sets with spare effort and a small increment',()=>{const b={id:'bench',progression:'double-progression',sets:3,reps:[4,6],effort:{min:2}};const logs=Array.from({length:3},()=>({exerciseId:'bench',completed:true,weight:80,reps:6,rir:2}));expect(suggestProgress(b,logs,{increment:2.5})).toEqual({kind:'increase',kg:82.5});expect(suggestProgress(b,logs,{readiness:'Y'})).toBeNull();expect(suggestProgress(b,logs.map(x=>({...x,rir:0})))).toEqual({kind:'hold',kg:80});expect(suggestProgress(b,logs.map(x=>({...x,exerciseId:'different'})))).toBeNull();});
});


describe('actual constrained emphasis audit corrections',()=>{
 const weekly=w=>{const b=w.sessions.flatMap(s=>s.blocks);return {strength:b.filter(x=>['strength','accessory'].includes(x.kind)).reduce((n,x)=>n+x.sets,0),easy:b.filter(x=>x.kind==='aerobic').reduce((n,x)=>n+x.minutes,0),intervalWork:b.filter(x=>x.intervals).reduce((n,x)=>n+x.intervals.count*x.intervals.workSeconds/60,0),power:b.filter(x=>x.kind==='power').reduce((n,x)=>n+x.sets,0)};};
 it('delivers actual conditioning in both 2x30 and 3x30 engine plans, keeps three foundational movement patterns and prescribed time/rest',()=>{
  for(const [days,expected] of [[['mon','thu'],{strength:5,easy:6,intervalWork:6,power:0}],[['mon','wed','fri'],{strength:6,easy:22,intervalWork:6,power:0}]]){
   const p=createAdaptivePrescription(input({days,minutes:30,experience:'experienced',priority:'engine'}));
   for(const w of p.weeks){if(w.phase!=='recovery')expect(weekly(w)).toEqual(expected);else{expect(weekly(w).intervalWork).toBe(0);expect(weekly(w).easy).toBeLessThanOrEqual(p.weeks[0].sessions.flatMap(s=>s.blocks).filter(b=>['aerobic','interval'].includes(b.kind)).reduce((n,b)=>n+b.minutes,0));expect(w.sessions.flatMap(s=>s.blocks).filter(b=>b.effort.method==='rir').every(b=>b.effort.min>=4&&b.progression==='hold')).toBe(true);}
    for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(30);expect(s.plannedMinutes).toBe(s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0));expect(s.warmUpMinutes).toBe(5);expect(s.coolDownMinutes).toBe(3);expect(s.setupBufferMinutes).toBe(2);
     if(s.kind.startsWith('full-body')){const patterns=s.blocks.map(b=>b.pattern);expect(patterns).toContain('push');expect(patterns).toContain('pull');expect(patterns.some(x=>['squat','hinge'].includes(x))).toBe(true);expect(s.blocks.some(b=>b.kind==='aerobic'&&b.minutes>=6||b.kind==='interval'&&b.minutes>=6)).toBe(true);expect(s.blocks.filter(b=>b.sets).every(b=>b.restSeconds>=60)).toBe(true);}
    }
   }
   expect(focusDelivery(p)).toMatchObject({limited:true,doseTier:'foundation'});expect(focusDelivery(p).stats).toContain(expected.easy+' min easy aerobic work');
  }
  const novice=createAdaptivePrescription(input({minutes:30,priority:'engine',experience:'new',equipment:['dumbbells','bench-adjustable','space','outdoor-route']}));
  expect(weekly(novice.weeks[0])).toEqual({strength:6,easy:6,intervalWork:4,power:0});expect(focusDelivery(novice).limited).toBe(true);
 });
 it('reports actual balanced/strength/physique deficits without inventing conditioning, movements or selected-area work',()=>{
  const missing=createAdaptivePrescription(input({priority:'balanced',experience:'new',minutes:30,equipment:[]}));
  expect(focusDelivery(missing)).toMatchObject({kind:'balanced',limited:true});expect(focusDelivery(missing).text).toMatch(/Foundational gym strength work is missing.*pull/);expect(focusDelivery(missing).stats).toMatch(/0 min easy aerobic work/);
  const strength=createAdaptivePrescription(input({priority:'strength',experience:'new',minutes:30,equipment:[]}));expect(focusDelivery(strength).limited).toBe(true);
  const physique=createAdaptivePrescription(input({priority:'physique',experience:'new',minutes:30,equipment:['dumbbells','bench-adjustable','space'],physiqueFocus:['core']}));expect(focusDelivery(physique).text).toMatch(/Direct trunk work: 2 sets per loading week/);expect(focusDelivery(physique).limited).toBe(false);
 });
 it('withholds all dedicated power on or adjacent to hard combat even if intended gym role was moderate',()=>{
  const combat={mon:'hard',wed:'hard',sat:'hard',fri:'moderate'},days=['mon','tue','thu','sat'];
  const plan=createAdaptivePrescription(input({priority:'power',days,experience:'experienced',equipment:allGear,minutes:60,combat}));
  expect(plan.weeks.every(w=>weekly(w).power===0)).toBe(true);expect(focusDelivery(plan).limited).toBe(true);
  expect(plan.weeks[0].sessions.some(s=>s.warnings.some(w=>w.includes('adjacent to hard combat')))).toBe(true);
  const manageable=createAdaptivePrescription(input({priority:'power',days:['mon','thu'],minutes:60,experience:'experienced',combat:{tue:'hard'},equipment:allGear}));
  expect(manageable.weeks[0].sessions.find(s=>s.day==='mon').blocks.some(b=>b.kind==='power')).toBe(false);expect(manageable.weeks[0].sessions.find(s=>s.day==='thu').blocks.some(b=>b.kind==='power')).toBe(true);
  for(const w of manageable.weeks)if(w.phase==='recovery')expect(weekly(w).power).toBe(0);
 });
 it('marks new recovery sets hold-only and refuses extra prior sets rather than comparing a subset',()=>{
  const p=createAdaptivePrescription(input({priority:'strength',minutes:60,experience:'experienced'}));
  for(const w of p.weeks.filter(w=>w.phase==='recovery'))for(const s of w.sessions)expect(s.blocks.filter(b=>b.sets&&b.effort.method==='rir').every(b=>b.progression==='hold')).toBe(true);
  const b=p.weeks[0].sessions[0].blocks.find(b=>b.progression==='double-progression');
  const log=Array.from({length:b.sets},()=>({exerciseId:b.id,completed:true,weight:80,reps:b.reps[1],rir:b.effort.min}));
  expect(suggestProgress(b,log,{increment:2.5})).toEqual({kind:'increase',kg:82.5});expect(suggestProgress(b,[...log,log[0]])).toBeNull();
  const r=p.weeks[3].sessions[0].blocks.find(x=>x.id===b.id);
  expect(suggestProgress(r,[log[0]])).toBeNull();
 });
});

it('preserves real full-body strength on the available Saturday when Tue and Thu are hard combat, and limits both sparring visits',()=>{
 const p=createAdaptivePrescription(input({days:['tue','thu','sat'],priority:'strength',experience:'experienced',minutes:60,combat:{tue:'hard',thu:'hard'}}));
 for(const w of p.weeks){
  const sat=w.sessions.find(s=>s.day==='sat');expect(sat.blocks.filter(b=>b.kind==='strength').map(b=>b.pattern)).toEqual(expect.arrayContaining(['squat','hinge','push','pull']));
  for(const s of w.sessions.filter(s=>s.day!=='sat'))expect(s.blocks.every(b=>['aerobic','mobility'].includes(b.kind))).toBe(true);
  expect(w.sessions.every(s=>s.plannedMinutes<=60)).toBe(true);
 }
});
it('acknowledges unavoidable sport load when every day is moderate combat; six gym days do not add hard work or disguise recovery',()=>{
 for(const priority of PRIORITIES){
  const p=createAdaptivePrescription(input({days:WEEKDAYS.slice(0,6),priority,experience:'experienced',minutes:60,combat:Object.fromEntries(WEEKDAYS.map(d=>[d,'moderate']))}));
  expect(p.warnings.some(w=>w.includes('no genuinely low-stress day'))).toBe(true);expect(focusDelivery(p).limited).toBe(true);
  for(const w of p.weeks){expect(w.sessions.every(s=>s.stress!=='hard'&&s.blocks.every(b=>!['power','interval'].includes(b.kind)))).toBe(true);expect(w.sessions.filter(s=>s.kind==='mobility-recovery'&&s.stress==='easy'&&s.blocks.every(b=>b.kind==='mobility'))).toHaveLength(4);const loaded=w.sessions.filter(s=>s.kind.startsWith('full-body'));expect(loaded).toHaveLength(2);expect(Math.abs(WEEKDAYS.indexOf(loaded[0].day)-WEEKDAYS.indexOf(loaded[1].day))).toBeGreaterThan(1);expect(loaded.flatMap(s=>s.blocks).filter(b=>b.effort.method==='rir').every(b=>b.sets<=2&&b.effort.min>=3&&b.progression==='hold')).toBe(true);}
 }
});
it('progresses lighter resistance via reps first and only a confirmed realistic increment, never a guessed 2.5kg',()=>{
 const b={id:'lateral',kind:'accessory',progression:'double-progression',sets:2,reps:[8,12],effort:{method:'rir',min:2}};
 const rows=(reps=12,weight=10,rir=3)=>Array.from({length:2},()=>({exerciseId:b.id,reps,weight,rir,completed:true}));
 expect(suggestProgress(b,rows(9))).toEqual({kind:'reps',kg:10,targetReps:10});
 expect(suggestProgress(b,rows())).toEqual({kind:'confirm-step',kg:10});
 expect(suggestProgress(b,rows(),{increment:2.5})).toEqual({kind:'repeat-top',kg:10});
 expect(suggestProgress(b,rows(),{increment:.5})).toEqual({kind:'increase',kg:10.5});
 expect(suggestProgress(b,rows(12,0))).toBeNull();
 expect(suggestProgress(b,rows(7),{increment:.5})).toEqual({kind:'hold',kg:10});
 expect(suggestProgress(b,rows(7),{previousHistory:rows(7),increment:.5})).toEqual({kind:'reduce',kg:9.5});
 expect(suggestProgress(b,rows(7),{previousHistory:rows(7)})).toEqual({kind:'review-easier',kg:null});
 expect(suggestProgress(b,rows(7),{previousHistory:rows(7,12)})).toEqual({kind:'hold',kg:10});
});
it('provides bodyweight rep and variant-review suggestions without inventing weight or assuming technique is proven',()=>{
 const b={id:'ring-row',progression:'double-progression',sets:2,reps:[6,10],effort:{method:'rir',min:3}};
 const rows=(reps=8,weight=0)=>Array.from({length:2},()=>({exerciseId:b.id,reps,weight,rir:3,completed:true}));
 expect(suggestProgress(b,rows())).toEqual({kind:'reps',kg:0,targetReps:9});
 expect(suggestProgress(b,rows(10),{increment:.5})).toEqual({kind:'quality-review',kg:null});
 expect(suggestProgress(b,rows(10,null))).toBeNull();
 const unloaded={id:'knee-pushup',unloaded:true,progression:'quality-only',sets:2,reps:[6,8],effort:{method:'quality'}};
 const unRows=(reps)=>Array.from({length:2},()=>({exerciseId:unloaded.id,reps,weight:null,rir:null,completed:true}));
 expect(suggestProgress(unloaded,unRows(6))).toEqual({kind:'quality-reps',kg:0,targetReps:7});
 expect(suggestProgress(unloaded,unRows(8))).toEqual({kind:'quality-review',kg:null});
 expect(suggestProgress({...unloaded,progression:'hold'},unRows(8))).toBeNull();
});

it('only offers a larger low-load trial after two comfortable matched top-range exposures, never heavy primary or amber',()=>{
 const block={id:'lateral',kind:'accessory',sets:2,reps:[10,12],effort:{method:'rir',min:2},progression:'double-progression'};
 const rows=(rir=4)=>Array.from({length:2},()=>({exerciseId:block.id,completed:true,reps:12,weight:20,rir}));
 expect(suggestProgress(block,rows(),{increment:2.5})).toEqual({kind:'repeat-top',kg:20});
 expect(suggestProgress(block,rows(3),{increment:2.5,previousHistory:rows()})).toEqual({kind:'review-step',kg:20,increment:2.5});
 expect(suggestProgress(block,rows(),{increment:2.5,previousHistory:rows()})).toEqual({kind:'trial-increase',kg:22.5,targetReps:10});
 expect(suggestProgress(block,rows(),{increment:5,previousHistory:rows()})).toEqual({kind:'review-step',kg:20,increment:5});
 expect(suggestProgress({...block,loadingIntent:'primary-strength'},rows(),{increment:2.5,previousHistory:rows()})).toEqual({kind:'review-step',kg:20,increment:2.5});
 expect(suggestProgress(block,rows(),{increment:2.5,previousHistory:rows(),readiness:'Y'})).toBeNull();
});

it('gives real 1–5kg confirmed-step paths while respecting time and reserve; never recommends a 20% jump',()=>{
 const b={id:'flat-db',kind:'strength',sets:2,reps:[8,10],effort:{method:'rir',min:2,max:3},progression:'double-progression',loadingIntent:'secondary-strength',setupSeconds:90,rampPrep:[{seconds:90}],restSeconds:120,minutes:7};
 const rows=(kg,reps,rir=2)=>Array.from({length:2},()=>({exerciseId:b.id,completed:true,reps,weight:kg,rir}));
 const progress=(kg,step,reps=10,rir=2,prior=rows(kg,reps,rir),block=b)=>suggestProgress(block,rows(kg,reps,rir),{increment:step,previousHistory:prior});
 expect(progress(20,2)).toEqual({kind:'trial-increase',kg:22,targetReps:8});
 expect(progress(20,2.5,10,3)).toEqual({kind:'bridge-reps',kg:20,targetReps:11});
 expect(progress(20,2.5,11,3)).toEqual({kind:'bridge-reps',kg:20,targetReps:12});
 expect(progress(20,2.5,12,2)).toEqual({kind:'trial-increase',kg:22.5,targetReps:8});
 expect(progress(10,2,10,3)).toEqual({kind:'bridge-reps',kg:10,targetReps:11});
 expect(progress(10,2,12,2)).toEqual({kind:'review-step',kg:10,increment:2});
 expect(progress(20,2.5,10,3,rows(20,10,3),{...b,minutes:6})).toEqual({kind:'review-step',kg:20,increment:2.5});
 expect(progress(20,2.5,10,3,rows(20,10,3),{...b,unilateral:true})).toEqual({kind:'review-step',kg:20,increment:2.5});
 expect(progress(20,2.5,10,1,rows(20,10,2))).toEqual({kind:'hold',kg:20});
 expect(progress(20,2.5,10,1)).toEqual({kind:'review-easier',kg:null});
 for(const step of [1,2,3,4,5])expect(['increase','trial-increase','review-step']).toContain(progress(20,step).kind);
 expect(progress(20,5).kg).toBe(20);
 for(const invalid of [0.011,0,-1,Infinity,51])expect(progress(20,invalid)).toEqual({kind:'confirm-step',kg:20});
 expect(suggestProgress(b,rows(20,10,3),{increment:2.5,previousHistory:rows(20,10,3),readiness:'Y'})).toBeNull();
});

it('offers a bounded same-load accessory rep bridge only with two matched reserve records and actual time; no large automatic trial',()=>{
 const b={id:'hammer',kind:'accessory',sets:2,reps:[10,12],effort:{method:'rir',min:2},progression:'double-progression',coarseBridge:true,minutes:7,setupSeconds:90,rampPrep:[{seconds:90}],restSeconds:60};
 const rows=(kg,reps,rir=3,id='hammer')=>Array.from({length:2},()=>({exerciseId:id,completed:true,reps,weight:kg,rir}));
 for(const [kg,increment] of [[10,2],[12,2],[20,5]]) {
  const data=rows(kg,14),p=suggestProgress(b,data,{increment,previousHistory:data});
  expect(p).toEqual({kind:'bridge-reps',kg,targetReps:15});
  expect(suggestProgress(b,rows(kg,18),{increment,previousHistory:rows(kg,18)})).toEqual({kind:'review-step',kg,increment});
  expect(suggestProgress({...b,coarseBridge:undefined},data,{increment,previousHistory:data})).toEqual({kind:'review-step',kg,increment});
  expect(suggestProgress({...b,minutes:5},data,{increment,previousHistory:data})).toEqual({kind:'review-step',kg,increment});
  expect(suggestProgress(b,data,{increment,previousHistory:rows(kg,14,2)})).toEqual({kind:'review-step',kg,increment});
  expect(suggestProgress(b,data,{increment,previousHistory:data,readiness:'Y'})).toBeNull();
 }
});
