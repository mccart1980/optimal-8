import {it,expect} from 'vitest';
import {createAdaptivePrescription,ADAPTIVE_CATALOG} from './adaptive-prescription-core.js';
import {exerciseAvailable} from './adaptive-catalog.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {adaptiveCoachingCue,adaptiveEffortLabel} from './adaptive-coaching-cues.js';
const start='2026-12-28';
const all=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','medball','wall','space','landing-ready','legcurl','neck-ready'];
const raw=(x={})=>({id:'fighter-depth',version:1,start,age:30,days:['mon','tue','thu','sat'],minutes:60,experience:'experienced',equipment:all,combat:{},priority:'power',...x});
const loading=p=>p.weeks.filter(w=>w.phase!=='recovery');
const blocks=w=>w.sessions.flatMap(s=>s.blocks);
it('trained power has distinct exposures, rotational work, quality reps and true time; no automatic jumps on unconfirmed landing skill',()=>{
 const p=createAdaptivePrescription(raw());
 for(const w of loading(p)){expect(w.sessions.filter(s=>s.blocks.some(b=>b.kind==='power'))).toHaveLength(2);expect(blocks(w).some(b=>b.id==='ball-rotation')).toBe(true);for(const b of blocks(w).filter(b=>b.kind==='power')){expect((b.reps[1]*b.sets)*(b.unilateral?2:1)).toBeLessThanOrEqual(24);expect(b.effort.method).toBe('quality');}}
 expect(focusDelivery(p).text).toMatch(/Actual explosive visits/);
 for(const x of [raw({equipment:all.filter(e=>e!=='landing-ready')}),raw({age:68}),raw({experience:'new'})])expect(createAdaptivePrescription(x).weeks.every(w=>blocks(w).every(b=>b.id!=='broad-jump'))).toBe(true);
 const busy=createAdaptivePrescription(raw({days:['mon','tue','thu','sat'],combat:{tue:'hard',thu:'hard'}}));for(const w of busy.weeks)for(const s of w.sessions.filter(s=>['mon','tue','thu'].includes(s.day)))expect(s.blocks.every(b=>b.kind!=='power')).toBe(true);
});
it('trained engine delivers two truly separate round-shaped controlled intervals with actual timing',()=>{
 const p=createAdaptivePrescription(raw({priority:'engine'}));
 for(const w of loading(p)){const rows=w.sessions.filter(s=>s.blocks.some(b=>b.intervals));expect(rows).toHaveLength(2);expect(rows.map(s=>s.blocks.find(b=>b.intervals).intervals.workSeconds).sort((a,b)=>a-b)).toEqual([180,240]);expect(rows.map(s=>s.blocks.find(b=>b.intervals).effort.target).sort((a,b)=>a-b)).toEqual([6,7]);expect(rows.every(s=>s.blocks.every(b=>!b.intervals||b.minutes===(b.intervals.count*b.intervals.workSeconds+(b.intervals.count-1)*b.intervals.restSeconds)/60))).toBe(true);}
 const constrained=createAdaptivePrescription(raw({priority:'engine',days:['mon','thu'],minutes:30}));expect(focusDelivery(constrained).limited).toBe(true);
 const indoors=createAdaptivePrescription(raw({priority:'engine',equipment:['space'],days:['mon','wed','fri'],minutes:45,experience:'new'}));expect(blocks(indoors.weeks[0]).some(b=>b.conditioningMode==='space')).toBe(true);expect(blocks(indoors.weeks[0]).filter(b=>b.intervals).every(b=>b.effort.ceiling<=6)).toBe(true);
});
it('actual limited kit pulling; never infer capability or equipment',()=>{
 for(const [equipment,id] of [[['dumbbells'],'thigh-row'],[['barbell','rack','bench-flat'],'barbell-row'],[['pullup','pullup-ready','space'],'pullup']]){
  const p=createAdaptivePrescription(raw({priority:'balanced',equipment,days:['mon','thu'],minutes:45}));expect(blocks(p.weeks[0]).some(b=>b.id===id)).toBe(true);
 }
 const p=createAdaptivePrescription(raw({priority:'balanced',equipment:['pullup','space'],days:['mon','thu'],minutes:45}));expect(blocks(p.weeks[0]).every(b=>b.id!=='pullup')).toBe(true);
});
it('trained physique exposes different direct work, and complete gear/combat examples retain safe coaching cues',()=>{
 const t=createAdaptivePrescription(raw({priority:'physique',days:['mon','tue','wed','fri','sat'],minutes:90,physiqueFocus:['upper','chest']}));
 const rows=blocks(t.weeks[4]);expect(rows.some(b=>b.id==='hammer')).toBe(true);expect(rows.some(b=>b.id==='lateral')).toBe(true);expect(rows.some(b=>b.id==='chest-fly')).toBe(true);expect(focusDelivery(t).stats).toMatch(/Direct exercise sets by pattern/);
 const lower=createAdaptivePrescription(raw({priority:'physique',days:['mon','tue','wed','fri','sat'],minutes:90,physiqueFocus:['lower']}));const low=blocks(lower.weeks[4]);expect(low.some(b=>b.id==='legcurl')).toBe(true);expect(low.some(b=>b.id==='rear-foot-split')).toBe(true);
 for(const p of [t,lower,createAdaptivePrescription(raw({priority:'balanced',days:['mon','tue','thu','sat'],minutes:90,combat:{wed:'light'}}))]){
  for(const w of p.weeks)for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(new Set(s.blocks.map(b=>b.id)).size).toBe(s.blocks.length);const first=s.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind));if(first>=0)expect(s.blocks.slice(first+1).every(b=>!b.sets)).toBe(true);for(const b of s.blocks){const ex=ADAPTIVE_CATALOG.find(e=>e.id===b.id);expect(exerciseAvailable(ex,p.equipment)).toBe(true);expect(adaptiveCoachingCue(b,ex).length).toBeGreaterThan(20);if(b.effort.method==='rir')expect(adaptiveEffortLabel(b)).toMatch(/more clean reps/);}}
 }
});

