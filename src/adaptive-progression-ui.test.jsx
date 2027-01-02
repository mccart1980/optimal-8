import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,within,waitFor,cleanup} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession} from './adaptive-ledger.js';
import {loadStepKey,rememberAdaptiveLoadStep,clearAdaptiveLoadStep} from './adaptive-load-steps.js';
afterEach(cleanup);
it('requires an athlete-confirmed available increment for a small-load recommendation on the actual workout card',async()=>{
 const start='2026-12-28',today='2027-01-04';
 let l=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'progression-ui',version:1,start,age:30,days:['mon'],minutes:60,priority:'strength',experience:'experienced',equipment:['barbell','rack','bench-adjustable','dumbbells','rings'],combat:{}},{today:start,confirmed:true});
 l=beginAdaptiveSession(l,start,{today:start,readiness:'G',cleared:true});const old=adaptiveDay(l,start).session;
 for(const b of old.blocks){if(b.sets){for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,old.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:10,reps:b.reps?.[1]??null,rir:3,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else l=logAdaptiveBlock(l,old.id,{exerciseId:b.id,seconds:60,completed:true});}
 l=completeAdaptiveSession(l,old.id);l=beginAdaptiveSession(l,today,{today,readiness:'G',cleared:true});const s=adaptiveDay(l,today).session;
 let held=l;const onChange=vi.fn(async next=>{held=next;return {};}),panel=()=><AdaptiveWorkoutPanel ledger={held} session={s} athleteGate={{cleared:true,level:'G'}} today={today} onChange={onChange} onClose={()=>{}}/>;
 const view=render(panel());fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
 const increment=await screen.findByRole('spinbutton',{name:'Back squat available weight increment kg'});expect(increment).toHaveValue(null);const region=within(increment.closest('[aria-label="Previous exercise record"]'));
 expect(region.getByText(/You did every rep at 10 kg with enough left/)).toBeTruthy();expect(region.queryByText(/Suggested starting load/)).toBeNull();
 const save=()=>region.getByRole('button',{name:'SAVE WEIGHT CHANGE'}),steps=()=>onChange.mock.calls.filter(([x])=>x.loadSteps);
 // a number being typed is a draft: the advice, the box and its section stay exactly as they are until it is saved
 const before=increment.closest('[aria-label="Previous exercise record"]').querySelector('strong').textContent;expect(before).toBe('Today: 10 kg. You may be ready for more');
 for(const [typed,value] of [['2',2],['2.5',2.5],['',null],['0',0],['-1',-1],['51',51],['2.555',2.555],['.5',.5]]){fireEvent.change(increment,{target:{value:typed}});
  expect(increment).toBeInTheDocument();expect(increment).toHaveValue(value);expect(increment.closest('details').open).toBe(true);expect(increment.closest('[aria-label="Previous exercise record"]').querySelector('strong').textContent).toBe(before);
  expect(region.queryByText(/Suggested starting load|jump is too large/)).toBeNull();expect(save().disabled).toBe(![2,2.5,.5].includes(value));}
 expect(steps()).toHaveLength(0);expect(held.sessions[s.id].sets).toEqual({});
 // 2.5 kg on 10 kg is too big a jump: said only once it is saved
 fireEvent.change(increment,{target:{value:'2.5'}});fireEvent.click(save());await waitFor(()=>expect(steps()).toHaveLength(1));expect(steps()[0][0].loadSteps).toEqual({barbell:2.5});view.rerender(panel());
 await waitFor(()=>expect(region.getByText(/confirmed 2.5 kg jump is too large/)).toBeTruthy());expect(region.getByText(/confirm a change of 0.5 kg or less/)).toBeTruthy();
 // different equipment: the saved step can be changed, and the old one is used until the new one is saved
 const again=region.getByRole('spinbutton',{name:/available weight increment kg/,hidden:true});expect(again).toHaveValue(2.5);fireEvent.change(again,{target:{value:'.5'}});expect(region.getByText(/confirmed 2.5 kg jump is too large/)).toBeTruthy();expect(region.queryByText(/Suggested starting load/)).toBeNull();
 fireEvent.click(region.getByRole('button',{name:'SAVE WEIGHT CHANGE',hidden:true}));await waitFor(()=>expect(steps().at(-1)[0].loadSteps).toEqual({barbell:.5}));view.rerender(panel());
 await waitFor(()=>expect(region.getByText(/Suggested starting load: 10.5 kg/)).toBeTruthy());
 const card=within(region.getByText(/Suggested starting load: 10.5 kg/).closest('article'));expect(screen.getByText(/March or walk, nice and easy/)).toBeTruthy();const prep=card.getByLabelText('Before work sets');expect(prep.textContent).toMatch(/Build up first · about 5 min with rests, not logged/);expect(within(prep).getByText(/^6 easy reps/)).toBeTruthy();
 expect(held.sessions[s.id].sets).toEqual({});
 // closed and opened again: the saved step is still there, is used, and is not asked for again
 view.unmount();render(panel());fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));const kept=await screen.findByRole('spinbutton',{name:'Back squat available weight increment kg',hidden:true});expect(kept).toHaveValue(.5);expect(kept.closest('details').open).toBe(false);expect(kept.closest('[aria-label="Previous exercise record"]').querySelector('strong').textContent).toBe('Today: try 10.5 kg');
 // the step is for barbells only, and forgetting it puts the question back
 expect(Object.keys(held.loadSteps)).toEqual(['barbell']);const box2=within(kept.closest('[aria-label="Previous exercise record"]'));
 fireEvent.click(box2.getByRole('button',{name:'FORGET SAVED CHANGE',hidden:true}));await waitFor(()=>expect(held.loadSteps).toEqual({}));cleanup();render(panel());fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
 const asked=await screen.findByRole('spinbutton',{name:'Back squat available weight increment kg'});expect(asked).toHaveValue(null);expect(asked.closest('[aria-label="Previous exercise record"]').querySelector('strong').textContent).toBe('Today: 10 kg. You may be ready for more');expect(held.sessions[s.id].sets).toEqual({});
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

it('a step saved for one kind of equipment is never used for another',()=>{
 let l=emptyAdaptiveLedger();l=rememberAdaptiveLoadStep(l,'back-squat',2.5);expect(l.loadSteps).toEqual({barbell:2.5});
 expect(loadStepKey('bench')).toBe('barbell');expect(loadStepKey('chest-row')).toBe('dumbbells');expect(loadStepKey('trap-deadlift')).toBe('trapbar');
 l=rememberAdaptiveLoadStep(l,'chest-row',2);expect(l.loadSteps).toEqual({barbell:2.5,dumbbells:2});expect(clearAdaptiveLoadStep(l,'bench').loadSteps).toEqual({dumbbells:2});
});
