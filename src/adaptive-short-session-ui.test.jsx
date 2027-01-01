import React,{useState} from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {AdaptiveProgressPanel,AdaptiveAthleteToday} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet} from './adaptive-ledger.js';
import {markAdaptiveShort,finishAdaptiveShort} from './adaptive-records.js';
import {shortPlan} from './adaptive-short-session.js';
import {exerciseTitle} from './exercise-how.js';
afterEach(cleanup);
/* THE SHORT SESSION, ON THE SCREEN (owner's brief, 1 January 2027, 20:06; Claude). Invented athlete.
   Chosen before the start; only its exercises are shown; finishing it says so, and does not say "ended early".
   The rules are tested in adaptive-short-session.test.js. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const base=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'short-ui',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true});
const session=adaptiveDay(base,start).session,id=session.id,plan=shortPlan({...session,actualDose:'normal'});
const names=ids=>ids.map(x=>exerciseTitle(session.blocks.find(b=>b.id===x))).join(', ');
const keptLogged=()=>{let l=markAdaptiveShort(beginAdaptiveSession(base,start,{today:start,readiness:'G',cleared:true}),id);
 for(const b of l.sessions[id].dose.blocks.slice(0,plan.keep))for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,id,{exerciseId:b.id,index:i,kg:60,reps:b.reps[1],rir:b.effort.min+1,completed:true});return l;};
let latest=null;
function Host({from}){const [l,setL]=useState(from);latest=l;return <AdaptiveWorkoutPanel ledger={l} session={adaptiveDay(l,start).session} athleteGate={{cleared:true,level:'G'}} today={start} adult onChange={async next=>{setL(next);}} onClose={()=>{}}/>;}
const cards=()=>[...document.querySelectorAll('article[data-exercise]')].map(a=>a.getAttribute('data-exercise'));

const after=session.coolDownMinutes+session.setupBufferMinutes;   // the plan's own minutes for changing kit and cooling down
it('the plan these tests were written for has a short session to offer',()=>{
 expect(plan.keep).toBeGreaterThanOrEqual(1);expect(plan.left.length).toBeGreaterThanOrEqual(1);
});
it('before the start the short session is offered, with what it holds and how long it takes; ticking it changes the start button',()=>{
 render(<Host from={base}/>);
 const choice=screen.getByTestId('short-choice');
 expect(choice.textContent).toBe(`Short on time? Do the short session. Your warm-up, then ${names(plan.kept)}. About ${plan.minutes} minutes of warm-up and exercises, plus up to ${after} to change kit and cool down. The rest is left for another day.`);
 expect(screen.getByRole('button',{name:'START WORKOUT'})).toBeTruthy();
 fireEvent.click(within(choice).getByRole('checkbox'));
 expect(screen.getByRole('button',{name:'START SHORT SESSION'})).toBeTruthy();
 expect(screen.queryByRole('button',{name:'START WORKOUT'})).toBeNull();
});
it('started short: only its exercises are shown, the rest are named as left, and the whole session is one tap back',async()=>{
 render(<Host from={base}/>);
 fireEvent.click(within(screen.getByTestId('short-choice')).getByRole('checkbox'));
 fireEvent.click(screen.getByRole('button',{name:'START SHORT SESSION'}));
 const banner=await screen.findByTestId('short-banner');
 expect(latest.sessions[id].short).toEqual({minutes:20,keep:plan.keep});
 expect(latest.sessions[id].dose.blocks.map(b=>b.id)).toEqual(session.blocks.map(b=>b.id));
 expect(banner.textContent).toContain(`Your warm-up, then ${names(plan.kept)}. About ${plan.minutes} minutes of warm-up and exercises, plus up to ${after} to change kit and cool down.`);
 expect(banner.textContent).toContain(`Left for another day: ${names(plan.left)}.`);
 expect(cards()).toEqual(plan.kept);
 expect(screen.getByRole('button',{name:'FINISH SHORT SESSION'})).toBeTruthy();
 expect(screen.getByText(new RegExp('0 of '+plan.keep+' exercises logged'))).toBeTruthy();
 fireEvent.click(within(banner).getByRole('button',{name:'I HAVE TIME FOR ALL OF IT'}));
 await waitFor(()=>expect(screen.queryByTestId('short-banner')).toBeNull());
 expect(latest.sessions[id].short).toBeUndefined();
 expect(cards()).toEqual(session.blocks.map(b=>b.id));
 expect(screen.getByRole('button',{name:'FINISH WORKOUT'})).toBeTruthy();
});
it('a workout started without it is the whole session, and the offer is gone once it has started',async()=>{
 render(<Host from={base}/>);
 fireEvent.click(screen.getByRole('button',{name:'START WORKOUT'}));
 await screen.findByText(/0 of \d+ exercises logged/);
 expect(latest.sessions[id].short).toBeUndefined();
 expect(screen.queryByTestId('short-choice')).toBeNull();expect(screen.queryByTestId('short-banner')).toBeNull();
 expect(cards()).toEqual(session.blocks.map(b=>b.id));
});
it('finishing it says "Short session finished", names what was left, and does not say it ended early',async()=>{
 render(<Host from={keptLogged()}/>);
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
 fireEvent.click(await screen.findByRole('button',{name:'FINISH SHORT SESSION'}));
 expect(await screen.findByText('Short session finished')).toBeTruthy();
 expect(latest.sessions[id]).toMatchObject({status:'stopped',stopReason:'time',short:{minutes:20,keep:plan.keep}});
 expect(screen.getByTestId('short-left').textContent).toBe(`Left for another day: ${names(plan.left)}.`);
 expect(screen.queryByText('Ended early. Your sets are kept')).toBeNull();
 expect(cards()).toEqual(plan.kept);
 expect(screen.getByRole('region',{name:'This workout in short'}).textContent).toMatch(/Trained on 1 of 3 planned gym days this week\./);
});
it('it cannot be finished with a set still to log',async()=>{
 const l=markAdaptiveShort(beginAdaptiveSession(base,start,{today:start,readiness:'G',cleared:true}),id);
 render(<Host from={l}/>);
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
 fireEvent.click(await screen.findByRole('button',{name:'FINISH SHORT SESSION'}));
 expect((await screen.findByRole('alert')).textContent).toMatch(/Some sets of the short session are not logged\./);
 expect(latest.sessions[id].status).toBe('started');
});
it('Today and Progress call it a short session, not an early end',()=>{
 const done=finishAdaptiveShort(keptLogged(),id);
 render(<AdaptiveAthleteToday ledger={done} today={start} athlete={{age:31}} onCommit={async()=>{}} view="today"/>);
 expect(screen.getByText('✓ Short session done').parentElement.textContent).toBe('✓ Short session done · gym day 1 of 3 this week');
 cleanup();
 render(<AdaptiveProgressPanel ledger={done} today={start} adult/>);
 expect(screen.getByText('0 finished · 1 short · 0 ended early')).toBeTruthy();
 expect(screen.getByText(/· Short session finished$/)).toBeTruthy();
 expect(screen.getByRole('region',{name:'Your week'}).textContent).toMatch(/1 short session finished\./);
});
