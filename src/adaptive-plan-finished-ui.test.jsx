import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {AdaptiveAthleteToday,AdaptiveProgressPanel,workSaid} from './adaptive-athlete-ui.jsx';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession,stopAdaptiveSession} from './adaptive-ledger.js';

/* THE WHOLE TWELVE WEEKS (Claude, 2 January 2027). Invented athletes trained a full plan through the real screens;
   these are the places the screens let them down. Display only: no dose, weight rule or saved record is changed. */
const input={id:'season',version:1,start:'2026-12-28',age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'some',equipment:['dumbbells','bench-adjustable','barbell','rack','trapbar','bike','space'],combat:{}};
const plan=()=>({...appendAdaptivePlan(emptyAdaptiveLedger(),input,{today:'2026-12-28',confirmed:true}),screening:{date:'2026-12-28',status:'no-concerns'}});
const show=(l,today,more={})=>render(<AdaptiveAthleteToday ledger={l} today={today} athlete={{age:30}} view="today" openSetup={()=>{}} onCommit={async()=>{}} {...more}/>);
const train=(l,date,kg)=>{let out=beginAdaptiveSession(l,date,{today:date,readiness:'G',cleared:true});const s=adaptiveDay(out,date).session;
 for(const b of out.sessions[s.id].dose.blocks)if(b.sets)for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg,reps:b.reps?.[1]??null,rir:b.effort?.min??3,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});else if(!b.intervals)out=logAdaptiveBlock(out,s.id,{exerciseId:b.id,seconds:b.minutes*60,completed:true});
 try{return completeAdaptiveSession(out,s.id);}catch{return stopAdaptiveSession(out,s.id,'time');}};
afterEach(cleanup);

it('the end of the plan is said as a finish, with the next step on the page',()=>{
 const open=vi.fn(),l=train(plan(),'2026-12-28',60);show(l,'2027-03-22',{openSetup:open});
 expect(screen.getByRole('heading',{name:'Your 12 weeks are done'})).toBeTruthy();expect(screen.getByTestId('plan-finished').textContent).toMatch(/You trained on 1 of 36 planned gym days\..*Everything you logged is kept/);
 expect(screen.queryByRole('button',{name:'CHANGE FUTURE TRAINING PLAN'})).toBeNull();fireEvent.click(screen.getByRole('button',{name:'CHOOSE MY NEXT PLAN'}));expect(open).toHaveBeenCalledTimes(1);
});
it('never counts at someone who logged nothing, and does not ask again once the next plan is chosen',()=>{
 show(plan(),'2027-03-22');expect(screen.getByTestId('plan-finished').textContent).not.toMatch(/0 of/);cleanup();
 show(appendAdaptivePlan(plan(),{...input,version:2,start:'2027-03-29'},{today:'2027-03-22',confirmed:true}),'2027-03-23');
 expect(screen.queryByRole('button',{name:'CHOOSE MY NEXT PLAN'})).toBeNull();expect(screen.getByRole('button',{name:'CHANGE FUTURE TRAINING PLAN'})).toBeTruthy();expect(screen.getByRole('region',{name:'Upcoming programme preview'})).toBeTruthy();
});
it('the last week says the next plan can be chosen; no other week does',()=>{
 for(const [d,yes] of [['2027-03-09',false],['2027-03-15',true],['2027-03-21',true],['2027-03-22',false]]){show(plan(),d);expect([d,!!screen.queryByTestId('plan-last-week')]).toEqual([d,yes]);cleanup();}
});
it('a cardio day says what was done, not "0 sets logged"; a lifting day still counts its sets',()=>{
 const all=plan().plans[0].weeks.flatMap(w=>w.sessions),cardio=all.find(s=>s.blocks.length&&s.blocks.every(b=>!b.sets&&!b.intervals)),lift=all.find(s=>s.blocks.some(b=>b.sets));expect(cardio).toBeTruthy();
 const c=train(plan(),cardio.date,60);expect(workSaid(c.sessions[cardio.id])).toMatch(/ · \d+(\.\d)? min/);render(<AdaptiveProgressPanel ledger={c} today={cardio.date} adult/>);expect(screen.queryByText(/0 sets logged/)).toBeNull();cleanup();
 const g=train(plan(),lift.date,60);expect(workSaid(g.sessions[lift.id])).toMatch(/^\d+ sets logged$/);
 const empty=beginAdaptiveSession(plan(),lift.date,{today:lift.date,readiness:'G',cleared:true});expect(workSaid(empty.sessions[lift.id])).toBe('0 sets logged');
});
it('after a lighter week, where no weight is given, the full session before it is on the card as a record',()=>{
 const weeks=plan().plans[0].weeks,light=weeks.find(w=>w.phase==='recovery').week;let l=plan();
 for(const w of weeks.filter(w=>w.week<=light))for(const s of w.sessions)l=train(l,s.date,w.week===light?54:60);
 const seen=[];
 for(const s of weeks.find(w=>w.week===light+1).sessions){
  const now=beginAdaptiveSession(l,s.date,{today:s.date,readiness:'G',cleared:true});render(<AdaptiveWorkoutPanel ledger={now} session={s} athleteGate={{cleared:true,level:'G'}} today={s.date} onChange={async()=>({})} onClose={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
  // one exercise is open at a time, so look at each in turn
  const cards=s.blocks.filter(b=>b.sets).length;for(let i=0;i<cards;i++){const shut=screen.getAllByRole('article').filter(a=>within(a).queryByRole('button',{name:/^(LOG \d+ SETS?|HIDE DETAILS)$/}))[i],open=shut&&within(shut).queryByRole('button',{name:/^LOG \d+ SETS?$/});if(open)fireEvent.click(open);
   const x=screen.queryByTestId('last-full-session');if(!x||seen.includes(x.textContent+s.date+i))continue;const box=x.closest('[aria-label="Previous exercise record"]');seen.push(x.textContent+s.date+i);
   expect(box.textContent).toMatch(/Last time · .*54 kg/);expect(x.textContent).toMatch(/^That was a lighter day\. Last full session · \d+ \w+ · 60 kg × .*That’s your record, not a target for today\.$/);
   // a record, never advice: the line that says what to do today carries no weight
   expect(box.querySelector('strong').textContent).not.toMatch(/\d kg/);}
  cleanup();l=train(l,s.date,60);}
 expect(seen.length).toBeGreaterThan(0);
});
