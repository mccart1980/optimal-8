import {it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,stopAdaptiveSession} from './adaptive-ledger.js';
import {planFinished,lastWeekOfPlan,planWeek,nextPlanStart} from './adaptive-plan-finished.js';
import {focusBlock} from './adaptive-week-review.js';
const input={id:'end',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:45,priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','space'],combat:{}};
const plan=()=>appendAdaptivePlan(emptyAdaptiveLedger(),input,{today:'2026-12-28',confirmed:true});
const some=(l,dates)=>dates.reduce((a,date)=>{let out=beginAdaptiveSession(a,date,{today:date,readiness:'G',cleared:true});const s=adaptiveDay(out,date).session,b=s.blocks.find(x=>x.sets&&x.reps);out=logAdaptiveSet(out,s.id,{exerciseId:b.id,index:0,kg:b.unloaded?null:20,reps:b.reps[0],rir:3,seconds:null,distanceM:null,completed:true});return stopAdaptiveSession(out,s.id,'time');},l);
const next=(l,start,today)=>appendAdaptivePlan(l,{...input,version:2,start},{today,confirmed:true});
it('says what was done once the last week is over, and not a day before',()=>{
 const l=some(plan(),['2026-12-28','2027-01-04','2027-01-11']);
 for(const d of ['2026-12-27','2026-12-28','2027-02-10','2027-03-21'])expect(planFinished(l,d)).toBe(null);
 for(const d of ['2027-03-22','2027-06-01'])expect(planFinished(l,d)).toEqual({weeks:12,trained:3,planned:24,chosen:false});
 // the same count Progress gives
 expect(JSON.stringify(focusBlock(l,'2027-03-22'))).toContain('Trained on 3 of 24 planned gym days');
});
it('knows when the next plan is already chosen',()=>{
 expect(planFinished(next(plan(),'2027-03-29','2027-03-22'),'2027-03-23')).toMatchObject({chosen:true,trained:0});
 expect(planFinished(next(plan(),'2027-03-29','2027-03-22'),'2027-03-29')).toBe(null);
});
it('speaks up in the last week only, and not once the next plan is chosen',()=>{
 const l=plan(),on=d=>lastWeekOfPlan(l,d);
 expect(['2027-03-14','2027-03-15','2027-03-18','2027-03-21','2027-03-22'].map(on)).toEqual([false,true,true,true,false]);
 expect(lastWeekOfPlan(emptyAdaptiveLedger(),'2027-03-16')).toBe(false);expect(lastWeekOfPlan(next(l,'2027-03-22','2027-03-15'),'2027-03-16')).toBe(false);
});
it('a plan changed part way through is counted on its own days, and nothing saved is touched',()=>{
 const l=some(next(plan(),'2027-01-25','2027-01-20'),['2027-01-25']),was=JSON.stringify(l);
 expect(planFinished(l,'2027-03-22')).toBe(null);expect(planFinished(l,'2027-04-19')).toMatchObject({weeks:12,trained:1,planned:24});expect(JSON.stringify(l)).toBe(was);
});
it('knows the week of a running plan, and when a chosen new plan takes over',()=>{
 const l=plan(),w=d=>planWeek(l,d)?.week??null;expect(['2026-12-27','2026-12-28','2027-01-03','2027-01-04','2027-01-31','2027-03-21','2027-03-22'].map(w)).toEqual([null,1,1,2,5,12,null]);expect(planWeek(l,'2027-01-31').weeks).toBe(12);expect(planWeek(emptyAdaptiveLedger(),'2027-01-31')).toBe(null);
 const two=next(l,'2027-02-01','2027-01-31');expect(nextPlanStart(two,'2027-01-31')).toBe('2027-02-01');expect(nextPlanStart(two,'2027-02-01')).toBe(null);expect(nextPlanStart(l,'2027-01-31')).toBe(null);expect(planWeek(two,'2027-02-01').week).toBe(1);
});
