import {it,expect} from 'vitest';
import {adaptiveProgression,adaptiveProgressionAdvice} from './adaptive-ledger.js';
const date='2027-02-15',phase='build',planId={id:'cycle7',version:1,effective:'2026-12-28'};
const block=(o={})=>({id:'back-squat',variant:null,kind:'strength',sets:2,reps:[6,8],restSeconds:120,effort:{method:'rir',min:3,max:4},unilateral:false,unloaded:false,loadingIntent:'foundation-strength',progression:'double-progression',...o});
const target=block(),session={id:'target',date,phase,kind:'full-body-a',blocks:[target]};
const record=(day,b=target,o={})=>({id:day,date:day,plan:planId,status:'completed',readiness:'G',dose:{phase,kind:'full-body-a',actualDose:'normal',blocks:[b]},sets:Object.fromEntries(Array.from({length:b.sets},(_,index)=>[b.id+':'+index,{exerciseId:b.id,index,completed:true,reps:b.reps[1],weight:60,rir:5}])),...o});
const a=record('2027-02-01'),different=block({reps:[8,10]}),b=record('2027-02-08',different);
const ledger=(rs,planned=[])=>({schema:1,plans:[{...planId,weeks:[{phase,sessions:[...planned,session]}]}],sessions:Object.fromEntries(rs.map(r=>[r.id,r]))});
const advice=(l,opts={})=>adaptiveProgressionAdvice(l,target.id,date,target,{increment:2.5,...opts});
const num=(l,opts={})=>adaptiveProgression(l,target.id,date,target,{increment:2.5,...opts});
const edit=(r,values)=>({...r,sets:Object.fromEntries(Object.entries(r.sets).map(([k,v])=>[k,{...v,...values}]))});
it('successful interleaved same-role different-dose work does not break matching history or transfer its heavier load',()=>{
 const l=ledger([a,edit(b,{weight:80})]),before=JSON.stringify(l);
 expect(num(l)).toEqual({kind:'increase',kg:62.5});
 expect(advice(l)).toEqual({suggestion:{kind:'increase',kg:62.5},benchmarkDate:a.date,context:null});
 expect(JSON.stringify(l)).toBe(before);
});
it('never crosses missing scheduled exposure, incomplete work, pain, illness, reduced readiness, recovery or unconfirmed reserve',()=>{
 const missing={...session,id:'missing-date',date:'2027-02-05'};
 const cases=[
  [ledger([a,b],[missing]),'missing-log'],
  [ledger([a,{...b,status:'started'}]),'reduced-or-incomplete'],
  [ledger([a,{...b,status:'stopped',stopReason:'pain'}]),'stopped-symptoms'],
  [ledger([a,{...b,status:'stopped',stopReason:'illness'}]),'stopped-symptoms'],
  [ledger([a,{...b,readiness:'Y',dose:{...b.dose,actualDose:'reduced'}}]),'reduced-or-incomplete'],
  [ledger([a,{...b,dose:{...b.dose,phase:'recovery'}}]),'reduced-or-incomplete'],
  [ledger([a,edit(b,{reps:5})]),'unsuccessful-different-dose'],
  [ledger([a,edit(b,{rir:null})]),'unsuccessful-different-dose'],
  [ledger([a,edit(b,{weight:null})]),'unsuccessful-different-dose']
 ];
 // Cycle 10: progression still never crosses any of these. One guide may sit beside the silence, and only where
 // nothing happened but one missed session: the last clean matching session may be repeated, same weight, no more
 // reps. After unfinished or eased work, a recovery session that was not part of the plan's own week, pain, illness,
 // or a set short of its reps, reserve or weight: nothing.
 // Cycle 10 round 6: a guide is only built on records that are the scheduled session of their day, with the dose the
 // plan prescribes. The hand-made records above are not scheduled sessions of this plan, so no guide sits beside any
 // of them.
 cases.forEach(([l,context])=>{expect(num(l)).toBeNull();expect(advice(l)).toEqual({suggestion:null,benchmarkDate:null,context});});
 expect(advice(ledger([a,b]),{readiness:'Y'})).toEqual({suggestion:null,benchmarkDate:null,context:null});
 // With the two logged sessions scheduled in the plan, the two rest cases (one missed session; the plan's own recovery
 // work) may hand the last clean weight back: the same 60 kg for no more than the 8 reps done, never an increase, by
 // one of the repeat rules' numbers or by the plain repeat guide.
 // (their saved dose is then the whole planned session, as the app saves it)
 const sa={...session,id:a.id,date:a.date},sb={...session,id:b.id,date:b.date,blocks:[different]},sbRecovery={...sb,phase:'recovery'};
 const whole=(r,s)=>({...r,dose:{...s,actualDose:'normal'}});
 for(const l of [ledger([whole(a,sa),whole(b,sb)],[missing,sa,sb]),ledger([whole(a,sa),whole(b,sbRecovery)],[sa,sbRecovery])]){
  const x=advice(l),given=x.suggestion??x.guide;
  expect(given).toMatchObject({kg:60,targetReps:8});expect(['repeat-interruption','repeat-boundary','return-repeat']).toContain(given.kind);
  if(x.guide)expect(x.guide).toEqual({kind:'return-repeat',kg:60,targetReps:8,benchmarkDate:a.date,benchmarkKg:60,gaps:1});
 }
});
it('never borrows a numeric load across old dates, changed plan/variant/phase, or mismatched recorded weight; first effort re-establishes context',()=>{
 for(const [l,context] of [
 [ledger([record('2026-12-29')]),'older-history'],
 [ledger([{...a,plan:{...planId,version:0}}]),'different-plan'],
 [ledger([record('2027-02-08',block({variant:'different'}))]),'different-variant'],
 [ledger([{...a,dose:{...a.dose,phase:'foundation'}}]),'phase-change'],
 [ledger([{...a,sets:{...a.sets,'back-squat:1':{...a.sets['back-squat:1'],weight:40}}}]),'unconfirmed-sets'],
 [ledger([]),'first-record']
 ]){expect(num(l)).toBeNull();expect(advice(l).context).toBe(context);}
});
it('keeps matching dose history after a fresh normal exposure without using past recovery as evidence for a larger trial',()=>{
 const recovery={...a,dose:{...a.dose,phase:'recovery'}};
 const resumed=record('2027-02-08');
 const l=ledger([recovery,resumed]);
 expect(num(l)).toEqual({kind:'increase',kg:62.5});
 expect(num(l,{increment:5})).toEqual({kind:'repeat-top',kg:60});
});