it('reports combat duration separately, reduces dense sport weeks rather than assuming same load, and distinguishes phase patterns',()=>{
 const c={mon:'moderate',wed:'moderate',fri:'moderate'},days=['mon','tue','wed','thu','fri','sat'];
 const brief=createAdaptivePrescription(raw({priority:'strength',days,combat:c,combatMinutes:{mon:30,wed:30,fri:30}}));
 const dense=createAdaptivePrescription(raw({priority:'strength',days,combat:c,combatMinutes:{mon:120,wed:120,fri:120}}));
 expect(dense.profile.combatMinutes.mon).toBe(120);
 expect(dense.weeks[0].sessions.filter(s=>s.kind==='mobility-recovery')).toHaveLength(4);
 expect(dense.weeks[0].sessions.every(s=>s.stress!=='hard')).toBe(true);
 expect(blocks(dense.weeks[0]).filter(b=>b.sets).length).toBeLessThanOrEqual(blocks(brief.weeks[0]).filter(b=>b.sets).length);
 const unknown=createAdaptivePrescription(raw({priority:'engine',combat:c}));
 expect(unknown.warnings.join(' ')).toMatch(/duration is unknown/);
 const novice=createAdaptivePrescription(raw({experience:'new',priority:'strength'})),trained=createAdaptivePrescription(raw({priority:'strength'}));
 expect(novice.weeks.filter(w=>w.phase==='recovery').map(w=>w.week)).toEqual([8]);expect(trained.weeks.filter(w=>w.phase==='recovery').map(w=>w.week)).toEqual([4,8]);
 expect(dense.weeks.filter(w=>w.phase==='recovery').map(w=>w.week)).toEqual([4,8,12]);
});

it('low-impact fast intent is an explicit capability, not an assumed novice jump or advanced power result',()=>{
 const p=createAdaptivePrescription(raw({priority:'power',experience:'new',equipment:['space','fast-stand-ready'],days:['mon','thu'],minutes:60}));
 expect(blocks(p.weeks[0]).some(b=>b.id==='quick-stand'&&b.techniqueOnly)).toBe(true);
 expect(focusDelivery(p)).toMatchObject({limited:true,text:expect.stringContaining('low-impact')});
 expect(blocks(p.weeks[0]).every(b=>b.id!=='broad-jump')).toBe(true);
});

