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
 for(const w of loading(p)){const rows=w.sessions.filter(s=>s.blocks.some(b=>b.intervals));expect(rows).toHaveLength(2);expect(rows.every(s=>s.blocks.find(b=>b.intervals).intervals.workSeconds===180)).toBe(true);expect(rows.every(s=>s.blocks.every(b=>!b.intervals||b.minutes===(b.intervals.count*b.intervals.workSeconds+(b.intervals.count-1)*b.intervals.restSeconds)/60))).toBe(true);}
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
 const p=createAdaptivePrescription(raw({priority:'strength',days:['tue','thu','sat'],minutes:60,equipment:[...all,'barbell-technique-ready'],combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:60,thu:60}}));
 const w=p.weeks[0],sat=w.sessions.find(s=>s.day==='sat'),count=id=>sat.blocks.find(b=>b.id===id)?.sets;
 expect(w.sessions.filter(s=>s.day!=='sat').every(s=>s.blocks.every(b=>['mobility','aerobic'].includes(b.kind)))).toBe(true);
 expect([count('trap-deadlift'),count('chest-row'),count('bench'),count('goblet')]).toEqual([3,3,3,2]);
 expect(sat.blocks.some(b=>b.id==='legcurl')).toBe(true);
 expect(sat.warnings.some(w=>w.includes('fits spare time')&&w.includes('seated leg curl'))).toBe(true);
 expect(sat.plannedMinutes).toBeLessThanOrEqual(60);
 for(const w of p.weeks)for(const s of w.sessions)expect(s.warnings.some(w=>/calf.*replaces.*squat/i.test(w))).toBe(false);
});
