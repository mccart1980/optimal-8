import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
// Cycle 8 (Claude). Before this, 174 of 192 no-combat programmes and 449 of 471 full-kit fighter programmes had no
// vertical pulling at all: every pulling slot was a row.
//
// IN THE APP: when the week's full-body visits already row, the accessory-day pull is a pulldown (cable confirmed).
// The two full-body rows stay, so the row is still trained twice a week.
//
// MEASURED ONLY (verticalPullOnDeadliftDay): the deadlift-day visit takes the pulldown instead of its row. That reaches
// every eligible programme, but it leaves the row with one visit a week, and counted over an ordinary athlete's 12
// weeks fewer lifts end heavier. It waits for a joint decision and is never set by the app.
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const base={id:'c8-pull',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:60,priority:'balanced',experience:'some',equipment:full,combat:{},combatMinutes:{}};
const fourDays={days:['mon','wed','fri','sat']};
const oneHard={combat:{thu:'hard'},combatMinutes:{thu:90}},twoHard={combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}},threeHard={combat:{tue:'hard',thu:'hard',sat:'hard'},combatMinutes:{tue:90,thu:90,sat:90}};
const isPull=b=>b.kind==='strength'&&b.pattern==='pull';
const pulls=plan=>plan.weeks.map(w=>w.sessions.map(s=>[s.kind,...s.blocks.filter(isPull).map(b=>b.id+' '+b.sets)]));
const kindsOfPull=plan=>[...new Set(plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks.filter(isPull).map(b=>s.kind+':'+b.id))))].sort();
const pullSets=plan=>plan.weeks.map(w=>w.sessions.map(s=>s.blocks.filter(isPull).reduce((n,b)=>n+b.sets,0)));
const without=(...ids)=>full.filter(x=>!ids.includes(x));
const SWAP={verticalPullOnDeadliftDay:true};

// ---- in the app ----
it('makes the accessory-day pull a pulldown when the full-body visits already row, and leaves both full-body rows in place',()=>{
 for(const raw of [{...base,...fourDays},{...base,...fourDays,...oneHard},{...base,...fourDays,...threeHard},{...base,...fourDays,minutes:90,experience:'experienced'}]){
  const plan=createAdaptivePrescription(raw);
  expect(kindsOfPull(plan)).toEqual(['accessory-strength:pulldown','full-body-a:chest-row','full-body-b:chest-row']);
  // the row is still trained on two visits in every normal week
  for(const w of plan.weeks.filter(w=>w.phase!=='recovery'))expect(w.sessions.filter(s=>s.blocks.some(b=>b.id==='chest-row')).length).toBe(2);
  for(const w of plan.weeks)expect(w.sessions.every(s=>s.plannedMinutes<=s.minutes)).toBe(true);
 }
});

it('is a swap, not an addition: every visit has exactly the pulling sets it has without a cable station',()=>{
 for(const extra of [{},oneHard,threeHard,{minutes:45},{minutes:90,experience:'experienced',...oneHard}]){
  const withCable=createAdaptivePrescription({...base,...fourDays,...extra}),noCable=createAdaptivePrescription({...base,...fourDays,...extra,equipment:without('cable')});
  expect(pullSets(withCable)).toEqual(pullSets(noCable));
  expect(kindsOfPull(noCable).some(x=>x.endsWith(':pulldown'))).toBe(false);
 }
});

it('changes nothing for a beginner, an older adult, a week with no accessory-day pull, or a kit with no cable',()=>{
 for(const who of [{experience:'new'},{age:67}])expect(kindsOfPull(createAdaptivePrescription({...base,...fourDays,...threeHard,...who}))).toEqual(['accessory-strength:chest-row','full-body-a:ring-row','full-body-b:ring-row']);
 expect(kindsOfPull(createAdaptivePrescription(base))).toEqual(['full-body-a:chest-row','full-body-b:chest-row']);
 expect(kindsOfPull(createAdaptivePrescription({...base,...twoHard}))).toEqual(['full-body-a:chest-row','full-body-b:chest-row']);
 expect(kindsOfPull(createAdaptivePrescription({...base,...fourDays,...threeHard,equipment:without('cable')}))).toEqual(['accessory-strength:chest-row','full-body-a:chest-row','full-body-b:chest-row']);
});