it('does not call movement-speed practice an explosive visit or ask acceptance of a blocked zero-power goal',()=>{
 const low=createAdaptivePrescription(raw({priority:'power',experience:'new',equipment:['space','fast-stand-ready'],days:['mon','thu'],minutes:60}));
 expect(focusDelivery(low).text).toMatch(/Actual movement-speed practice visits/);
 expect(focusDelivery(low).text).not.toMatch(/Actual explosive visits/);
 const zero=createAdaptivePrescription(raw({priority:'power',experience:'new',equipment:['space'],days:['mon','thu'],minutes:30}));
 expect(focusDelivery(zero).text).toMatch(/No dedicated explosive power/);
 expect(focusDelivery(zero).text).not.toMatch(/knowingly accept/);
});

it('novice no-kit progression has actual rep stages without a forced harder exercise or weight',()=>{
 const p=createAdaptivePrescription(raw({priority:'balanced',experience:'new',equipment:[],days:['mon','thu'],minutes:45}));
 const rows=w=>blocks(w).filter(b=>b.unloaded);
 for(const [week,reps] of [[1,[6,8]],[5,[8,10]],[8,[6,8]],[9,[10,12]]]){
  const found=rows(p.weeks[week-1]);expect(found.length).toBeGreaterThan(0);expect(found.every(b=>JSON.stringify(b.reps)===JSON.stringify(reps)&&b.effort.method==='quality'&&b.effort.cue.includes('stay at the earlier range'))).toBe(true);
 }
 expect(p.weeks.flatMap(blocks).every(b=>!['back-squat','bench','barbell-row','rdl','pushup'].includes(b.id))).toBe(true);
 for(const week of p.weeks)for(const s of week.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 const older=createAdaptivePrescription(raw({age:70,priority:'balanced',experience:'new',equipment:[],days:['mon','thu'],minutes:45}));
 expect(older.weeks.flatMap(rows).every(b=>JSON.stringify(b.reps)==='[6,8]')).toBe(true);
});
it('trained balanced, engine and physique plans have a genuine later main-lift rep range without heavy automatic loading',()=>{
 for(const priority of ['balanced','engine','physique','power']){
  const p=createAdaptivePrescription(raw({priority,days:['mon','thu'],minutes:90,experience:'experienced'}));
  const bench=w=>blocks(w).find(b=>b.id==='bench'&&b.effort.method==='rir');
  const a=bench(p.weeks[0]),b=bench(p.weeks[4]),c=bench(p.weeks[8]);
  expect(a).toBeTruthy();expect(b).toBeTruthy();expect(c).toBeTruthy();
  expect(a.reps).toEqual([6,10]);expect(b.reps).toEqual([8,10]);expect(c.reps).toEqual([6,8]);
  expect(c.effort).toEqual(a.effort);expect(c.restSeconds).toBe(a.restSeconds);
  expect(p.weeks.flatMap(blocks).every(b=>b.loadingIntent!=='primary-strength')).toBe(true);
 }
});

it('fighter-specific work replaces surplus gym sets instead of raising volume simply because light boxing is present',()=>{
 const equipment=[...all,'neck-ready','legcurl','barbell-technique-ready'];
 const days=['mon','tue','thu','sat'],combat={mon:'light',wed:'light',fri:'light'},combatMinutes={mon:60,wed:60,fri:60};
 const dose=w=>blocks(w).filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+b.sets,0);
 for(const priority of ['balanced','strength','engine','power','physique']){
  const base=createAdaptivePrescription(raw({priority,days,minutes:60,equipment})),fighter=createAdaptivePrescription(raw({priority,days,minutes:60,equipment,combat,combatMinutes}));
  for(const w of fighter.weeks.filter(w=>w.phase!=='recovery')){
   expect(dose(w)).toBeLessThanOrEqual(dose(base.weeks[w.week-1]));
   for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(s.plannedMinutes).toBe(s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0));expect(new Set(s.blocks.map(b=>b.id)).size).toBe(s.blocks.length);
    if(s.blocks.some(b=>b.kind==='strength'))expect(s.blocks.some(b=>b.pattern==='trunk')).toBe(true);
    for(const b of s.blocks.filter(b=>b.id==='neck-gentle'))expect(b.sets).toBe(1);
   }
  }
  const warnings=fighter.weeks[0].sessions.flatMap(s=>s.warnings);
  if(priority!=='engine')expect(warnings.some(w=>w.startsWith('Fighter emphasis: one set'))).toBe(true);
  // Engine visits may already use all safe time for the selected emphasis.
  else expect(fighter.weeks[0].sessions.some(s=>s.blocks.some(b=>b.intervals))).toBe(true);
  expect(warnings.some(w=>/calf.*replaces.*squat/i.test(w))).toBe(false);
 }
});

