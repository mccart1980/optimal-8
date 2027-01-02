import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,cleanup,within,fireEvent,waitFor} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {AdaptiveProgressPanel} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession} from './adaptive-ledger.js';
import {rememberAdaptiveLoadStep} from './adaptive-load-steps.js';
afterEach(cleanup);
/* YOUR FOCUS, YOUR WEEK and DAY NOT GOING TO PLAN?, ON THE SCREEN (Claude, 1 January 2027). Invented athlete.
   The rules and the words are tested in adaptive-week-review.test.js and adaptive-day-help.test.js; this checks they
   reach the Progress page and the open workout, and that weights stay off the page without an adult. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const base=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'review-ui',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true});
const all=base.plans[0].weeks.flatMap(w=>w.sessions),[mon1,wed1,fri1,mon2]=all;
const train=(l,date)=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness:'G',cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
 for(const b of rec.dose.blocks){
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:60,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
  else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
 }
 return completeAdaptiveSession(out,id);
};
const week1=()=>[mon1,wed1,fri1].reduce((l,s)=>train(l,s.date),base);

it('Progress opens with Your focus and Your week, each part under its own plain heading',()=>{
 render(<AdaptiveProgressPanel ledger={train(base,start)} today={start} adult/>);
 const focus=within(screen.getByRole('region',{name:'Your focus'})),week=within(screen.getByRole('region',{name:'Your week'}));
 expect(focus.getByRole('heading',{name:'Your focus: Strength'})).toBeTruthy();
 expect(focus.getByText('Week 1 of 12.')).toBeTruthy();
 expect(focus.getByText('Trained on 1 of 1 planned gym day so far.')).toBeTruthy();
 expect(week.getByRole('heading',{name:'This week so far'})).toBeTruthy();
 for(const part of ['Went well','Held you back','Next'])expect(week.getByText(part)).toBeTruthy();
 expect(week.getByText('Nothing in your record held you back.')).toBeTruthy();
 expect(week.getByText('Next gym day: Wed 30 Dec.')).toBeTruthy();
 expect(screen.getByRole('heading',{name:'Your workouts'})).toBeTruthy();
});
it('before anything is done there is a focus and no week, and the plain planned line stays',()=>{
 render(<AdaptiveProgressPanel ledger={base} today={start} adult/>);
 expect(screen.getByRole('region',{name:'Your focus'}).textContent).toMatch(/Your first gym day is today\./);
 expect(screen.queryByRole('region',{name:'Your week'})).toBeNull();
 expect(screen.getByText('This week: 3 gym days planned.')).toBeTruthy();
});
it('what comes next names the weight for an adult, and no weight without one',()=>{
 const l=rememberAdaptiveLoadStep(week1(),'back-squat',2.5);
 render(<AdaptiveProgressPanel ledger={l} today={mon2.date} adult/>);
 expect(screen.getByRole('region',{name:'Your week'}).textContent).toMatch(/Potential increase if ready \(recheck on the day\): .*62\.5 kg/);
 cleanup();
 render(<AdaptiveProgressPanel ledger={l} today={mon2.date}/>);
 const week=screen.getByRole('region',{name:'Your week'});
 expect(week.textContent).toMatch(/Next gym day: today\./);
 expect(week.textContent+screen.getByRole('region',{name:'Your focus'}).textContent).not.toMatch(/kg|Going up|Ready to go up/);
});
it('a resumed workout offers Day not going to plan?, and a finished one does not',async()=>{
 const begun=beginAdaptiveSession(base,start,{today:start,readiness:'G',cleared:true});
 const show=l=>render(<AdaptiveWorkoutPanel ledger={l} session={adaptiveDay(l,start).session} today={start} onChange={vi.fn(async()=>{})} onClose={()=>{}}/>);
 show(begun);
 fireEvent.change(screen.getByLabelText('Simulated readiness'),{target:{value:'G'}});
 fireEvent.click(screen.getByLabelText('Simulate clearance from the app safety pathway'));
 fireEvent.click(screen.getByRole('button',{name:'RESUME TEST WORKOUT'}));
 await waitFor(()=>expect(screen.getByTestId('day-help')).toBeTruthy());
 const help=within(screen.getByTestId('day-help'));
 expect(help.getByText('Day not going to plan?')).toBeTruthy();
 for(const title of ['Short on time','Kit taken','Worn out','Pain, or feeling ill'])expect(help.getByText(title)).toBeTruthy();
 expect(help.getByText('Do the list in order. The main work comes first.')).toBeTruthy();
 expect(screen.getByText('Stopping early?')).toBeTruthy();
 cleanup();
 show(train(base,start));
 expect(screen.queryByTestId('day-help')).toBeNull();
});
it('a started session held by the safety gate retains the stop control but no continuation advice',()=>{
 const begun=beginAdaptiveSession(base,start,{today:start,readiness:'G',cleared:true});
 const id=adaptiveDay(begun,start).session.id,b=begun.sessions[id].dose.blocks.find(x=>x.sets&&x.reps);
 const partial=logAdaptiveSet(begun,id,{exerciseId:b.id,index:0,kg:b.unloaded?null:60,reps:b.reps[0],rir:b.effort?.method==='rir'?b.effort.min+1:null,completed:true});
 render(<AdaptiveWorkoutPanel ledger={partial} session={adaptiveDay(partial,start).session} today={start} athleteGate={{cleared:false,held:true,reason:'Safety hold',level:'R'}} onChange={vi.fn(async()=>{})} onClose={()=>{}}/>);
 expect(screen.queryByTestId('day-help')).toBeNull();
 // (1 January 2027, 23:38) the stop control is opened ready and named for what it does; a button that cannot be pressed is gone
 expect(screen.getByText('Close this workout and keep what you did').closest('details').open).toBe(true);
 expect(screen.getByRole('button',{name:'STOP AND KEEP PARTIAL RECORD'})).toBeTruthy();
 expect(screen.queryByRole('button',{name:'RESUME WORKOUT'})).toBeNull();expect(screen.queryByRole('button',{name:'FINISH WORKOUT'})).toBeNull();
});
