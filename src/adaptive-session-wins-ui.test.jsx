import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,cleanup,within} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {rememberAdaptiveLoadStep} from './adaptive-load-steps.js';
import {AdaptiveProgressPanel,AdaptiveAthleteToday} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession} from './adaptive-ledger.js';
afterEach(cleanup);
/* AFTER A WORKOUT, ON THE SCREEN (market-research priority 1, Claude). Invented athlete. The rules and the words are
   tested in adaptive-session-wins.test.js; this checks they reach the three places the athlete looks, and only when
   a workout is closed. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const base=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'wins-ui',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true});
const train=(l,date,stop=null,{kg=()=>60,reps=b=>b.reps?b.reps[1]:null}={})=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness:'G',cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
 for(const b of rec.dose.blocks){
  if(stop&&b.id===stop.at)return stopAdaptiveSession(out,id,stop.why);
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg(b,i),reps:reps(b,i),rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
  else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
 }
 return completeAdaptiveSession(out,id);
};
const card=(l,extra={},date=start)=>render(<AdaptiveWorkoutPanel ledger={l} session={adaptiveDay(l,date).session} today={date} onChange={vi.fn(async()=>{})} onClose={()=>{}} {...extra}/>);
const NAME='This workout in short';

it('a finished workout says back the day count, what was logged and the first records',()=>{
 card(train(base,start),{adult:true});
 const box=within(screen.getByRole('region',{name:NAME}));
 expect(box.getByText('Trained on 1 of 3 planned gym days this week.')).toBeTruthy();
 expect(box.getByText(/^\d+ sets logged\. Total lifted: [\d,]+ kg\.$/)).toBeTruthy();
 expect(box.getByText(/^First time logged: \d+ exercises\.$/)).toBeTruthy();
 expect(screen.getByText('Workout finished')).toBeTruthy();
});
it('the finished workout card never praises an unsafe lower-weight set; the safe control still shows its Up line',()=>{
 const id='back-squat',sessions=base.plans[0].weeks.flatMap(w=>w.sessions),date=sessions.find(s=>s.date>start&&s.day==='mon'&&s.blocks.some(b=>b.id===id)).date;
 let history=base;for(const s of sessions.filter(s=>s.date<date))history=train(history,s.date);
 history=rememberAdaptiveLoadStep(history,id,2.5);
 const good=train(history,date,null,{kg:b=>b.id===id?62.5:60});
 card(good,{adult:true},date);
 const region=()=>within(screen.getByRole('region',{name:NAME}));
 expect(region().getByText(/^Up from last time:.*62\.5 kg/)).toBeTruthy();
 cleanup();
 const bad=train(history,date,null,{kg:(b,i)=>b.id===id&&i===0?62.5:60,reps:(b,i)=>b.reps?b.reps[1]+(b.id===id&&i===1?1:0):null});
 card(bad,{adult:true},date);
 expect(region().queryByText(/^Up from last time:/)).toBeNull();
 expect(region().getByText(/^\d+ sets logged\./)).toBeTruthy();
});
it('without an adult on the card, no weights are shown',()=>{
 card(train(base,start));
 const box=screen.getByRole('region',{name:NAME});
 expect(box.textContent).toMatch(/Trained on 1 of 3 planned gym days this week\./);
 expect(box.textContent).not.toMatch(/kg/);
});
it('a workout stopped for pain shows none of it',()=>{
 const l=train(base,start,{at:adaptiveDay(base,start).session.blocks[1].id,why:'pain'});
 card(l,{adult:true});
 expect(screen.getByText('Ended early. Your sets are kept')).toBeTruthy();
 expect(screen.queryByRole('region',{name:NAME})).toBeNull();
});
it('a workout still open shows none of it',()=>{
 card(beginAdaptiveSession(base,start,{today:start,readiness:'G',cleared:true}),{adult:true});
 expect(screen.queryByRole('region',{name:NAME})).toBeNull();
});
it('Your workouts carries days trained so far; attendance is shown once in Your week',()=>{
 render(<AdaptiveProgressPanel ledger={train(base,start)} today={start}/>);
 expect(screen.getByText('You trained on 1 of 3 planned gym days so far this week.')).toBeTruthy();
 expect(screen.getByText('Gym days trained so far: 1.')).toBeTruthy();
});
it('Your workouts, before anything is done, says what is planned and nothing about what is not done',()=>{
 render(<AdaptiveProgressPanel ledger={base} today={start}/>);
 expect(screen.getByText('This week: 3 gym days planned.')).toBeTruthy();
 expect(screen.queryByText(/so far/)).toBeNull();
});
it('Today carries the day count beside Done',()=>{
 render(<AdaptiveAthleteToday ledger={train(base,start)} today={start} athlete={{age:31}} onCommit={vi.fn()} view="today"/>);
 expect(screen.getByText('✓ Done').parentElement.textContent).toBe('✓ Done · gym day 1 of 3 this week');
});