it('preserves the sole remaining strength visit around hard sparring and spends safe spare time before any strength substitution',()=>{
 const p=createAdaptivePrescription(raw({priority:'strength',days:['tue','thu','sat'],minutes:60,equipment:[...all.filter(e=>e!=='neck-ready'),'barbell-technique-ready'],combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:60,thu:60}}));
 const w=p.weeks[0],sat=w.sessions.find(s=>s.day==='sat'),count=id=>sat.blocks.find(b=>b.id===id)?.sets;
 expect(w.sessions.filter(s=>s.day!=='sat').every(s=>s.blocks.every(b=>['mobility','aerobic'].includes(b.kind)))).toBe(true);
 expect([count('trap-deadlift'),count('chest-row'),count('bench'),count('goblet')]).toEqual([3,3,3,2]);
 // (owner's decision, 1 January 2027, 22:47: the throws trade) The one spare-time set of leg curls gives way to two sets of jumps; every main lift
 // keeps its sets (the line above), and the visit says so. In the recovery weeks nothing changes.
 expect(sat.blocks.some(b=>b.id==='legcurl')).toBe(false);expect(sat.blocks[0]).toMatchObject({kind:'power',sets:2});
 expect(sat.warnings.some(w=>/this visit gives up one set of [^,]*leg curl[^,]*\. Your main lift/i.test(w))).toBe(true);
 expect(sat.plannedMinutes).toBeLessThanOrEqual(60);
 for(const w of p.weeks)for(const s of w.sessions)expect(s.warnings.some(w=>/calf.*replaces.*squat/i.test(w))).toBe(false);
});

it('uses two full-rest non-ball quality sets on a compact trained visit where the minimum foundation still fits',()=>{
 const equipment=all.filter(x=>!['medball','wall'].includes(x));
 const p=createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:30,equipment}));
 const first=p.weeks[0].sessions.filter(s=>s.blocks.some(b=>b.kind==='power'));
 expect(first).toHaveLength(2);expect(first.every(s=>s.plannedMinutes<=30&&s.blocks.some(b=>b.id==='broad-jump'&&b.sets===2&&b.restSeconds>=90))).toBe(true);
 for(const s of first)expect(s.blocks.map(b=>b.pattern)).toEqual(expect.arrayContaining(['push','pull','trunk']));
 expect(first.every(s=>s.blocks.some(b=>['squat','hinge'].includes(b.pattern)&&!b.unloaded))).toBe(true);
 expect(focusDelivery(p).text).toMatch(/quality repetitions: 12/);
 const unconfirmed=createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:30,equipment:equipment.filter(x=>x!=='landing-ready')}));
 expect(unconfirmed.weeks.flatMap(blocks).some(b=>b.id==='broad-jump')).toBe(false);
 const adjacent=createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:30,equipment,combat:{tue:'hard'},combatMinutes:{tue:60}}));
 expect(adjacent.weeks.flatMap(w=>w.sessions.filter(s=>['mon','wed'].includes(s.day))).every(s=>s.blocks.every(b=>b.kind!=='power'))).toBe(true);
});

