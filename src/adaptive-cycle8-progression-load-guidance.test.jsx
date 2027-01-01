import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,within,fireEvent,cleanup} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {openExerciseCard} from './revised-test-navigation.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession} from './adaptive-ledger.js';
afterEach(cleanup);
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const fresh=()=>appendAdaptivePlan(emptyAdaptiveLedger(),{id:'cycle8-ui',version:1,start,age:30,days:['mon','wed','sat'],minutes:60,priority:'balanced',experience:'some',equipment,combat:{}},{today:start,confirmed:true});
const record=(l,date,benchKg=50,weightedId='bench')=>{let out=beginAdaptiveSession(l,date,{today:date,readiness:'G',cleared:true});const s=adaptiveDay(out,date).session;for(const b of s.blocks){if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:b.id===weightedId?benchKg:20,reps:b.reps?.[0]??null,rir:b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else out=logAdaptiveBlock(out,s.id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});}return completeAdaptiveSession(out,s.id);};   // Cycle 10 round 6: timed work is logged for its full minutes, because a repeat is only built on sessions done in full
const mount=async(l,today)=>{const started=beginAdaptiveSession(l,today,{today,readiness:'G',cleared:true}),s=adaptiveDay(started,today).session;render(<AdaptiveWorkoutPanel ledger={started} session={s} athleteGate={{cleared:true,level:'G'}} today={today} onChange={vi.fn(async()=>{})} onClose={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));await screen.findByText(/0 of \d+ exercises logged/);return started;};
const everyCard=read=>[...document.querySelectorAll('article[data-exercise] h4')].map(h=>h.textContent).map(t=>read(openExerciseCard(t)));
const previousOf=(title)=>openExerciseCard(title).querySelector('[aria-label="Previous exercise record"]');
it('first-ever workout gives a guided way to find the weight, with today\u2019s reps and reserve in it; no invented starting kg',async()=>{
 await mount(fresh(),start);const cards=everyCard(a=>a.textContent);
 // Cycle 10: the first time a loaded lift is done, the cue carries the day's reps and reserve and a way to find the weight
 expect(cards.some(x=>/First time\. Find your weight: \d+ to \d+ reps with \d+ to \d+ left\./.test(x)&&/Warm up, then start with a weight you are sure you could lift \d+ times or more\. Do \d+ reps\./.test(x))).toBe(true);
 expect(cards.some(x=>/Suggested starting load:/.test(x))).toBe(false);
 // and never a weight: the guide line names no kilos
 const guides=everyCard(a=>[...a.querySelectorAll('[data-testid="load-guide"]')].map(x=>x.textContent)).flat();expect(guides.length).toBeGreaterThan(0);expect(guides.some(x=>/\bkg\b/.test(x))).toBe(false);
});
it('one missed bench day shows a matching repeat cue, not a load or rep increase',async()=>{
 let l=fresh(),dates=l.plans[0].weeks.slice(0,2).flatMap(w=>w.sessions).filter(s=>s.blocks.some(b=>b.id==='bench')).map(s=>s.date);l=record(l,dates[0]);
 await mount(l,dates[2]);const bench=previousOf('Bench press');expect(bench.textContent).toMatch(/50 kg/);expect(bench).toBeDefined();expect(within(bench).getByText(/repeat your last matching ready-day load: 50 kg/i)).toBeTruthy();expect(within(bench).queryByText(/Suggested starting load:/)).toBeNull();
});

it('shows a truthful nonnumeric reason when newer clean differently prescribed work supersedes an interrupted repeat',async()=>{
 let l=fresh(),sessions=l.plans[0].weeks.slice(0,2).flatMap(w=>w.sessions).filter(s=>s.blocks.some(b=>b.id==='bench'));
 const [old,newer,miss,today]=sessions;
 const b=newer.blocks.find(b=>b.id==='bench');
 b.sets=2; // Synthetic different dose; the old, missed and current prescriptions remain identical.
 l=record(l,old.date,50);l=record(l,newer.date,52.5);
 await mount(l,today.date);
 const bench=previousOf('Bench press');expect(bench.textContent).toMatch(/52\.5 kg/);
 expect(within(bench).getByText(/completed this lift more recently with a different set and rep scheme/i)).toBeTruthy();
 expect(within(bench).queryByText(/repeat your last matching ready-day load|Suggested starting load:/)).toBeNull();
});

