import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,within,waitFor,cleanup} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession} from './adaptive-ledger.js';
afterEach(cleanup);
it('requires an athlete-confirmed available increment for a small-load recommendation on the actual workout card',async()=>{
 const start='2026-12-28',today='2027-01-04';
 let l=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'progression-ui',version:1,start,age:30,days:['mon'],minutes:60,priority:'strength',experience:'experienced',equipment:['barbell','rack','bench-adjustable','dumbbells','rings'],combat:{}},{today:start,confirmed:true});
 l=beginAdaptiveSession(l,start,{today:start,readiness:'G',cleared:true});const old=adaptiveDay(l,start).session;
 for(const b of old.blocks){if(b.sets){for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,old.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:10,reps:b.reps?.[1]??null,rir:3,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else l=logAdaptiveBlock(l,old.id,{exerciseId:b.id,seconds:60,completed:true});}
 l=completeAdaptiveSession(l,old.id);l=beginAdaptiveSession(l,today,{today,readiness:'G',cleared:true});const s=adaptiveDay(l,today).session;
 const onChange=vi.fn(async()=>({}));render(<AdaptiveWorkoutPanel ledger={l} session={s} athleteGate={{cleared:true,level:'G'}} today={today} onChange={onChange} onClose={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
 const increment=await screen.findByRole('spinbutton',{name:'BACK SQUAT available weight increment kg'});expect(increment).toHaveValue(null);const region=within(increment.closest('[aria-label="Previous exercise record"]'));
 expect(region.getByText(/Top-range sets logged at 10 kg/)).toBeTruthy();expect(region.queryByText(/Suggested starting load/)).toBeNull();
 fireEvent.change(increment,{target:{value:'2.5'}});expect(region.queryByText(/Suggested starting load/)).toBeNull();expect(region.getByText(/confirmed 2.5 kg jump is too large/)).toBeTruthy();expect(region.getByText(/confirm a change of 0.5 kg or less/)).toBeTruthy();expect(increment).toHaveValue(2.5);
 fireEvent.change(increment,{target:{value:'.5'}});await waitFor(()=>expect(region.getByText(/Suggested starting load: 10.5 kg/)).toBeTruthy());
 const card=within(increment.closest('article'));expect(screen.getByText(/Easy marching or walking in a clear space; raise/)).toBeTruthy();expect(card.getByText(/Before work sets: 300s preparation included/)).toBeTruthy();
 fireEvent.click(card.getByRole('button',{name:/LOG .* SETS/}));const prep=card.getByLabelText('Before work sets');expect(within(prep).getByText(/6 easy reps · 90s including recovery/)).toBeTruthy();expect(within(prep).getByText(/Do not log preparation as work sets/)).toBeTruthy();
 expect(l.sessions[s.id].sets).toEqual({});expect(onChange).toHaveBeenCalledTimes(1);
 fireEvent.click(region.getByRole('button',{name:'SAVE WEIGHT CHANGE'}));await waitFor(()=>expect(onChange).toHaveBeenCalledTimes(2));expect(onChange.mock.calls.at(-1)[0].loadSteps).toEqual({barbell:.5});expect(onChange.mock.calls.at(-1)[0].sessions[s.id].sets).toEqual({});
});

it('lets an athlete explicitly choose one available weight, without changing actual logs or guessing an increment',async()=>{
 const start='2026-12-28',today='2027-01-11';
 let l=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'fixed-choice-ui',version:1,start,age:30,days:['mon'],minutes:60,priority:'strength',experience:'some',equipment:['dumbbells','bench-adjustable','space'],combat:{}},{today:start,confirmed:true});
 const log=(ledger,date)=>{let out=beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true});const s=adaptiveDay(out,date).session;
  for(const b of s.blocks){if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:20,reps:b.reps?.[1]??null,rir:5,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else out=logAdaptiveBlock(out,s.id,{exerciseId:b.id,seconds:60,completed:true});}
  return completeAdaptiveSession(out,s.id);
 };
 l=log(log(l,start),'2027-01-04');l=beginAdaptiveSession(l,today,{today,readiness:'G',cleared:true});const s=adaptiveDay(l,today).session;
 const onChange=vi.fn(async()=>({}));render(<AdaptiveWorkoutPanel ledger={l} session={s} athleteGate={{cleared:true,level:'G'}} today={today} onChange={onChange} onClose={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
 const toggle=(await screen.findAllByRole('checkbox',{name:/only this weight is available today/i}))[0];
 const region=within(toggle.closest('[aria-label="Previous exercise record"]'));fireEvent.click(toggle);
 expect(toggle).toBeChecked();expect(region.queryByRole('spinbutton',{name:/available weight increment kg/})).toBeNull();
 expect(region.getByText(/Keep 20 kg|Only the current weight is available/)).toBeTruthy();
 expect(region.queryByText(/Suggested starting load/)).toBeNull();expect(l.sessions[s.id].sets).toEqual({});
 expect(onChange).toHaveBeenCalledTimes(1);fireEvent.click(toggle);expect(toggle).not.toBeChecked();
 expect(region.getByRole('spinbutton',{name:/available weight increment kg/})).toBeTruthy();
});