it('never swaps a full-body row in the app: the deadlift-day visit rows unless the measuring switch is passed',()=>{
 for(const raw of [base,{...base,...twoHard},{...base,priority:'strength'},{...base,...fourDays,...oneHard},{...base,minutes:90,experience:'experienced'}]){
  const plan=createAdaptivePrescription(raw);
  for(const w of plan.weeks)for(const s of w.sessions.filter(s=>['full-body-a','full-body-b'].includes(s.kind)))expect(s.blocks.filter(isPull).every(b=>b.id==='chest-row')).toBe(true);
  expect(createAdaptivePrescription(raw,{})).toEqual(plan);
 }
});

// ---- measured only ----
it('measured only: gives the deadlift-day visit a pulldown and keeps the row on the squat-day visit, in every week including recovery weeks',()=>{
 for(const raw of [base,{...base,...twoHard},{...base,priority:'strength'},{...base,priority:'engine',...twoHard},{...base,minutes:90,experience:'experienced'}]){
  const plan=createAdaptivePrescription(raw,SWAP);
  expect(kindsOfPull(plan)).toEqual(['full-body-a:chest-row','full-body-b:pulldown']);
  for(const w of plan.weeks){
   const a=w.sessions.find(s=>s.kind==='full-body-a').blocks.find(b=>b.id==='chest-row'),b=w.sessions.find(s=>s.kind==='full-body-b').blocks.find(x=>x.id==='pulldown');
   // the same prescription a row would have had in that slot: same reps, rest and effort as the row on the other day
   expect(b.reps).toEqual(a.reps);expect(b.restSeconds).toBe(a.restSeconds);expect(b.effort).toEqual(a.effort);
   expect(w.sessions.every(s=>s.plannedMinutes<=s.minutes)).toBe(true);
  }
 }
});

it('measured only: that swap is not an addition either: the week has exactly the pulling sets it has without a cable station',()=>{
 for(const extra of [{},twoHard,{priority:'strength'},{minutes:45},{minutes:90,experience:'experienced',...twoHard}]){
  const withCable=createAdaptivePrescription({...base,...extra},SWAP),noCable=createAdaptivePrescription({...base,...extra,equipment:without('cable','pullup','pullup-ready')},SWAP);
  expect(pullSets(withCable)).toEqual(pullSets(noCable));
  expect(kindsOfPull(noCable)).toEqual(['full-body-a:chest-row','full-body-b:chest-row']);
 }
});

it('measured only: uses pull-ups in that slot only where a row would also have had two sets, with confirmed capability, and never for a beginner or an older adult',()=>{
 const bar=without('cable');
 // a fighter's moderate visits: two sets either way
 const fighter=createAdaptivePrescription({...base,...twoHard,equipment:bar},SWAP);
 expect(kindsOfPull(fighter)).toEqual(['full-body-a:chest-row','full-body-b:pullup']);
 for(const w of fighter.weeks){const row=w.sessions.find(s=>s.kind==='full-body-a').blocks.find(b=>b.id==='chest-row'),up=w.sessions.find(s=>s.kind==='full-body-b').blocks.find(b=>b.id==='pullup');expect(up.sets).toBe(row.sets);expect(up.reps[1]).toBeLessThanOrEqual(5);}
 // a hard visit would have had three sets of rows: the row stays, so pulling sets do not fall
 expect(kindsOfPull(createAdaptivePrescription({...base,equipment:bar},SWAP))).toEqual(['full-body-a:chest-row','full-body-b:chest-row']);
 // a bar without the confirmed six pull-ups: the row stays
 expect(kindsOfPull(createAdaptivePrescription({...base,...twoHard,equipment:without('cable','pullup-ready')},SWAP))).toEqual(['full-body-a:chest-row','full-body-b:chest-row']);
 // beginners and older adults: pulldown when there is a cable, never a pull-up from this rule
 for(const who of [{experience:'new'},{age:67}]){
  expect(kindsOfPull(createAdaptivePrescription({...base,...who},SWAP))).toEqual(['full-body-a:ring-row','full-body-b:pulldown']);
  expect(kindsOfPull(createAdaptivePrescription({...base,...who,equipment:bar},SWAP)).some(x=>x.endsWith(':pullup'))).toBe(false);
 }
});

it('measured only: leaves a week with a single full-body visit, and a kit with no vertical option, exactly as they were',()=>{
 // three hard combat days on the gym days: one full-body visit a week, which keeps its row
 const one=createAdaptivePrescription({...base,combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}},SWAP);
 expect(kindsOfPull(one)).toEqual(['full-body-b:chest-row']);
 const home=createAdaptivePrescription({...base,...twoHard,equipment:['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']},SWAP);
 expect(kindsOfPull(home)).toEqual(['full-body-a:chest-row','full-body-b:chest-row']);
 expect(pulls(home)[0].flat().some(x=>/pulldown|pullup/.test(x))).toBe(false);
});
