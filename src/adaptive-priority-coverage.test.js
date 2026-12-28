import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {ADAPTIVE_CATALOG,exerciseAvailable} from './adaptive-catalog.js';
const equipment=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space','landing-ready','fast-stand-ready'];
const raw=x=>({id:'coverage',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:60,priority:'power',experience:'experienced',equipment,combat:{},...x});
const loading=p=>p.weeks.filter(w=>w.phase!=='recovery');
const check=p=>{for(const w of p.weeks)for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(s.plannedMinutes).toBe(s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0));for(const b of s.blocks){expect(exerciseAvailable(ADAPTIVE_CATALOG.find(e=>e.id===b.id),p.equipment)).toBe(true);if(b.sets)expect(b.restSeconds).toBeGreaterThanOrEqual(60);}const i=s.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind));if(i>=0)expect(s.blocks.slice(i).every(b=>!b.sets)).toBe(true);}};
it('short power goal provides confirmed movement work where time and ability permit while preserving the trunk and foundational work',()=>{
 for(const experience of ['new','some','experienced'])for(const days of [['mon'],['mon','thu'],['mon','wed','fri']]){
  const p=createAdaptivePrescription(raw({experience,days,minutes:30}));check(p);
  for(const w of loading(p)){expect(w.sessions.some(s=>s.blocks.some(b=>b.kind==='power'))).toBe(true);for(const s of w.sessions.filter(s=>s.kind.startsWith('full-body'))){expect(s.blocks.some(b=>b.pattern==='trunk')).toBe(true);expect(s.blocks.some(b=>b.pattern==='push')).toBe(true);expect(s.blocks.some(b=>b.pattern==='pull')).toBe(true);if(experience==='new')expect(s.blocks.some(b=>b.id==='broad-jump')).toBe(false);}}
 }
 const no=createAdaptivePrescription(raw({equipment:['space'],minutes:30}));expect(loading(no).every(w=>w.sessions.every(s=>s.blocks.every(b=>b.kind!=='power')))).toBe(true);
 const sport=createAdaptivePrescription(raw({days:['mon','tue','thu'],minutes:30,combat:{tue:'hard',thu:'hard'}}));expect(loading(sport).every(w=>w.sessions.every(s=>s.blocks.every(b=>b.kind!=='power')))).toBe(true);
});
it('safe long visits provide mixed engine intervals; short introductory doses still exclude congested sport and unconfirmed equipment',()=>{
 for(const experience of ['new','some','experienced'])for(const days of [['mon'],['mon','thu']])for(const minutes of [45,60,90]){
  const p=createAdaptivePrescription(raw({experience,days,minutes,priority:'engine'}));check(p);
  for(const w of loading(p)){const visits=w.sessions.filter(s=>s.blocks.some(b=>b.kind==='interval'));expect(visits).toHaveLength(1);const s=visits[0],b=s.blocks.find(x=>x.kind==='interval');expect(b.intervals.count).toBeGreaterThanOrEqual(2);expect(b.minutes*60).toBe(b.intervals.count*b.intervals.workSeconds+(b.intervals.count-1)*b.intervals.restSeconds);expect(s.blocks.some(x=>x.pattern==='pull')).toBe(true);if(s.kind==='engine-priority-mixed'){
    // Explicit Cycle 4 exception: only trained, two short visits; retain trunk
    // and all foundational patterns in the week, not necessarily each visit.
    expect(experience).not.toBe('new');expect(days).toHaveLength(2);expect(minutes).toBe(45);
    const other=w.sessions.find(x=>x.id!==s.id);expect(other.blocks.some(x=>x.pattern==='trunk')).toBe(true);
    for(const pattern of ['squat','hinge','push','pull','trunk'])expect(w.sessions.some(v=>v.blocks.some(x=>x.pattern===pattern)),pattern).toBe(true);
    expect(s.blocks.filter(x=>['strength','accessory'].includes(x.kind)).length).toBeGreaterThanOrEqual(2);
    expect(b.intervals.restSeconds).toBe(120);expect(b.intervals.count).toBeGreaterThanOrEqual(3);
   }else expect(s.blocks.some(x=>x.pattern==='trunk')).toBe(true);if(experience==='new')expect(b.effort.ceiling).toBeLessThanOrEqual(6);}
  for(const w of p.weeks.filter(w=>w.phase==='recovery'))expect(w.sessions.every(s=>s.blocks.every(b=>!b.intervals))).toBe(true);
 }
 const short=createAdaptivePrescription(raw({priority:'engine',minutes:30}));check(short);for(const w of loading(short)){const blocks=w.sessions.flatMap(s=>s.blocks);expect(blocks.filter(b=>b.kind==='aerobic').reduce((n,b)=>n+b.minutes,0)).toBe(6);const interval=blocks.filter(b=>b.kind==='interval');expect(interval).toHaveLength(1);expect(interval[0].intervals).toEqual({count:3,workSeconds:120,restSeconds:120});expect(interval[0].minutes).toBe(10);expect(interval[0].effort.ceiling).toBeLessThanOrEqual(8);}expect(short.weeks.filter(w=>w.phase==='recovery').every(w=>w.sessions.every(s=>s.blocks.every(b=>!b.intervals)))).toBe(true);
 for(const x of [{combat:{tue:'hard'}},{combat:{mon:'moderate'}},{equipment:['dumbbells']},{minutes:30,combat:{tue:'hard'}},{minutes:30,combat:{mon:'moderate'}},{minutes:30,equipment:['dumbbells']}]){const p=createAdaptivePrescription(raw({priority:'engine',...x}));expect(loading(p).every(w=>w.sessions.every(s=>s.blocks.every(b=>!b.intervals)))).toBe(true);}
});
it('novice rack and bench get a real taught light barbell route only after confirmed technique, otherwise honest unloaded foundation',()=>{
 const kit=['barbell','rack','bench-adjustable'];
 const novice=createAdaptivePrescription(raw({priority:'balanced',experience:'new',minutes:45,equipment:kit}));
 check(novice);expect(novice.warnings.join(' ')).toMatch(/pull/);
 expect(novice.weeks.every(w=>w.sessions.every(s=>s.blocks.every(b=>!['back-squat','bench','barbell-row','rdl','trap-deadlift'].includes(b.id))))).toBe(true);
 expect(novice.weeks[0].sessions[0].warnings.join(' ')).toMatch(/technique not confirmed/);
 const ready=createAdaptivePrescription(raw({priority:'strength',experience:'new',minutes:45,equipment:[...kit,'barbell-technique-ready']}));
 check(ready);
 expect(ready.weeks[0].sessions[0].blocks.some(b=>b.id==='back-squat')).toBe(true);
 expect(ready.weeks[0].sessions.every(s=>s.blocks.some(b=>b.id==='bench')&&s.blocks.some(b=>b.pattern==='hinge')&&s.blocks.some(b=>b.pattern==='squat'))).toBe(true);
 expect(ready.weeks[0].sessions.flatMap(s=>s.blocks).filter(b=>b.effort.method==='rir').every(b=>b.effort.min>=3&&b.reps[0]>=8)).toBe(true);
});
it('novice 2x45 includes both lower patterns and grows primary strength dose only where time permits',()=>{
 const equipment=['dumbbells','bench-adjustable','space'],p=createAdaptivePrescription(raw({priority:'strength',experience:'new',minutes:45,equipment}));
 check(p);for(const w of loading(p))for(const s of w.sessions){expect(s.blocks.some(b=>b.pattern==='squat')).toBe(true);expect(s.blocks.some(b=>b.pattern==='hinge')).toBe(true);}
 expect(p.weeks[0].sessions[0].blocks.find(b=>b.id==='goblet').sets).toBe(2);
 expect(p.weeks[4].sessions[0].blocks.find(b=>b.id==='goblet').sets).toBe(3);
});
it('conditioning card titles and cues match the actual movement mode and round effort',()=>{
 const p=createAdaptivePrescription(raw({priority:'engine',experience:'experienced',days:['mon','thu','sat'],minutes:60,equipment:['space','fast-stand-ready']}));
 const blocks=p.weeks[0].sessions.flatMap(s=>s.blocks);
 expect(blocks.filter(b=>b.kind==='aerobic').every(b=>b.variant.includes('marching'))).toBe(true);
 const interval=blocks.find(b=>b.intervals);expect(interval.variant).toMatch(/Controlled indoor marching/);expect(interval.cue).toMatch(/5–6\/10/);
 const bike=createAdaptivePrescription(raw({priority:'engine',days:['mon','thu','sat'],minutes:60}));
 const b=bike.weeks[0].sessions.flatMap(s=>s.blocks).find(b=>b.intervals);expect(b.variant).toBe('Controlled bike intervals');expect(b.cue).toMatch(/7–8\/10/);
});
