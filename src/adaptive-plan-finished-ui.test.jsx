import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {AdaptiveAthleteToday,AdaptiveAthleteSetup,AdaptiveProgressPanel,workSaid} from './adaptive-athlete-ui.jsx';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {RampGuide} from './adaptive-preparation-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptivePreviousContext,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {lastNormalSession} from './adaptive-last-normal.js';

/* THE WHOLE TWELVE WEEKS (Claude, 2 January 2027). Invented athletes trained a full plan through the real screens;
   these are the places the screens let them down. Display only: no dose, weight rule or saved record is changed. */
const input={id:'season',version:1,start:'2026-12-28',age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'some',equipment:['dumbbells','bench-adjustable','barbell','rack','trapbar','bike','space'],combat:{}};
const plan=()=>({...appendAdaptivePlan(emptyAdaptiveLedger(),input,{today:'2026-12-28',confirmed:true}),screening:{date:'2026-12-28',status:'no-concerns'}});
const show=(l,today,more={})=>render(<AdaptiveAthleteToday ledger={l} today={today} athlete={{age:30}} view="today" openSetup={()=>{}} onCommit={async()=>{}} {...more}/>);
const train=(l,date,kg)=>{let out=beginAdaptiveSession(l,date,{today:date,readiness:'G',cleared:true});const s=adaptiveDay(out,date).session;
 for(const b of out.sessions[s.id].dose.blocks)if(b.sets)for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg,reps:b.reps?.[1]??null,rir:b.effort?.min??3,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});else if(b.intervals)for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});else out=logAdaptiveBlock(out,s.id,{exerciseId:b.id,seconds:b.minutes*60,completed:true});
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
it('after a lighter week, where no weight is given, the full session before it is on that card as a record, and on no other',async()=>{
 const weeks=plan().plans[0].weeks,light=weeks.find(w=>w.phase==='recovery').week,day=weeks.find(w=>w.week===light+1).sessions[0];let l=plan();
 for(const w of weeks.filter(w=>w.week<=light))for(const s of w.sessions)l=train(l,s.date,w.week===light?54:60);
 l=beginAdaptiveSession(l,day.date,{today:day.date,readiness:'G',cleared:true});
 // the case itself, before any screen: the squat has no weight today and a full 60 kg session behind a 54 kg lighter one
 const squat=day.blocks.find(b=>b.id==='back-squat'),row=day.blocks.find(b=>b.id==='chest-row'),ask=b=>adaptiveProgressionAdvice(l,b.id,day.date,b,{readiness:'G',increment:null});
 expect(Object.values(l.sessions).every(r=>!['pain','illness','other'].includes(r.stopReason)&&r.readiness==='G'&&r.dose.actualDose==='normal'&&r.dose.returningAfterBreak!==true)).toBe(true);
 const last=adaptivePreviousContext(l,'back-squat',day.date),full=lastNormalSession(l,squat,day.date);
 expect([day.date,last.date,last.sets.map(x=>x.weight)]).toEqual(['2027-01-25','2027-01-18',[54]]);expect(full.date).toBe('2027-01-11');expect(full.sets.length).toBeGreaterThan(0);expect(full.sets.every(x=>x.weight===60)).toBe(true);
 expect(ask(squat).suggestion).toBeNull();expect(ask(squat).guide).toBeUndefined();
 // the row does get a weight today, so its card must not show the older session
 expect(ask(row).suggestion.kg).toBe(60);expect(lastNormalSession(l,row,day.date)).not.toBeNull();
 render(<AdaptiveWorkoutPanel ledger={l} session={day} athleteGate={{cleared:true,level:'G'}} today={day.date} onChange={async()=>({})} onClose={()=>{}}/>);
 // the cards are drawn only once the workout has been resumed
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));await screen.findByText(/0 of \d+ exercises logged/);
 const card=async id=>{const a=document.querySelector('[data-exercise="'+id+'"]');expect(a).not.toBeNull();const shut=within(a).queryByRole('button',{name:/^LOG \d+ SETS?$/});if(shut)fireEvent.click(shut);await within(a).findByLabelText('Previous exercise record');return a;};
 const a=await card('back-squat'),line=within(a).getByTestId('last-full-session'),box=line.closest('[aria-label="Previous exercise record"]');
 expect(box.textContent).toMatch(/Last time · 18 Jan · 54 kg/);expect(line.textContent).toMatch(/^That was a lighter day\. Last full session · 11 Jan · 60 kg × .*That’s your record, not a target for today\.$/);
 // a record, never advice: the line that says what to do today carries no weight
 expect(box.querySelector('strong').textContent).toBe('Start light and find today’s weight.');
 const b=await card('chest-row');expect(b.textContent).toMatch(/Today: 60 kg again/);expect(within(b).queryByTestId('last-full-session')).toBeNull();
});
it('an eased day has one line on the card about the weight, and its note is in plain words',async()=>{
 const first=plan().plans[0].weeks[0].sessions[0],day=plan().plans[0].weeks[1].sessions[0];const done=train(plan(),first.date,60);
 for(const [o,line,note] of [[{readiness:'Y'},'Easier today: no more than last time.',/Fewer sets than planned, with the same rests/],[{readiness:'G',returningAfterBreak:true},'First weeks back: go lighter than last time.',/You’re easing back in/]]){
  const l=beginAdaptiveSession(done,day.date,{today:day.date,cleared:true,...o});render(<AdaptiveWorkoutPanel ledger={l} session={day} athleteGate={{cleared:true,level:o.readiness,returning:o.returningAfterBreak===true}} today={day.date} onChange={async()=>({})} onClose={()=>{}}/>);
  fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));await screen.findByText(/0 of \d+ exercises logged/);
  const a=document.querySelector('[data-exercise="back-squat"]'),shut=within(a).queryByRole('button',{name:/^LOG \d+ SETS?$/});if(shut)fireEvent.click(shut);await within(a).findByLabelText('Previous exercise record');
  expect(within(a).getByTestId('eased-word').textContent).toBe(line);expect(screen.getByText(note)).toBeTruthy();expect(document.body.textContent).not.toMatch(/old progression/);cleanup();}
});
it('a first-ever lift on an eased day is told to start light',async()=>{
 const day=plan().plans[0].weeks[0].sessions[0],l=beginAdaptiveSession(plan(),day.date,{today:day.date,readiness:'Y',cleared:true});render(<AdaptiveWorkoutPanel ledger={l} session={day} athleteGate={{cleared:true,level:'Y'}} today={day.date} onChange={async()=>({})} onClose={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));await screen.findByText(/0 of \d+ exercises logged/);const a=document.querySelector('[data-exercise="back-squat"]'),shut=within(a).queryByRole('button',{name:/^LOG \d+ SETS?$/});if(shut)fireEvent.click(shut);
 expect((await within(a).findByTestId('eased-word')).textContent).toBe('First time, on an easier day. Start light and stay light.');
});
it('the easy reps before a throw are gentle throws, not a "lighter working weight"',()=>{
 const block=id=>({id,rampPrep:[{seconds:90,reps:4,cue:'Use a much lighter load than intended work, practise the movement and recover; increase only when comfortable.'}]});
 render(<RampGuide block={block('ball-chest')}/>);expect(screen.getByLabelText('Before work sets').textContent).toMatch(/4 easy reps: gentle throws with the same light ball/);cleanup();
 render(<RampGuide block={block('goblet')}/>);expect(screen.getByLabelText('Before work sets').textContent).toMatch(/4 easy reps: much lighter than your working weight/);
});
it('changing a running plan says it starts again from week 1, and Today says when the new one takes over',()=>{
 const setup=(l,today)=>render(<AdaptiveAthleteSetup ledger={l} athlete={{age:30,experience:'some'}} today={today} onCommit={async()=>{}}/>);
 setup(plan(),'2027-01-31');expect(screen.getByTestId('plan-restarts').textContent).toBe('You’re in week 5 of 12. A changed plan starts a new 12 weeks, from week 1.');cleanup();
 for(const [l,d] of [[emptyAdaptiveLedger(),'2027-01-31'],[plan(),'2027-03-22']]){setup(l,d);expect(screen.queryByTestId('plan-restarts')).toBeNull();cleanup();}
 const two=appendAdaptivePlan(plan(),{...input,version:2,start:'2027-02-01'},{today:'2027-01-31',confirmed:true});
 show(two,'2027-01-31');expect(screen.getByTestId('new-plan-from').textContent).toBe('Your new plan starts Mon 1 Feb. Until then, carry on with this one.');cleanup();show(two,'2027-02-01');expect(screen.queryByTestId('new-plan-from')).toBeNull();
});