it('keeps high-volume experienced low-sport physique relief at about half the preceding actual resistance work without high intensity or forced time',()=>{
 const p=createAdaptivePrescription(raw({priority:'physique',days:['mon','tue','wed','thu','fri','sat'],minutes:90,experience:'experienced'}));
 const count=w=>blocks(w).filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+b.sets,0);
 for(const week of [4,8]){
  const before=p.weeks[week-2],relief=p.weeks[week-1];expect(relief.phase).toBe('recovery');expect(count(relief)).toBe(Math.round(count(before)/2));
  for(const s of relief.sessions){expect(s.stress).not.toBe('hard');expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(s.blocks.every(b=>!['power','interval'].includes(b.kind))).toBe(true);
   const prev=before.sessions.find(x=>x.day===s.day);
   for(const b of s.blocks.filter(b=>b.sets)){const prior=prev.blocks.find(x=>x.id===b.id);expect(prior).toBeTruthy();expect(b.sets).toBeLessThanOrEqual(prior.sets);expect(b.restSeconds).toBe(prior.restSeconds);expect(b.progression).toBe('hold');if(b.effort.method==='rir')expect(b.effort.min).toBe(4);}
  }
 }
 const hard=createAdaptivePrescription(raw({priority:'physique',days:['mon','tue','wed','thu','fri','sat'],minutes:90,experience:'experienced',combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:60,wed:60,fri:60}}));
 expect(hard.weeks.filter(w=>w.phase==='recovery').flatMap(blocks).every(b=>!['power','interval'].includes(b.kind))).toBe(true);
});

it('offers non-ball, non-jump coached light push press only to eligible experienced athletes, with full preparation and no automatic progression',()=>{
 const equipment=['barbell','rack','bench-flat','barbell-technique-ready','push-press-ready'];
 const p=createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:60,equipment}));
 const visits=p.weeks[0].sessions.filter(s=>s.blocks.some(b=>b.id==='light-push-press'));
 expect(visits).toHaveLength(2);expect(visits.every(s=>s.plannedMinutes<=60)).toBe(true);
 const press=visits[0].blocks.find(b=>b.id==='light-push-press');expect(press.sets).toBe(2);expect(press.reps).toEqual([3,3]);expect(press.restSeconds).toBeGreaterThanOrEqual(150);expect(press.rampPrep.reduce((n,r)=>n+r.seconds,0)).toBe(180);expect(press.progression).toBe('quality-only');expect(press.clip).toBeNull();
 expect(focusDelivery(p).text).toMatch(/quality repetitions: 12/);
 for(const x of [{experience:'new'},{experience:'some'},{age:70},{equipment:equipment.filter(x=>x!=='push-press-ready')},{equipment:equipment.filter(x=>x!=='barbell-technique-ready')}])expect(createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:60,equipment,...x})).weeks.flatMap(blocks).every(b=>b.id!=='light-push-press')).toBe(true);
 const hard=createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:60,equipment,combat:{tue:'hard'},combatMinutes:{tue:60}}));
 expect(hard.weeks.flatMap(w=>w.sessions.filter(s=>['mon','wed'].includes(s.day))).every(s=>s.blocks.every(b=>b.id!=='light-push-press'))).toBe(true);
 expect(p.weeks.filter(w=>w.phase==='recovery').flatMap(blocks).every(b=>b.id!=='light-push-press')).toBe(true);
});

it('uses two separated eligible power days with one known hard sparring day without relaxing its existing adjacency restriction',()=>{
 const equipment=['barbell','rack','bench-flat','barbell-technique-ready','push-press-ready'];
 const p=createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:60,equipment,combat:{sat:'hard'},combatMinutes:{sat:60}}));
 expect(p.weeks[0].sessions.filter(s=>s.blocks.some(b=>b.kind==='power')).map(s=>s.day)).toEqual(['mon','wed']);
 expect(p.weeks.flatMap(w=>w.sessions.filter(s=>s.day==='fri')).every(s=>s.blocks.every(b=>b.kind!=='power'))).toBe(true);
 const constrained=createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:60,equipment,combat:{tue:'hard',sat:'hard',thu:'moderate'},combatMinutes:{tue:60,sat:60,thu:30}}));
 expect(constrained.weeks.flatMap(blocks).every(b=>b.kind!=='power')).toBe(true);
 const unknown=createAdaptivePrescription(raw({priority:'power',days:['mon','wed','fri'],minutes:60,equipment,combat:{sat:'hard'}}));
 expect(unknown.weeks[0].sessions.filter(s=>s.blocks.some(b=>b.kind==='power')).length).toBeLessThanOrEqual(1);
});

