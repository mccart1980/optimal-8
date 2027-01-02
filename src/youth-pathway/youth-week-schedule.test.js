
import {it,expect} from 'vitest';
import {HEALTH,addDays} from './youth-intake.js';
import {WEEKDAYS,movesFor} from './youth-kit.js';
import {checkYouthPlan} from './youth-check.js';
import {emptyYouth,makePlan,savedYouth,readYouth,logSession,holdHead,setWeekDays,effectiveWeekDays,settleWeek} from './youth-store.js';
const START='2027-01-04',TODAY='2026-12-30';
const days=(o={})=>Object.fromEntries(WEEKDAYS.map(d=>[d,o[d]?{effort:o[d][0],minutes:o[d][1]}:{effort:'none',minutes:0}]));
const mins=(o={})=>Object.fromEntries(WEEKDAYS.map(d=>[d,o[d]||0]));
// Same invented athlete as the existing youth-store tests; not a personal record.
const athlete=(o={})=>({age:16,sport:'combat',coach:'yes',schedule:'fixed',coachAgrees:true,parentKnows:true,health:Object.fromEntries(HEALTH.map(q=>[q.id,'no'])),headKnock:'none',check:null,ownRuns:mins(),combat:days({tue:['hard',90],thu:['moderate',60]}),fight:{rounds:3,roundSeconds:180,restSeconds:60,date:null},run:{known:true,km:5,minutes:30,felt:'easy',perWeek:3,weekKm:14,longestKm:6,weeks:10},extra:mins({mon:45,wed:45,fri:30,sun:60}),split:false,supervised:[],space:'room',route:true,kit:[],kitConfirmed:true,moves:Object.fromEntries(movesFor([]).map(m=>[m,'yes'])),pushups:12,pullups:0,focus:'all',...o});
const noSport=(o={})=>athlete({sport:'none',coach:'no',coachAgrees:false,combat:days(),fight:{rounds:null,roundSeconds:null,restSeconds:null,date:null},ownRuns:mins({wed:40}),ownRunEffort:{wed:'hard'},...o});
const start=a=>{const r=makePlan(a,START,TODAY,emptyYouth());expect(r.plan).not.toBeNull();return savedYouth(emptyYouth(),a,r.plan,TODAY);};
const has=(week,day,stress)=>week.sessions.some(s=>s.day===day&&(stress===undefined||s.stress===stress));
const reopen=r=>readYouth(JSON.stringify(r));
it('moving the club days uses the saved effective week, and the vacated days become genuinely free',()=>{
 const r=start(athlete({schedule:'moves'})),before=structuredClone(r),n=setWeekDays(r,1,days({mon:['hard',90],fri:['unsure',90]}),START).record,w=n.plan.weeks[0],a=effectiveWeekDays(n,w);
 expect(a.combat.mon.effort).toBe('hard');expect(a.combat.fri.effort).toBe('unsure');expect(a.combat.tue.effort).toBe('none');expect(a.combat.thu.effort).toBe('none');
 expect(w.off).toContain('tue');expect(w.off).toContain('thu');expect(w.off).not.toContain('mon');expect(w.off).not.toContain('fri');expect(has(w,'mon')).toBe(false);expect(has(w,'fri')).toBe(false);
 expect(checkYouthPlan(n.plan,n.plan.profile)).toEqual([]);expect(n.plan.weeks.slice(1)).toEqual(r.plan.weeks.slice(1));expect(r).toEqual(before);expect(effectiveWeekDays(reopen(n),reopen(n).plan.weeks[0])).toEqual(a);
});
it('a hard own run counts even without a club; moving Wed to Sat no longer leaves hard Sunday or leg work before hard Saturday',()=>{
 const r=start(noSport()),w=r.plan.weeks[0];expect(effectiveWeekDays(r,w).ownRuns.wed).toBe(40);expect(w.off).not.toContain('wed');expect(has(w,'wed')).toBe(false);expect(has(w,'sun','hard')).toBe(true);
 const moved={ownRuns:mins({sat:40}),ownRunEffort:{sat:'hard'}};
 // The previous failure reproduced against the actual changed schedule, not the device’s stale profile.
 const failed=checkYouthPlan(r.plan,{...r.plan.profile,...moved});expect(failed).toContainEqual(expect.objectContaining({rule:'legs-before-hard-day',where:'week 1 fri'}));expect(failed).toContainEqual(expect.objectContaining({rule:'hard-stacked',where:'week 1 sun'}));
 const n=setWeekDays(r,1,days(),START,moved).record,nw=n.plan.weeks[0],e=effectiveWeekDays(n,nw);
 expect(e.ownRuns.wed).toBe(0);expect(e.ownRuns.sat).toBe(40);expect(e.ownRunEffort.sat).toBe('hard');expect(nw.off).not.toContain('sat');expect(has(nw,'sat')).toBe(false);expect(has(nw,'sun','hard')).toBe(false);
 expect(checkYouthPlan(n.plan,n.plan.profile)).toEqual([]);expect(n.answers).toEqual(r.answers);expect(n.plan.weeks.slice(1)).toEqual(r.plan.weeks.slice(1));expect(reopen(n)).toEqual(n);expect(has(nw,'wed','hard')).toBe(true);
});
it('a run marked not sure, or with no known effort, is still hard in the week check',()=>{
 const r=start(noSport());
 for(const e of [{sat:'unsure'},{}]){const n=setWeekDays(r,1,days(),START,{ownRuns:mins({sat:40}),ownRunEffort:e}).record,w=n.plan.weeks[0];expect(w.ownRunEffort.sat).toBe('unsure');expect(has(w,'sun','hard')).toBe(false);expect(checkYouthPlan(n.plan,n.plan.profile)).toEqual([]);}
});
it('late changes never rewrite old or logged sessions, other weeks, holds or usual answers',()=>{
 let r=start(noSport());const old=r.plan.weeks[0].sessions[0];r=logSession(r,old,{done:true,effort:5,pain:false});const before=structuredClone(r);
 const n=setWeekDays(r,1,days(),addDays(START,2),{ownRuns:mins({sat:40}),ownRunEffort:{sat:'hard'}}).record;
 expect(n.log).toEqual(before.log);expect(n.holds).toEqual(before.holds);expect(n.answers).toEqual(before.answers);expect(n.plan.weeks.slice(1)).toEqual(before.plan.weeks.slice(1));expect(n.plan.weeks[0].sessions.find(s=>s.id===old.id)).toEqual(old);expect(r).toEqual(before);
 const fresh=n.plan.weeks[0].sessions.filter(s=>s.date>=addDays(START,2));expect(checkYouthPlan(n.plan,n.plan.profile).filter(x=>fresh.some(s=>x.where==='week 1 '+s.day))).toEqual([]);
 const held=holdHead(r,addDays(START,1)),unchanged=structuredClone(held);expect(()=>setWeekDays(held,1,days(),addDays(START,2))).toThrow();expect(held).toEqual(unchanged);
});
it('weekly edits fail closed for invalid durations, do not alter usual data, and malformed new overrides cannot be reopened',()=>{
 const r=start(noSport()),before=structuredClone(r);expect(reopen(r)).toEqual(r); // old records have no run override
 for(const minutes of [9,121,1.5,-1])expect(()=>setWeekDays(r,1,days(),START,{ownRuns:mins({sat:minutes}),ownRunEffort:{sat:'hard'}})).toThrow();
 expect(r).toEqual(before);const n=setWeekDays(r,1,days(),START,{ownRuns:mins({sat:40}),ownRunEffort:{sat:'hard'}}).record;
 const bad=structuredClone(n);delete bad.plan.weeks[0].ownRunEffort;expect(()=>reopen(bad)).toThrow();
 const bad2=structuredClone(n);delete bad2.plan.weeks[0].ownRunEffort.sat;expect(()=>reopen(bad2)).toThrow();
});
it('when a bad week repeats, a later entered weekly run override stays effective',()=>{
 const r=start(noSport()),next=addDays(START,7),n=setWeekDays(r,2,days(),next,{ownRuns:mins({sat:40}),ownRunEffort:{sat:'hard'}}).record,after=settleWeek(n,next);
 expect(after.plan.weeks[1].ownRuns.sat).toBe(40);expect(after.plan.weeks[1].ownRunEffort.sat).toBe('hard');expect(after.plan.weeks[1].settled).toBe(true);expect(checkYouthPlan(after.plan,after.plan.profile)).toEqual([]);
});
