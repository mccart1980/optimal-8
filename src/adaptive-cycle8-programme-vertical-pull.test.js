import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
// Cycle 8 (Claude). Before this, 174 of 192 no-combat programmes and 449 of 471 full-kit fighter programmes had no
// vertical pulling at all: every pulling slot was a row.
//
// IN THE APP: when the week's full-body visits already row, the accessory-day pull is a pulldown (cable confirmed).
// The two full-body rows stay, so the row is still trained twice a week.
//
// NOT IN THE APP: the deadlift-day visit taking the pulldown instead of its row. That reached every eligible
// programme, but it left the row with one visit a week, and counted over an ordinary athlete's 12 weeks fewer lifts
// ended heavier. It was measured, not approved, and its measuring switch has been removed.
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const base={id:'c8-pull',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:60,priority:'balanced',experience:'some',equipment:full,combat:{},combatMinutes:{}};
const fourDays={days:['mon','wed','fri','sat']};
const oneHard={combat:{thu:'hard'},combatMinutes:{thu:90}},twoHard={combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}},threeHard={combat:{tue:'hard',thu:'hard',sat:'hard'},combatMinutes:{tue:90,thu:90,sat:90}};
const isPull=b=>b.kind==='strength'&&b.pattern==='pull';
const pulls=plan=>plan.weeks.map(w=>w.sessions.map(s=>[s.kind,...s.blocks.filter(isPull).map(b=>b.id+' '+b.sets)]));
const kindsOfPull=plan=>[...new Set(plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks.filter(isPull).map(b=>s.kind+':'+b.id))))].sort();
const pullSets=plan=>plan.weeks.map(w=>w.sessions.map(s=>s.blocks.filter(isPull).reduce((n,b)=>n+b.sets,0)));
const without=(...ids)=>full.filter(x=>!ids.includes(x));
// CYCLE 10 (7), candidate: a fighter's 90-minute clear day may carry one or two supporting lifts, added last of all the
// week's rules. This test is about what was there before that, so those lifts are set aside here: on the visit that
// says so, they are the blocks just before the cardio (or the last blocks). That the candidate changes nothing else
// is proved block by block against the build without it by scripts/audit-cycle10-claude-clear-day-support-proof.mjs.
const CLEAR_DAY_NOTE=/^A clear day with time to spare: (one) supporting lift fits|^A clear day with time to spare: (two) supporting lifts fit/;
const beforeClearDaySupport=plan=>({...plan,weeks:plan.weeks.map(w=>({...w,sessions:w.sessions.map(s=>{
 const note=s.warnings.find(t=>CLEAR_DAY_NOTE.test(t));if(!note)return s;
 const n=note.includes('one supporting lift')?1:2,cardio=s.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind)),end=cardio<0?s.blocks.length:cardio;
 return {...s,blocks:[...s.blocks.slice(0,end-n),...s.blocks.slice(end)],warnings:s.warnings.filter(t=>t!==note)};
})}))});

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
  const withCable=beforeClearDaySupport(createAdaptivePrescription({...base,...fourDays,...extra})),noCable=beforeClearDaySupport(createAdaptivePrescription({...base,...fourDays,...extra,equipment:without('cable')}));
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

// The other pathway (a pulldown in place of the deadlift-day row) was measured and failed the progression gate. It was
// not approved, and its measuring switch has been removed from the builder. Evidence: docs/evidence/cycle8-claude-measured-options-468c5c2.json.
it('never swaps a full-body row: the deadlift-day visit rows, and the old measuring switch no longer does anything',()=>{
 for(const raw of [base,{...base,...twoHard},{...base,priority:'strength'},{...base,...fourDays,...oneHard},{...base,minutes:90,experience:'experienced'}]){
  const plan=createAdaptivePrescription(raw);
  // Cycle 10: a 90-minute visit in a week with no pulling from above may ADD two sets of it in its spare time. The row
  // is never the price: each full-body visit still has its one row, and nothing else pulls in a shorter visit.
  for(const w of plan.weeks)for(const s of w.sessions.filter(s=>['full-body-a','full-body-b'].includes(s.kind))){
   expect(s.blocks.filter(isPull).filter(b=>b.id==='chest-row')).toHaveLength(1);
   expect(s.blocks.filter(isPull).filter(b=>b.id!=='chest-row').every(b=>s.minutes===90&&b.sets===2&&['pulldown','pullup'].includes(b.id))).toBe(true);
  }
  expect(createAdaptivePrescription(raw,{verticalPullOnDeadliftDay:true})).toEqual(plan);
 }
});