it('advances a realistic compact novice balanced programme without losing complementary lower work or full rest',()=>{
 const p=createAdaptivePrescription(raw({priority:'balanced',days:['mon','thu'],minutes:45,experience:'new',equipment:['dumbbells','bench-adjustable','rings','bike','space']}));
 const count=w=>blocks(w).filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+b.sets,0);
 expect([count(p.weeks[0]),count(p.weeks[4]),count(p.weeks[8])]).toEqual([12,14,14]);
 for(const s of p.weeks[4].sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(45);expect(s.blocks.map(b=>b.pattern)).toEqual(expect.arrayContaining(['squat','hinge','push','pull','trunk']));expect(s.blocks.some(b=>b.kind==='aerobic'&&b.minutes===6)).toBe(true);}
 for(const s of p.weeks[8].sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(45);expect(s.blocks.filter(b=>b.kind==='strength'&&b.sets===2).every(b=>b.reps[0]===10&&b.reps[1]===12&&b.cue.includes('Never force extra reps'))).toBe(true);}
 const older=createAdaptivePrescription(raw({age:70,priority:'balanced',days:['mon','thu'],minutes:45,experience:'new',equipment:['dumbbells','bench-adjustable','rings','bike','space']}));
 expect(older.weeks[8].sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength'&&!b.unloaded).every(b=>b.reps[0]!==10)).toBe(true);
});

it('changes actual compact trained strength rep ranges by phase while preserving exercise and rest, and never prescribing a heavy max',()=>{
 const p=createAdaptivePrescription(raw({priority:'strength',days:['mon','thu'],minutes:30,experience:'experienced'}));
 const main=w=>blocks(w).find(b=>b.id==='back-squat');
 expect([main(p.weeks[0]).reps,main(p.weeks[4]).reps,main(p.weeks[8]).reps]).toEqual([[6,8],[7,9],[8,10]]);
 for(const w of p.weeks)for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(30);expect(s.blocks.every(b=>b.loadingIntent!=='primary-strength')).toBe(true);}
});

it('progresses only previously reviewed gentle neck hold duration in suitable trained low-sport fighters, at most two visits and never force pressure',()=>{
 const equipment=[...all,'barbell-technique-ready'];
 const rawCase=raw({priority:'balanced',experience:'experienced',equipment,combat:{mon:'light',wed:'light',fri:'light'},combatMinutes:{mon:30,wed:30,fri:30}});
 const p=createAdaptivePrescription(rawCase);
 for(const [week,seconds] of [[1,8],[5,12],[9,16]]){
  const found=blocks(p.weeks[week-1]).filter(b=>b.id==='neck-gentle');
  expect(found.length).toBeGreaterThanOrEqual(1);expect(found.length).toBeLessThanOrEqual(2);
  expect(found.every(b=>b.sets===1&&b.holdSeconds===seconds&&b.side==='four-directions'&&b.cue.includes('never increase pressure')&&b.effort.method==='quality')).toBe(true);
 }
 expect(p.weeks.filter(w=>w.phase==='recovery').flatMap(blocks).every(b=>b.id!=='neck-gentle')).toBe(true);
 const noReview=createAdaptivePrescription({...rawCase,equipment:equipment.filter(e=>e!=='neck-ready')});expect(noReview.weeks.flatMap(blocks).every(b=>b.id!=='neck-gentle')).toBe(true);
});

it('delivers a genuine lower-body physique emphasis for a suitable dumbbell-only trained 3x45 profile without deleting upper and trunk foundations',()=>{
 const rawCase=raw({priority:'physique',physiqueFocus:['lower'],days:['mon','wed','fri'],minutes:45,experience:'experienced',equipment:['dumbbells']});
 const p=createAdaptivePrescription(rawCase),first=p.weeks[0],lower=w=>blocks(w).filter(b=>['squat','hinge','legs'].includes(b.pattern)&&['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+b.sets,0),upper=w=>blocks(w).filter(b=>['push','pull','chest','shoulders','arms'].includes(b.pattern)&&['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+b.sets,0);
 expect([lower(first),upper(first)]).toEqual([16,10]);
 expect(first.sessions.find(s=>s.kind==='hypertrophy-support').plannedMinutes).toBe(41);
 expect(first.sessions.every(s=>s.plannedMinutes<=45&&s.blocks.some(b=>b.pattern==='push')&&s.blocks.some(b=>b.pattern==='pull')&&s.blocks.some(b=>b.pattern==='trunk'))).toBe(true);
 const support=first.sessions.find(s=>s.kind==='hypertrophy-support');expect(support.stress).toBe('moderate');expect(support.blocks.filter(b=>b.effort.method==='rir').every(b=>b.effort.min===3&&b.sets<=2)).toBe(true);
 expect(focusDelivery(p).stats).toMatch(/Lower movement sets: 16; upper movement sets: 10/);
 expect(p.weeks.filter(w=>w.phase!=='recovery').every(w=>lower(w)>upper(w))).toBe(true);
 const dense=createAdaptivePrescription({...rawCase,combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:60,wed:60,fri:60}});
 expect(dense.weeks.flatMap(w=>w.sessions).every(s=>!s.lowerFocus&&s.blocks.every(b=>!['strength','accessory','power','interval'].includes(b.kind)))).toBe(true);
});

