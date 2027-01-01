import {describe,it,expect} from 'vitest';
import {createAdaptivePrescription,THROWS_TRADE_STRENGTH_SETS,THROWS_TRADE_WEEKLY_FLOOR,SPARRING_DAY_SWITCH} from './adaptive-prescription-core.js';
import {emptyAdaptiveLedger,appendAdaptivePlan} from './adaptive-ledger.js';
import {doseForReadiness} from './adaptive-prescription-core.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';

/* THE THROWS TRADE (owner's decision, 1 January 2027, 22:47: "Fix the fighter gap"; Claude). Invented fighters.
   A fighter whose clear gym day is full got no jumps or throws at all. That visit now gives up the smallest thing that
   makes the room for two sets of three. These tests hold what may be given up, what never is, and that every
   placement rule stands. Each programme is compared with the SAME fighter told to leave every jump and throw out:
   that is the week before the trade. */
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],home=['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'];
const LINE=/^Two sets of jumps or throws go first on this day, .* this visit gives up (.+)\. Your main lift, rest times and other visits are unchanged\./;
const W=['mon','tue','wed','thu','fri','sat','sun'],near=(a,b)=>[0,1,6].includes(Math.abs(W.indexOf(a)-W.indexOf(b)));
const explosive=b=>b.kind==='power'&&!b.techniqueOnly,blocks=w=>w.sessions.flatMap(s=>s.blocks);
const plan=over=>createAdaptivePrescription({id:'trade',version:1,start:'2026-12-28',age:30,days:['mon','wed','sat'],minutes:60,priority:'strength',experience:'some',equipment:full,combat:{thu:'hard'},combatMinutes:{thu:90},...over});
const weeks=[[{thu:'hard'},{thu:90}],[{tue:'hard',thu:'hard'},{tue:90,thu:90}],[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
function* grid(){for(const [combat,combatMinutes] of weeks)for(const equipment of [full,home])for(const days of [['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat']])for(const priority of ['strength','balanced'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90])yield {combat,combatMinutes,equipment,days,priority,experience,minutes};}
const noJumps=e=>[...e.filter(x=>!['medball','wall','landing-ready'].includes(x))];
const traded=[...grid()].map(raw=>({raw,p:plan(raw)})).filter(x=>x.p.weeks.some(w=>w.sessions.some(s=>s.warnings.some(t=>LINE.test(t)))));

describe('The throws trade',()=>{
 it('reaches the fighters it is for, in every normal week, and says on the visit what was given up',()=>{
  expect(traded.length).toBeGreaterThan(40);
  for(const {p} of traded){for(const w of p.weeks){const s=w.sessions.filter(s=>s.warnings.some(t=>LINE.test(t)));
    if(w.phase==='recovery'){expect(s).toHaveLength(0);expect(blocks(w).some(explosive)).toBe(false);continue;}
    expect(s.length).toBeLessThanOrEqual(1);if(!s.length)continue;
    expect(s[0].blocks[0]).toMatchObject({kind:'power',sets:2});expect(s[0].blocks[0].reps[1]).toBe(3);expect(s[0].blocks.filter(explosive)).toHaveLength(1);
    expect(s[0].warnings.find(t=>LINE.test(t)).match(LINE)[1].length).toBeGreaterThan(5);}
  }
 });
 it('every placement rule stands: nothing on or next to a hard combat day, no jump on a combat day, never an easy visit, never over the visit\u2019s time',()=>{
  for(const {raw,p} of traded)for(const s of p.weeks.flatMap(w=>w.sessions)){expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);if(!s.blocks.some(explosive))continue;
   expect(Object.keys(raw.combat).some(d=>raw.combat[d]==='hard'&&near(d,s.day))).toBe(false);expect(s.stress).not.toBe('easy');
   if(raw.combat[s.day])expect(s.blocks.find(explosive).id).not.toBe('broad-jump');}
 });
 it('what is given up: at most one set of a movement, two strength sets in all, and only where the movement keeps four sets that week',()=>{
  let strength=0,none=0;
  for(const {raw,p} of traded){const before=plan({...raw,equipment:noJumps(raw.equipment)});
   for(const [k,w] of p.weeks.entries()){const s=w.sessions.find(s=>s.warnings.some(t=>LINE.test(t)));if(!s)continue;
    const was=before.weeks[k].sessions.find(q=>q.day===s.day),sets=(rows,f)=>rows.filter(f).reduce((n,b)=>n+b.sets,0);let lost=0;
    for(const pattern of ['squat','hinge','push','pull']){const f=b=>b.kind==='strength'&&b.pattern===pattern,d=sets(was.blocks,f)-sets(s.blocks,f);expect(d).toBeLessThanOrEqual(1);if(d>0){lost+=d;expect(sets(blocks(w),f)).toBeGreaterThanOrEqual(THROWS_TRADE_WEEKLY_FLOOR);}}
    expect(lost).toBeLessThanOrEqual(THROWS_TRADE_STRENGTH_SETS);if(lost)strength++;else none++;
    // never: the first lift, neck, groin and other holds, carries, heavy low-rep work, the last trunk set, any rest
    const first=was.blocks.find(b=>b.kind==='strength');expect(s.blocks.find(b=>b.id===first.id)).toMatchObject({sets:first.sets,restSeconds:first.restSeconds,minutes:first.minutes});
    for(const b of was.blocks){const now=s.blocks.find(x=>x.id===b.id);
     if(['hold','carry'].includes(b.kind)||b.loadingIntent==='primary-strength')expect(now).toMatchObject({sets:b.sets});
     if(b.kind==='core')expect(now.sets).toBeGreaterThanOrEqual(1);if(b.kind==='strength'&&b.sets>1)expect(now.sets).toBeGreaterThanOrEqual(2);
     if(now&&b.restSeconds!==undefined)expect(now.restSeconds).toBe(b.restSeconds);}
    // and no other visit of the week is different
    for(const q of before.weeks[k].sessions.filter(q=>q.day!==s.day))expect(w.sessions.find(z=>z.day===q.day).blocks.filter(b=>b.sets).map(b=>[b.id,b.sets])).toEqual(q.blocks.filter(b=>b.sets).map(b=>[b.id,b.sets]));}
  }
  expect(none).toBeGreaterThan(strength);   // most weeks give up no lifting set at all
 });
 it('a fighter with one strength visit a week keeps every lifting set',()=>{
  const one={days:['tue','thu','sat'],minutes:60,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:60,thu:60}},p=plan(one);
  expect(['trap-deadlift','chest-row','bench','goblet'].map(id=>p.weeks[0].sessions.find(s=>s.day==='sat').blocks.find(b=>b.id===id)?.sets)).toEqual([3,3,3,2].map((n,i)=>plan({...one,equipment:noJumps(full)}).weeks[0].sessions.find(s=>s.day==='sat').blocks.find(b=>b.id===['trap-deadlift','chest-row','bench','goblet'][i])?.sets??n));
 });
 it('not for conditioning, physique, a new or older athlete, a 30-minute visit, or a week with no day the recovery rules allow',()=>{
  const any=p=>p.weeks.some(w=>w.sessions.some(s=>s.warnings.some(t=>LINE.test(t))));
  for(const over of [{priority:'engine'},{priority:'physique'},{experience:'new'},{age:66},{minutes:30},{combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}},{combat:{},combatMinutes:{}}])expect(any(plan(over)),JSON.stringify(over)).toBe(false);
 });
 it('an amber day takes the jumps and throws out and a red day all lifting, as for any other; the record is accepted',()=>{
  const {raw,p}=traded[0],s=p.weeks[0].sessions.find(s=>s.warnings.some(t=>LINE.test(t)));
  expect(doseForReadiness(s,'Y',{equipment:raw.equipment}).blocks.some(explosive)).toBe(false);
  expect(doseForReadiness(s,'R',{equipment:raw.equipment}).blocks.some(b=>['power','strength'].includes(b.kind))).toBe(false);
  for(const x of traded.filter((_,i)=>i%9===0))expect(()=>validateAdaptiveLedger(appendAdaptivePlan(emptyAdaptiveLedger(),{id:'trade',version:1,start:'2026-12-28',age:30,...x.raw},{today:'2026-12-28',confirmed:true}))).not.toThrow();
 });
 it('the athlete\u2019s own sparring-day dose is not made any bigger by the trade',()=>{
  for(const {raw} of traded.filter(x=>x.raw.days.some(d=>x.raw.combat[d]==='hard'))){const on=plan({...raw,equipment:[...raw.equipment,SPARRING_DAY_SWITCH]}),was=plan({...raw,equipment:[...noJumps(raw.equipment),SPARRING_DAY_SWITCH]});
   for(const [k,w] of on.weeks.entries())for(const s of w.sessions.filter(s=>raw.combat[s.day]==='hard'))expect(s.blocks.map(b=>[b.id,b.sets])).toEqual(was.weeks[k].sessions.find(q=>q.day===s.day).blocks.map(b=>[b.id,b.sets]));}
 });
});