it('retains completed sets from a time-stopped workout without recommending an inferior older number',async()=>{
 let l=fresh(),sessions=l.plans[0].weeks.slice(0,2).flatMap(w=>w.sessions).filter(s=>s.blocks.some(b=>b.id==='bench'));
 const [old,cutShort,today]=sessions;
 l=record(l,old.date,50);
 const b=cutShort.blocks.find(b=>b.id==='bench');
 const reps=b.reps[0]+1;
 expect(reps).toBeLessThanOrEqual(b.reps[1]);
 l=beginAdaptiveSession(l,cutShort.date,{today:cutShort.date,readiness:'G',cleared:true});
 for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,cutShort.id,{exerciseId:b.id,index:i,kg:50,reps,rir:b.effort.min+2,completed:true});
 l=stopAdaptiveSession(l,cutShort.id,'time');
 await mount(l,today.date);
 const bench=previousOf('Bench press');expect(bench.textContent).toMatch(/50 kg/);
 expect(within(bench).getByText(/stopped · normal dose/i)).toBeTruthy();
 expect(within(bench).getAllByText(new RegExp('50 kg · '+reps+' reps')).length).toBe(b.sets);
 expect(within(bench).getByText(/finished this lift before a recent session was cut short/i)).toBeTruthy();
 expect(within(bench).queryByText(/repeat your last matching ready-day load|Suggested starting load:/)).toBeNull();
});

it('shows an optional same-weight extra rep after the completed scheduled recovery exposure, with the reserve and fallback clear',async()=>{
 let l=fresh();
 const today='2027-01-25';
 for(const s of l.plans[0].weeks.flatMap(w=>w.sessions))if(s.date<today)l=record(l,s.date);
 await mount(l,today);
 const title=[...document.querySelectorAll('article[data-exercise] h4')].map(h=>h.textContent).find(t=>/After your completed planned recovery work, keep 20 kg and aim for up to 7 controlled reps per set/i.test(openExerciseCard(t).textContent));
 expect(title).toBeTruthy();
 const card=previousOf(title);expect(card).toBeTruthy();expect(card.textContent).toMatch(/Today: stay at 20 kg, up to 7 reps/);
 expect(within(card).getByText(/Only try the extra rep if you still have today’s prescribed reserve and clean form/i)).toBeTruthy();
 expect(within(card).queryByText(/Suggested starting load:/)).toBeNull();
});

it('shows the proven newer load for a compatible smaller visit, with no automatic increase',async()=>{
 let l=fresh(),sessions=l.plans[0].weeks.slice(0,2).flatMap(w=>w.sessions).filter(s=>s.blocks.some(b=>b.id==='bench'));
 const [old,newer,today]=sessions;
 const prior=newer.blocks.find(b=>b.id==='bench'),current=today.blocks.find(b=>b.id==='bench');
 prior.sets=current.sets+1;prior.reps=[current.reps[0],current.reps[1]];prior.restSeconds=current.restSeconds;
 for(const v of [old,newer,today]){const b=v.blocks.find(x=>x.id==='bench');b.id='flat-db';b.library='Flat dumbbell bench press';b.variant='Flat dumbbell bench press';}
 l=record(l,old.date,50,'flat-db');l=record(l,newer.date,52.5,'flat-db');
 await mount(l,today.date);
 const bench=previousOf('Flat dumbbell bench press');expect(bench.textContent).toMatch(/52\.5 kg/);
 expect(within(bench).getByText(/repeat 52.5 kg for up to .*No increase today/i)).toBeTruthy();
 expect(within(bench).queryByText(/Suggested starting load:/)).toBeNull();
});