it('restores the reviewed gentle neck exposure on a safe spare-time visit after hard sparring without sacrificing strength, and keeps the hard-day/recovery/clearance guards',()=>{
 const input=raw({priority:'strength',days:['tue','thu','sat'],minutes:90,equipment:[...all,'barbell-technique-ready'],combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:60,thu:60}});
 const p=createAdaptivePrescription(input);
 const short=createAdaptivePrescription({...input,minutes:60}).weeks[0].sessions.find(s=>s.day==='sat');
 expect(short.blocks.find(b=>b.id==='neck-gentle')).toMatchObject({sets:1,holdSeconds:8});
 expect(['trap-deadlift','chest-row','bench','goblet'].map(id=>short.blocks.find(b=>b.id===id).sets)).toEqual([3,3,3,2]);
 expect(short.plannedMinutes).toBeLessThanOrEqual(60);
 expect(short.blocks.some(b=>b.id==='legcurl')).toBe(false); // the confirmed neck takes its spare time; no main lift is displaced
 for(const w of loading(p)){
  const sat=w.sessions.find(s=>s.day==='sat'),neck=sat.blocks.find(b=>b.id==='neck-gentle');
  expect(neck).toMatchObject({sets:1,holdSeconds:8,side:'four-directions',effort:{method:'quality'}});
  expect(sat.blocks.filter(b=>['trap-deadlift','bench','chest-row'].includes(b.id)).every(b=>b.sets>=3)).toBe(true);
  expect(sat.plannedMinutes).toBeLessThanOrEqual(90);
  expect(sat.blocks.filter(b=>b.id==='neck-gentle')).toHaveLength(1);
  expect(w.sessions.filter(s=>s.day!=='sat').every(s=>s.blocks.every(b=>b.id!=='neck-gentle'))).toBe(true);
 }
 expect(p.weeks.filter(w=>w.phase==='recovery').flatMap(blocks).every(b=>b.id!=='neck-gentle')).toBe(true);
 for(const x of [{equipment:input.equipment.filter(e=>e!=='neck-ready')},{age:70},{experience:'new'},{combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:60,wed:60,fri:60}}]){
  const q=createAdaptivePrescription({...input,...x});expect(q.weeks.flatMap(blocks).every(b=>b.id!=='neck-gentle')).toBe(true);
 }
});

it('retains three later-phase broad-jump sets when they actually fit compact clear-space power sessions, before surplus strength',()=>{
 const p=createAdaptivePrescription(raw({priority:'power',days:['mon','thu'],minutes:30,equipment:['space','landing-ready']}));
 for(const [week,sets] of [[1,2],[5,3],[9,3]]){
  const w=p.weeks[week-1];expect(w.sessions).toHaveLength(2);
  for(const s of w.sessions){const b=s.blocks.find(b=>b.id==='broad-jump');expect(b.sets).toBe(sets);expect(b.restSeconds).toBe(90);expect(s.plannedMinutes).toBeLessThanOrEqual(30);expect(s.blocks[0].id).toBe('broad-jump');expect(s.blocks.some(b=>b.pattern==='trunk')).toBe(true);}
 }
 expect(p.weeks.filter(w=>w.phase==='recovery').flatMap(blocks).every(b=>b.kind!=='power')).toBe(true);
});
